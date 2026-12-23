import { describe, expect, it } from 'vitest'
import { addDays } from '../src/lib/dates'
import { EXERCISES, getExercise } from '../src/program/exercises'
import { cardioFor, dayForSlot, phaseOf, slotFor, targetFor } from '../src/program/schedule'
import { SEED_DAYS, SEED_EXERCISES } from '../src/program/seed'

const START = '2026-12-28'

// Typed in from the brief, separately from the app's own tables.
const REPS: Record<string, string[]> = {
  //          ramp     wk1      wk2      wk3      wk4
  main:      ['12-15', '12-15', '9-11',  '6-8',   '5-6'],
  isolation: ['12-15', '12-15', '9-11',  '8-10',  '8-10'],
  calves:    ['15-20', '25-30', '15-20', '10-14', '10-12'],
  abs:       ['12-15', '20-30', '15-19', '10-14', '10-12'],
}
const TECH = [null, 'rest-pause', 'rest-pause', 'drop', 'drop']
const PLAN: [id: string, type: string, sets: number, start: number | null][][] = [
  [['flat-press', 'main', 4, 25], ['incline-press', 'main', 3, 20], ['incline-flye', 'isolation', 3, 10], ['close-grip-press', 'main', 3, 20], ['overhead-extension', 'isolation', 3, 20], ['single-leg-calf-raise', 'calves', 4, null]],
  [['one-arm-row', 'main', 4, 30], ['chest-supported-row', 'main', 3, 20], ['pullover', 'isolation', 3, 25], ['band-row', '15-20', 3, null], ['standing-curl', 'isolation', 4, 15], ['incline-curl', 'isolation', 3, 10], ['ball-crunch', 'abs', 3, null]],
  [['squat-to-press', '10-10', 3, 15], ['push-up', '10-15', 3, null], ['bent-over-row', '12-12', 3, 20], ['step-back-lunge', '8-8', 3, 10], ['ball-twist', '10-10', 3, 8]],
  [['seated-press', 'main', 4, 15], ['lateral-raise', 'isolation', 3, 10], ['rear-delt-raise', 'isolation', 3, 5], ['shrug', 'main', 4, 35], ['seated-calf-raise', 'calves', 4, 25]],
  [['goblet-squat', 'main', 4, 35], ['split-squat', 'main', 3, null], ['romanian-deadlift', 'main', 4, 30], ['ball-leg-curl', '10-15', 3, null], ['reverse-crunch', 'abs', 3, null], ['plank', '60-60', 3, null]],
  [], [],
]

describe('program', () => {
  it('has all 29 exercises, each used once', () => {
    expect(EXERCISES.size).toBe(29)
    expect(new Set(SEED_EXERCISES.map((e) => e.exerciseId)).size).toBe(29)
  })

  it('runs 14 weeks, 28 Dec 2026 to 4 Apr 2027', () => {
    expect(slotFor(START, '2026-12-27')).toBeNull()
    expect(slotFor(START, START)).toEqual({ week: 1, weekday: 0 })
    expect(slotFor(START, '2027-04-04')).toEqual({ week: 14, weekday: 6 })
    expect(slotFor(START, '2027-04-05')).toBeNull()
  })

  it('has 70 planned sessions', () => {
    expect(SEED_DAYS.filter((d) => d.kind !== 'rest').length * 14).toBe(70)
  })

  it('puts cycles in weeks 3-6, 7-10 and 11-14', () => {
    expect(phaseOf(2)).toEqual({ ramp: true })
    expect(phaseOf(3)).toEqual({ ramp: false, cycle: 1, cycleWeek: 1 })
    expect(phaseOf(7)).toEqual({ ramp: false, cycle: 2, cycleWeek: 1 })
    expect(phaseOf(14)).toEqual({ ramp: false, cycle: 3, cycleWeek: 4 })
  })

  it('moves every date when the start date moves', () => {
    expect(dayForSlot('2027-01-04', { week: 1, weekday: 2 })).toBe('2027-01-06')
  })

  for (let n = 0; n < 98; n++) {
    const day = addDays(START, n)
    const week = Math.floor(n / 7) + 1
    const row = week <= 2 ? 0 : ((week - 3) % 4) + 1
    it(`${day} (week ${week}, day ${(n % 7) + 1}) has the right exercises, sets and reps`, () => {
      const slot = slotFor(START, day)!
      const actual = SEED_EXERCISES.filter((e) => e.dayId === `day-${slot.weekday}`)
        .sort((a, b) => a.order - b.order)
        .map((e) => {
          const t = targetFor(e, getExercise(e.exerciseId), slot.week)
          return [e.exerciseId, t.sets, `${t.low}-${t.high}`, t.technique, t.startWeight]
        })
      expect(actual).toEqual(PLAN[n % 7].map(([id, type, sets, start]) => [
        id, week <= 2 ? 2 : sets, REPS[type]?.[row] ?? type, type === 'isolation' ? TECH[row] : null, start,
      ]))
    })
  }

  it('uses 5 intervals in ramp-up and 8 after', () => {
    const plan = SEED_DAYS[2].cardio
    expect(cardioFor(plan, 2)?.intervals).toBe(5)
    expect(cardioFor(plan, 3)?.intervals).toBe(8)
  })
})
