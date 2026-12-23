import type { Session } from '../db/db'
import { dayForSlot, slotFor, slotKey, type Slot } from '../program/schedule'
import type { ProgramDay } from '../program/types'
import type { Day } from './dates'

export interface PlannedWorkout {
  slot: Slot
  day: ProgramDay
  /** Missing until the workout is started, moved or skipped */
  session?: Session
}

const parseSlot = (key: string): Slot => {
  const [, week, weekday] = /^w(\d+)-d(\d)$/.exec(key)!
  return { week: Number(week), weekday: Number(weekday) }
}

const RANK = { done: 3, active: 2, skipped: 1, planned: 1 }

/**
 * Two devices that were both offline can each make a record for the same slot. Work I did beats a plan
 * to move or skip it, and between equals the latest edit wins. Every device must choose the same one.
 */
export function mainSession(sessions: Session[], slot: string): Session | undefined {
  return sessions.filter((s) => !s.deleted && s.slot === slot)
    .sort((a, b) => RANK[b.status] - RANK[a.status] || b.updatedAt - a.updatedAt || (a.id < b.id ? -1 : 1))[0]
}

/** What to show on a date: the program's workout, plus any moved here, minus any moved away. */
export function workoutsOn(date: Day, startDate: Day, days: ProgramDay[], sessions: Session[]) {
  // A second record for a slot is shown only if it holds a workout; a leftover plan is not.
  const live = sessions.filter((s) => !s.deleted && s.slot
    && (s.status === 'done' || s.status === 'active' || s === mainSession(sessions, s.slot)))
  const here: PlannedWorkout[] = live.filter((s) => s.date === date).flatMap((session) => {
    const slot = parseSlot(session.slot!)
    const day = days.find((d) => d.weekday === slot.weekday)
    return day ? [{ slot, day, session }] : []
  })
  const slot = slotFor(startDate, date)
  const day = slot && days.find((d) => d.weekday === slot.weekday)
  let movedAway: PlannedWorkout | null = null
  if (slot && day && day.kind !== 'rest') {
    const session = mainSession(sessions, slotKey(slot))
    if (!session) here.unshift({ slot, day })
    else if (session.date !== date) movedAway = { slot, day, session }
  }
  return { workouts: here, movedAway, isRest: day?.kind === 'rest' }
}

/** Status of each of a program week's seven days, by slot, wherever the workout was actually done. */
export function weekStatus(week: number, startDate: Day, days: ProgramDay[], sessions: Session[]) {
  return days.toSorted((a, b) => a.weekday - b.weekday).map((day) => {
    const slot = { week, weekday: day.weekday }
    const session = mainSession(sessions, slotKey(slot))
    return {
      date: dayForSlot(startDate, slot),
      day,
      status: day.kind === 'rest' ? ('rest' as const) : session?.status ?? ('planned' as const),
    }
  })
}
