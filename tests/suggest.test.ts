import { describe, expect, it } from 'vitest'
import { dropWeight, e1RM, roundDown, suggest, type Performance } from '../src/lib/suggest'
import { getExercise } from '../src/program/exercises'
import { PROGRAM_WEEKS, targetFor } from '../src/program/schedule'
import { SEED_EXERCISES } from '../src/program/seed'

const DUMBBELLS = Array.from({ length: 12 }, (_, i) => (i + 1) * 5)
const targetIn = (id: string, week: number) => {
  const planned = SEED_EXERCISES.find((e) => e.exerciseId === id)!
  return targetFor(planned, getExercise(id), week)
}
type S = [weight: number | null, reps: number, rir?: number | null]
/** An earlier workout: one entry per set. */
const did = (id: string, week: number, ...sets: S[]): Performance => ({
  week, target: targetIn(id, week), sets: sets.map(([weight, reps, rir = 2]) => ({ kind: 'work', weight, reps, rir })),
})
const same = (n: number, s: S): S[] => Array.from({ length: n }, () => s)
const next = (id: string, week: number, history: Performance[], more: { dumbbells?: number[]; painful?: boolean } = {}) =>
  suggest({ exercise: getExercise(id), target: targetIn(id, week), week, history, dumbbells: DUMBBELLS, ...more })

describe('first use', () => {
  it('starts every exercise at its program weight', () => {
    for (const e of SEED_EXERCISES) expect(next(e.exerciseId, 1, []).weight, e.exerciseId).toBe(e.startWeight)
  })
  it('rounds the start down to a dumbbell I own', () => expect(next('flat-press', 1, [], { dumbbells: [10, 20, 30] }).weight).toBe(20))
  it('ignores a workout with only warm-ups', () => {
    const warm = did('flat-press', 1, [10, 15]); warm.sets[0].kind = 'warmup'
    expect(next('flat-press', 2, [warm])).toMatchObject({ weight: 25, reason: expect.stringContaining('First time') })
  })
})

describe('estimating from the last workout', () => {
  it('uses the formula', () => {
    expect(e1RM(30, 10, 2)).toBeCloseTo(42)
    expect(e1RM(30, 10, null)).toBeCloseTo(42) // unknown effort counts as 2 left
    expect(roundDown(34.9999999, DUMBBELLS)).toBe(35)
    expect(roundDown(34.9, DUMBBELLS)).toBe(30)
    expect(roundDown(2, DUMBBELLS)).toBe(5)
  })
  it('goes up one step when it was easy', () => expect(next('goblet-squat', 4, [did('goblet-squat', 3, ...same(4, [35, 15, 4]))])).toMatchObject({ weight: 40, reason: expect.stringContaining('Up from 35') }))
  it('stays put when I did what was suggested', () => {
    const s = next('flat-press', 1, [])
    expect(s.reps).toBe(14)
    expect(next('flat-press', 2, [did('flat-press', 1, ...same(2, [25, s.reps]))]).weight).toBe(25)
  })
  it('never goes lighter after hitting the range on every set', () => {
    // The formula alone would round each of these down to 20.
    for (const sets of [same(2, [25, 13]), same(2, [25, 12, 0]), [[25, 13], [25, 12]] as S[]]) {
      expect(next('flat-press', 2, [did('flat-press', 1, ...sets)])).toMatchObject({ weight: 25, reason: 'You hit the range on every set, so stay at 25 lb.' })
    }
  })
  it('may still go lighter if a set fell short, I dropped the weight, or reps went up', () => {
    expect(next('flat-press', 2, [did('flat-press', 1, [25, 12, 0], [25, 11, 0])]).weight).toBe(20)
    expect(next('flat-press', 2, [did('flat-press', 1, [25, 12, 0], [20, 13, 0])]).weight).toBe(20)
    expect(next('flat-press', 7, [did('flat-press', 6, ...same(4, [40, 6]))]).weight).toBe(30)
  })
  it('only suggests dumbbells I still own', () => {
    expect(next('flat-press', 2, [did('flat-press', 1, ...same(2, [25, 13]))], { dumbbells: [10, 20] }).weight).toBe(20)
  })
  it('raises weight as rep targets fall through a cycle', () => {
    expect(next('goblet-squat', 5, [did('goblet-squat', 4, ...same(4, [40, 11, 3]))]).weight).toBe(45)
  })
  it('limits the jump to 10% or one dumbbell, whichever is larger', () => {
    expect(next('flat-press', 6, [did('flat-press', 5, ...same(4, [20, 20, 4]))]).weight).toBe(25) // one step
    expect(next('flat-press', 6, [did('flat-press', 5, ...same(4, [50, 20, 4]))], { dumbbells: [45, 50, 52.5, 55, 60] }).weight).toBe(55) // 10%
    expect(next('flat-press', 6, [did('flat-press', 5, ...same(4, [20, 20, 4]))], { dumbbells: [10, 20, 35] }).weight).toBe(20) // the next one is too heavy for the estimate
  })
  it('ignores warm-up, rest-pause and drop sets', () => {
    const p = did('lateral-raise', 3, ...same(3, [10, 14]))
    for (const kind of ['warmup', 'rest-pause', 'drop'] as const) p.sets.push({ kind, weight: 60, reps: 30, rir: 4 })
    expect(next('lateral-raise', 4, [p]).weight).toBe(10)
  })
  it('goes lighter when the last weight was too heavy', () => {
    expect(next('flat-press', 2, [did('flat-press', 1, ...same(2, [40, 6, 0]))])).toMatchObject({ weight: 30, reason: expect.stringContaining('Lighter') })
  })
})

describe('missed reps', () => {
  it('never goes up after 2 sets under the range, even if one set was great', () => {
    const p = did('flat-press', 3, [25, 20, 4], [25, 14], [25, 10, 0], [25, 9, 0])
    expect(next('flat-press', 4, [p])).toMatchObject({ weight: 25, reason: expect.stringContaining('No increase: 2 sets') })
  })
  it('one missed set does not block an increase', () => {
    expect(next('flat-press', 4, [did('flat-press', 3, [25, 20, 4], [25, 14], [25, 13], [25, 11, 0])]).weight).toBe(30)
  })
  it('suggests less or the same when reps are higher next time', () => {
    expect(next('flat-press', 7, [did('flat-press', 6, ...same(4, [40, 4, 0]))]).weight).toBeLessThanOrEqual(40)
  })
  it('also holds back a new-cycle increase', () => {
    const history = [did('flat-press', 3, ...same(4, [25, 14])), did('flat-press', 6, ...same(4, [25, 4, 0]))]
    expect(next('flat-press', 7, history).weight).toBe(25)
  })
})

describe('a new cycle', () => {
  const later = did('flat-press', 6, ...same(4, [40, 6]))
  const week3 = (...sets: S[]) => next('flat-press', 7, [did('flat-press', 3, ...sets), later])
  it('adds 5 lb to the same week of last cycle when every set was reached', () => expect(week3(...same(4, [25, 12, 1]))).toMatchObject({ weight: 30, reps: 14 }))
  it('repeats it when a set fell short', () => expect(week3([25, 14], [25, 14], [25, 14], [25, 11])).toMatchObject({ weight: 25, reason: expect.stringContaining('Repeat') }))
  it('repeats it when effort averaged under 1 left', () => expect(week3([25, 14, 1], [25, 14, 1], [25, 13, 1], [25, 12, 0]).weight).toBe(25))
  it('repeats it when I left sets out or dropped the weight partway', () => {
    expect(week3(...same(3, [25, 14])).weight).toBe(25)
    expect(week3([25, 14], [25, 14], [25, 14], [20, 14]).weight).toBe(25)
  })
  it('matches week for week, and looks back only one cycle', () => {
    const history = [did('flat-press', 4, ...same(4, [35, 10])), did('flat-press', 7, ...same(4, [30, 14]))]
    expect(next('flat-press', 8, history).weight).toBe(40)
    expect(next('flat-press', 12, history).reason).not.toContain('last cycle')
  })
  it('falls back to the last workout when that week was skipped', () => {
    expect(next('flat-press', 7, [later])).toMatchObject({ weight: 30, reason: 'Lighter than last time because the reps are higher.' })
  })
  it('says so when the next dumbbell is a bigger jump than 5 lb', () => {
    const r = next('flat-press', 7, [did('flat-press', 3, ...same(4, [25, 14]))], { dumbbells: [15, 25, 40] })
    expect(r).toMatchObject({ weight: 25, reason: expect.stringContaining('bigger jump') })
  })
})

describe('the heaviest dumbbell', () => {
  it('suggests it with slower lowering or more reps', () => {
    const easy = next('goblet-squat', 5, [did('goblet-squat', 4, ...same(4, [60, 11, 4]))])
    expect(easy).toMatchObject({ weight: 60, reason: expect.stringMatching(/heaviest dumbbell.*3–4 seconds/) })
    expect(next('goblet-squat', 7, [did('goblet-squat', 3, ...same(4, [60, 14]))])).toEqual({ ...easy, reps: 14 })
  })
  it('comes down to it if I remove heavier ones', () => {
    expect(next('goblet-squat', 5, [did('goblet-squat', 4, ...same(4, [60, 11]))], { dumbbells: [20, 40] }).weight).toBe(40)
  })
})

describe('bodyweight, band, calf and ab work', () => {
  it('adds a rep at a time', () => {
    expect(next('push-up', 2, [did('push-up', 1, ...same(2, [null, 11]))])).toMatchObject({ weight: null, reps: 12 })
    expect(next('split-squat', 2, [did('split-squat', 1, ...same(2, [null, 12]))])).toMatchObject({ weight: null, reps: 13 })
    expect(next('plank', 2, [did('plank', 1, ...same(2, [null, 40, null]))]).reps).toBe(45)
  })
  it('suggests something harder at the top of the range', () => {
    expect(next('push-up', 2, [did('push-up', 1, ...same(2, [null, 15]))])).toMatchObject({ reps: 15, reason: expect.stringContaining('harder variation') })
    expect(next('band-row', 2, [did('band-row', 1, ...same(2, [null, 20]))]).reason).toContain('stronger band')
    expect(next('plank', 2, [did('plank', 1, ...same(2, [null, 60, null]))]).reason).toContain('60 sec on every set')
  })
  it('waits until every set gets there', () => {
    expect(next('push-up', 2, [did('push-up', 1, [null, 15], [null, 14])])).toMatchObject({ reps: 15, reason: expect.stringContaining('try 15') })
  })
  it('adds weight to calf raises at the top, then builds reps again', () => {
    expect(next('seated-calf-raise', 2, [did('seated-calf-raise', 1, ...same(2, [25, 20]))])).toMatchObject({ weight: 30, reps: 15 })
    expect(next('seated-calf-raise', 2, [did('seated-calf-raise', 1, ...same(2, [25, 17]))])).toMatchObject({ weight: 25, reps: 18 })
    expect(next('seated-calf-raise', 2, [did('seated-calf-raise', 1, ...same(2, [60, 20]))])).toMatchObject({ weight: 60, reason: expect.stringContaining('heaviest') })
  })
  it('compares a new cycle with the same week, not last week’s heavier low reps', () => {
    const history = [did('seated-calf-raise', 3, ...same(4, [25, 27])), did('seated-calf-raise', 6, ...same(4, [45, 11]))]
    expect(next('seated-calf-raise', 7, history)).toMatchObject({ weight: 25, reps: 28 })
  })
  it('uses the weighted rules once I add weight to a bodyweight lift', () => {
    expect(next('split-squat', 5, [did('split-squat', 4, ...same(3, [40, 11, 3]))]).weight).toBe(45)
  })
})

it('conditioning lifts keep their weight and listed reps', () => {
  expect(next('squat-to-press', 3, [did('squat-to-press', 2, ...same(2, [15, 10, 4]))])).toMatchObject({ weight: 15, reps: 10 })
  expect(next('ball-twist', 3, [did('ball-twist', 2, ...same(2, [8, 10, 4]))])).toMatchObject({ weight: 8, reps: 10 })
})

it('painful exercises never progress', () => {
  expect(next('flat-press', 2, [did('flat-press', 1, ...same(2, [25, 15, 4]))], { painful: true })).toMatchObject({ weight: 25, reps: 14 })
  expect(next('push-up', 2, [did('push-up', 1, ...same(2, [null, 11]))], { painful: true })).toMatchObject({ weight: null, reps: 11 })
  expect(next('flat-press', 7, [did('flat-press', 3, ...same(4, [25, 15, 4]))], { painful: true }).weight).toBe(25)
})

it('a drop set goes to this cycle’s week 1 weight', () => {
  const history = [did('lateral-raise', 3, ...same(3, [10, 14])), did('lateral-raise', 7, ...same(3, [15, 14]))]
  expect(dropWeight(9, 25, history, DUMBBELLS)).toBe(15)
  expect(dropWeight(5, 25, history, DUMBBELLS)).toBe(10)
  expect(dropWeight(5, 10, history, DUMBBELLS)).toBe(5) // week 1 wasn't lighter
  expect(dropWeight(5, 25, [], DUMBBELLS)).toBe(20)
  expect(dropWeight(5, null, history, DUMBBELLS)).toBeNull()
})

it('following every suggestion for 14 weeks stays sensible for all 29 exercises', () => {
  for (const { exerciseId: id } of SEED_EXERCISES) for (const rir of [0, 2, 4]) {
    const history: Performance[] = []
    for (let week = 1; week <= PROGRAM_WEEKS; week++) {
      const s = next(id, week, history)
      const where = `${id}, week ${week}, ${rir} left`
      expect(s.reason, where).toMatch(/^[A-Z].*\.$/)
      expect(s.reason, where).not.toMatch(/undefined|NaN|null|Infinity/)
      expect(s.reps, where).toBeGreaterThan(0)
      if (s.weight !== null && getExercise(id).load !== 'ball') expect(DUMBBELLS, where).toContain(s.weight)
      history.push(did(id, week, ...same(targetIn(id, week).sets, [s.weight, s.reps, rir])))
    }
  }
})
