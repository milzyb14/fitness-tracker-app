import { addDays, daysBetween, type Day } from '../lib/dates'
import type { CardioPlan, Exercise, RepRange, RepType, Target, Technique } from './types'

export const PROGRAM_WEEKS = 14
export const RAMP_WEEKS = 2

export interface Slot { week: number; weekday: number }

/** Which program week and weekday a date falls on, or null outside the program. */
export function slotFor(startDate: Day, day: Day): Slot | null {
  const n = daysBetween(startDate, day)
  if (n < 0 || n >= PROGRAM_WEEKS * 7) return null
  return { week: Math.floor(n / 7) + 1, weekday: n % 7 }
}

export function dayForSlot(startDate: Day, slot: Slot): Day {
  return addDays(startDate, (slot.week - 1) * 7 + slot.weekday)
}

export const slotKey = (s: Slot) => `w${s.week}-d${s.weekday}`

export type WeekPhase = { ramp: true } | { ramp: false; cycle: number; cycleWeek: 1 | 2 | 3 | 4 }

export function phaseOf(week: number): WeekPhase {
  if (week <= RAMP_WEEKS) return { ramp: true }
  const n = week - RAMP_WEEKS - 1
  return { ramp: false, cycle: Math.floor(n / 4) + 1, cycleWeek: ((n % 4) + 1) as 1 | 2 | 3 | 4 }
}

export function weekLabel(week: number): string {
  const p = phaseOf(week)
  return p.ramp ? `Week ${week} · Ramp-up` : `Week ${week} · Cycle ${p.cycle}, week ${p.cycleWeek}`
}

type Ranged = Exclude<RepType, 'fixed'>
const RAMP: Record<Ranged, RepRange> = { main: [12, 15], isolation: [12, 15], calves: [15, 20], abs: [12, 15] }
const CYCLE: Record<1 | 2 | 3 | 4, Record<Ranged, RepRange> & { technique: Technique }> = {
  1: { main: [12, 15], isolation: [12, 15], calves: [25, 30], abs: [20, 30], technique: 'rest-pause' },
  2: { main: [9, 11], isolation: [9, 11], calves: [15, 20], abs: [15, 19], technique: 'rest-pause' },
  3: { main: [6, 8], isolation: [8, 10], calves: [10, 14], abs: [10, 14], technique: 'drop' },
  4: { main: [5, 6], isolation: [8, 10], calves: [10, 12], abs: [10, 12], technique: 'drop' },
}

export function targetFor(
  slot: { type: RepType; sets: number; startWeight: number | null; fixedReps: RepRange | null },
  exercise: Exercise,
  week: number,
): Target {
  const p = phaseOf(week)
  const range = slot.type === 'fixed'
    ? slot.fixedReps ?? exercise.fixedReps ?? [10, 15]
    : (p.ramp ? RAMP : CYCLE[p.cycleWeek])[slot.type]
  return {
    sets: p.ramp ? 2 : slot.sets,
    low: range[0],
    high: range[1],
    unit: exercise.unit ?? 'reps',
    perSide: exercise.perSide ?? false,
    type: slot.type,
    technique: slot.type === 'isolation' && !p.ramp ? CYCLE[p.cycleWeek].technique : null,
    startWeight: slot.startWeight,
  }
}

/** Ramp-up shortens the Wednesday intervals from 8 to 5 (10 easy min + 90 sec each). */
export function cardioFor(plan: CardioPlan | null, week: number): CardioPlan | null {
  if (plan?.kind !== 'intervals' || !phaseOf(week).ramp) return plan
  return { ...plan, intervals: 5, minutes: 17.5 }
}

export function formatTarget(t: Target): string {
  const range = t.low === t.high ? `${t.low}` : `${t.low}–${t.high}`
  return `${range} ${t.unit}${t.perSide ? ' per side' : ''}`
}
