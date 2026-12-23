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

/** What to show on a date: the program's workout, plus any moved here, minus any moved away. */
export function workoutsOn(date: Day, startDate: Day, days: ProgramDay[], sessions: Session[]) {
  const live = sessions.filter((s) => !s.deleted && s.slot)
  const here: PlannedWorkout[] = live.filter((s) => s.date === date).flatMap((session) => {
    const slot = parseSlot(session.slot!)
    const day = days.find((d) => d.weekday === slot.weekday)
    return day ? [{ slot, day, session }] : []
  })
  const slot = slotFor(startDate, date)
  const day = slot && days.find((d) => d.weekday === slot.weekday)
  let movedAway: PlannedWorkout | null = null
  if (slot && day && day.kind !== 'rest') {
    const session = live.find((s) => s.slot === slotKey(slot))
    if (!session) here.unshift({ slot, day })
    else if (session.date !== date) movedAway = { slot, day, session }
  }
  return { workouts: here, movedAway, isRest: day?.kind === 'rest' }
}

/** Status of each of a program week's seven days, by slot, wherever the workout was actually done. */
export function weekStatus(week: number, startDate: Day, days: ProgramDay[], sessions: Session[]) {
  return days.toSorted((a, b) => a.weekday - b.weekday).map((day) => {
    const slot = { week, weekday: day.weekday }
    const session = sessions.find((s) => !s.deleted && s.slot === slotKey(slot))
    return {
      date: dayForSlot(startDate, slot),
      day,
      status: day.kind === 'rest' ? ('rest' as const) : session?.status ?? ('planned' as const),
    }
  })
}
