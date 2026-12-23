import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Day } from '../lib/dates'
import { SEED_DAYS, SEED_EXERCISES } from '../program/seed'
import type { CardioPlan, ProgramDay, ProgramExercise, Target } from '../program/types'
import type { Video } from '../program/videos'
import { TABLE_NAMES } from '../sync/tables'

/** Every synced row carries these. Deleting sets a flag so the deletion itself can sync. */
interface Row { id: string; updatedAt: number; deleted: boolean }

export interface Settings {
  id: 'me'
  startDate: Day
  dumbbells: number[]
  restMain: number
  restOther: number
  updatedAt: number
}

export interface Session extends Row {
  /** Program slot such as 'w1-d0'. Null is reserved for unplanned workouts. */
  slot: string | null
  week: number
  /** The day it was done, or the day it was moved to */
  date: Day
  title: string
  kind: 'lifting' | 'conditioning'
  status: 'planned' | 'active' | 'done' | 'skipped'
  startedAt: number | null
  finishedAt: number | null
  note: string
  cardioPlan: CardioPlan | null
}

export interface SessionExercise extends Row {
  sessionId: string
  order: number
  exerciseId: string
  target: Target
  /** Snapshot of the program at the time; a swap leaves these alone */
  plannedExerciseId: string
  planned: Target
  note: string
}

export type SetKind = 'work' | 'warmup' | 'rest-pause' | 'drop'

export interface SetRow extends Row {
  sessionId: string
  sessionExerciseId: string
  exerciseId: string
  kind: SetKind
  /** null = bodyweight or band */
  weight: number | null
  /** Seconds for timed holds such as planks */
  reps: number
  rir: number | null
  loggedAt: number
}

export interface Cardio extends Row {
  sessionId: string
  date: Day
  type: string
  minutes: number
  speed: number | null
  incline: number | null
  distance: number | null
  effort: number | null
  intervals: number | null
}

/** What I add to an exercise's built-in guide. The id is the exercise id. */
export interface GuideNote extends Row {
  cues: string
  /** My own video or loop times; missing or null means use the approved one */
  video?: Video | null
  /** Stays on until I turn it off; stops suggestions from going up */
  painful?: boolean
}

export interface RestTimer { key: 'rest'; endsAt: number; seconds: number; label: string }

export const DEFAULT_SETTINGS: Settings = {
  id: 'me',
  startDate: '2026-12-28',
  dumbbells: Array.from({ length: 12 }, (_, i) => (i + 1) * 5),
  restMain: 120,
  restOther: 60,
  updatedAt: 0,
}

type Tables = {
  settings: EntityTable<Settings, 'id'>
  programDays: EntityTable<ProgramDay, 'id'>
  programExercises: EntityTable<ProgramExercise, 'id'>
  sessions: EntityTable<Session, 'id'>
  sessionExercises: EntityTable<SessionExercise, 'id'>
  sets: EntityTable<SetRow, 'id'>
  cardio: EntityTable<Cardio, 'id'>
  guides: EntityTable<GuideNote, 'id'>
  /** This device only, never synced */
  local: EntityTable<RestTimer, 'key'>
  /** How far this device has read each online table */
  cursors: EntityTable<{ table: string; rev: number }, 'table'>
}

export type AppDb = Dexie & Tables & {
  /** Runs sync's own writes without marking them as edits of mine */
  quietly(tables: Table[], work: () => Promise<void>): Promise<void>
}

export function openDb(name: string, onEdit: () => void = () => {}): AppDb {
  const db = new Dexie(name) as AppDb
  const quiet = new WeakSet<object>() // transactions that are sync's own, not edits of mine

  // Only indexed fields are listed: the ones we search by. Other fields are stored regardless.
  db.version(1).stores({
    settings: 'id',
    programDays: 'id',
    programExercises: 'id, dayId',
    sessions: 'id, slot, date, status',
    sessionExercises: 'id, sessionId',
    sets: 'id, sessionId, sessionExerciseId, exerciseId',
    cardio: 'id, sessionId, date',
    local: 'key',
  })

  // Version 2 only adds a table; everything already saved stays as it is.
  db.version(2).stores({ guides: 'id' })

  // Version 3 marks rows that still need uploading: dirty is 1 until the server has them.
  db.version(3).stores({
    settings: 'id, dirty',
    programDays: 'id, dirty',
    programExercises: 'id, dayId, dirty',
    sessions: 'id, slot, date, status, dirty',
    sessionExercises: 'id, sessionId, dirty',
    sets: 'id, sessionId, sessionExerciseId, exerciseId, dirty',
    cardio: 'id, sessionId, date, dirty',
    guides: 'id, dirty',
    cursors: 'table',
  }).upgrade(async (tx) => {
    quiet.add(tx.idbtrans)
    for (const name of TABLE_NAMES) await tx.table(name).toCollection().modify((row) => { row.dirty = row.updatedAt > 0 ? 1 : 0 })
  })

  // Every save, from any screen, passes through here, so no edit can forget to sync.
  for (const name of TABLE_NAMES) {
    const table = db.table(name)
    table.hook('creating', (_id, row, tx) => {
      if (quiet.has(tx.idbtrans)) return
      row.dirty = row.updatedAt > 0 ? 1 : 0 // untouched seed rows are identical everywhere
      if (row.dirty) tx.on('complete', onEdit)
    })
    table.hook('updating', (changes, _id, row, tx) => {
      if (quiet.has(tx.idbtrans)) return
      tx.on('complete', onEdit)
      const edited = (changes as { updatedAt?: number }).updatedAt ?? row.updatedAt
      // If the other device's clock runs ahead, my later edit must still count as later.
      return { dirty: 1, updatedAt: Math.max(edited, row.updatedAt + 1) }
    })
  }
  db.quietly = (tables, work) => db.transaction('rw', tables, async (tx) => {
    quiet.add(tx.idbtrans)
    await work()
  })

  // Runs once, when the database is first created on this device.
  db.on('populate', (tx) => {
    tx.table('settings').add(DEFAULT_SETTINGS)
    tx.table('programDays').bulkAdd(SEED_DAYS)
    tx.table('programExercises').bulkAdd(SEED_EXERCISES)
  })
  return db
}

/** Tells sync that something was saved here. */
export const edits = new EventTarget()
export const db = openDb('fitness-tracker', () => edits.dispatchEvent(new Event('edit')))

/** Everything the Today screen reads in one go. */
export interface ProgramData {
  settings: Settings
  days: ProgramDay[]
  exercises: ProgramExercise[]
  sessions: Session[]
}
