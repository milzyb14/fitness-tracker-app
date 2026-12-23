import type { Day } from '../lib/dates'
import { mainSession } from '../lib/day-view'
import { getExercise } from '../program/exercises'
import { cardioFor, slotKey, targetFor, type Slot } from '../program/schedule'
import type { Performance } from '../lib/suggest'
import type { Target } from '../program/types'
import type { Video } from '../program/videos'
import { db, type Cardio, type GuideNote, type Session, type SessionExercise, type SetRow, type Settings } from './db'

const stamp = () => ({ id: crypto.randomUUID(), updatedAt: Date.now(), deleted: false })
const touch = () => ({ updatedAt: Date.now() })

export async function sessionForSlot(slot: Slot): Promise<Session | undefined> {
  return mainSession(await db.sessions.where('slot').equals(slotKey(slot)).toArray(), slotKey(slot))
}

async function sessionFromSlot(slot: Slot, date: Day, status: Session['status']): Promise<Session> {
  const day = await db.programDays.get(`day-${slot.weekday}`)
  if (!day || day.kind === 'rest') throw new Error('No workout is planned for this day')
  return {
    ...stamp(), slot: slotKey(slot), week: slot.week, date, title: day.title, kind: day.kind, status,
    startedAt: null, finishedAt: null, note: '', cardioPlan: cardioFor(day.cardio, slot.week),
  }
}

/**
 * Starts a slot's workout and copies the program into it. It is one transaction, so
 * closing the app halfway leaves all of it or none, and a double tap can't start two.
 */
export async function startWorkout(slot: Slot, today: Day): Promise<string> {
  return db.transaction('rw', [db.sessions, db.sessionExercises, db.programDays, db.programExercises], async () => {
    const existing = await sessionForSlot(slot)
    if (existing?.status === 'active' || existing?.status === 'done') return existing.id
    const session: Session = {
      ...(existing ?? (await sessionFromSlot(slot, today, 'active'))),
      ...touch(), date: today, status: 'active', startedAt: Date.now(),
    }
    const program = await db.programExercises.where('dayId').equals(`day-${slot.weekday}`).sortBy('order')
    await db.sessions.put(session)
    await db.sessionExercises.bulkAdd(program.map((p): SessionExercise => {
      const target = targetFor(p, getExercise(p.exerciseId), slot.week)
      return {
        ...stamp(), sessionId: session.id, order: p.order, note: '',
        exerciseId: p.exerciseId, target, plannedExerciseId: p.exerciseId, planned: target,
      }
    }))
    return session.id
  })
}

/** Moves or skips a workout that hasn't been started. */
export async function rescheduleSlot(slot: Slot, date: Day, status: 'planned' | 'skipped'): Promise<void> {
  await db.transaction('rw', [db.sessions, db.programDays], async () => {
    const existing = await sessionForSlot(slot)
    if (existing?.status === 'active' || existing?.status === 'done') return
    await db.sessions.put({ ...(existing ?? (await sessionFromSlot(slot, date, status))), ...touch(), date, status })
  })
}

/** Puts a moved or skipped workout back on its original day. */
export async function resetSlot(slot: Slot): Promise<void> {
  await db.sessions.where('slot').equals(slotKey(slot))
    .and((s) => !s.deleted && (s.status === 'planned' || s.status === 'skipped')).modify({ deleted: true, ...touch() })
}

export async function finishWorkout(id: string): Promise<void> {
  await db.transaction('rw', [db.sessions, db.local], async () => {
    await db.sessions.update(id, { status: 'done', finishedAt: Date.now(), ...touch() })
    await db.local.delete('rest')
  })
}

/** Removes a workout and what was logged in it; its slot becomes planned again. */
export async function deleteWorkout(id: string): Promise<void> {
  await db.transaction('rw', [db.sessions, db.sessionExercises, db.sets, db.cardio, db.local], async () => {
    const gone = { deleted: true, ...touch() }
    await db.sessions.update(id, gone)
    await db.sessionExercises.where('sessionId').equals(id).modify(gone)
    await db.sets.where('sessionId').equals(id).modify(gone)
    await db.cardio.where('sessionId').equals(id).modify(gone)
    await db.local.delete('rest')
  })
}

export type SetValues = Pick<SetRow, 'kind' | 'weight' | 'reps' | 'rir'>

/**
 * Logs sets and starts the rest timer together. Conditioning logs a whole round at once.
 * No rest clears the timer (drop sets, and corrections to a finished workout).
 */
export async function logSets(
  entries: { exercise: SessionExercise; values: SetValues }[],
  rest: { seconds: number; label: string } | null,
  now = Date.now(),
): Promise<void> {
  await db.transaction('rw', [db.sets, db.local], async () => {
    await db.sets.bulkAdd(entries.map(({ exercise, values }) => ({
      ...stamp(), ...values, loggedAt: now,
      sessionId: exercise.sessionId, sessionExerciseId: exercise.id, exerciseId: exercise.exerciseId,
    })))
    if (rest) await db.local.put({ key: 'rest', endsAt: now + rest.seconds * 1000, ...rest })
    else await db.local.delete('rest')
  })
}

export const updateSet = (id: string, values: SetValues) => db.sets.update(id, { ...values, ...touch() })
export const deleteSet = (id: string) => db.sets.update(id, { deleted: true, ...touch() })
export const setSessionNote = (id: string, note: string) => db.sessions.update(id, { note, ...touch() })
export const setExerciseNote = (id: string, note: string) => db.sessionExercises.update(id, { note, ...touch() })

/** Target after a swap. Circuits keep their reps; other lifts use the new exercise's own rules. */
export function swapTarget(planned: Target, plannedId: string, toId: string, session: Pick<Session, 'week' | 'kind'>): Target {
  if (toId === plannedId) return planned
  const to = getExercise(toId)
  const own = targetFor({ type: to.type, sets: planned.sets, startWeight: to.startWeight, fixedReps: to.fixedReps ?? null }, to, session.week)
  const keepReps = session.kind === 'conditioning' && own.unit === planned.unit
  return { ...own, sets: planned.sets, ...(keepReps && { low: planned.low, high: planned.high, type: planned.type, technique: null }) }
}

export async function swapExercise(se: SessionExercise, toId: string, session: Session): Promise<void> {
  await db.sessionExercises.update(se.id, {
    exerciseId: toId, target: swapTarget(se.planned, se.plannedExerciseId, toId, session), ...touch(),
  })
}

/** Changes one part of my guide notes and keeps the rest. */
const saveGuide = (id: string, change: Partial<Pick<GuideNote, 'cues' | 'video' | 'painful'>>) => db.transaction('rw', db.guides, async () => {
  await db.guides.put({ cues: '', ...(await db.guides.get(id)), ...change, id, deleted: false, ...touch() })
})
export const saveCues = (exerciseId: string, cues: string) => saveGuide(exerciseId, { cues })
export const saveVideo = (exerciseId: string, video: Video | null) => saveGuide(exerciseId, { video })
export const setPainful = (exerciseId: string, painful: boolean) => saveGuide(exerciseId, { painful })

export type CardioValues = Pick<Cardio, 'type' | 'minutes' | 'speed' | 'incline' | 'distance' | 'effort' | 'intervals'>

export async function saveCardio(session: Session, values: CardioValues, id?: string): Promise<void> {
  if (id) await db.cardio.update(id, { ...values, ...touch() })
  else await db.cardio.add({ ...stamp(), ...values, sessionId: session.id, date: session.date })
}
export const deleteCardio = (id: string) => db.cardio.update(id, { deleted: true, ...touch() })

/** Changing the start date also shifts workouts you moved but haven't started. */
export async function saveSettings(changes: Partial<Omit<Settings, 'id'>>, shiftDay?: (d: Day) => Day): Promise<void> {
  await db.transaction('rw', [db.settings, db.sessions], async () => {
    await db.settings.update('me', { ...changes, ...touch() })
    if (shiftDay) {
      await db.sessions.where('status').anyOf('planned', 'skipped').modify((s) => {
        s.date = shiftDay(s.date)
        s.updatedAt = Date.now()
      })
    }
  })
}

/** Every earlier workout that included this exercise, oldest first, with what was asked for that day. */
export async function performances(exerciseId: string, before: number): Promise<(Omit<Performance, 'sets'> & { sets: SetRow[] })[]> {
  const sets = await db.sets.where('exerciseId').equals(exerciseId)
    .filter((s) => !s.deleted && s.loggedAt < before).sortBy('loggedAt')
  const found = await Promise.all([...new Set(sets.map((s) => s.sessionId))].map(async (sessionId) => {
    const own = sets.filter((s) => s.sessionId === sessionId)
    const session = await db.sessions.get(sessionId)
    const row = await db.sessionExercises.get(own[0].sessionExerciseId)
    if (!session || !row) return []
    // If I swapped partway through, the earlier sets were done to the original target.
    const target = row.exerciseId !== exerciseId && row.plannedExerciseId === exerciseId ? row.planned : row.target
    return [{ week: session.week, target, sets: own }]
  }))
  return found.flat()
}
