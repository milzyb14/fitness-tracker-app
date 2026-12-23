import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import * as a from '../src/db/actions'
import { db, type SetRow } from '../src/db/db'
import { addDays } from '../src/lib/dates'
import { weekStatus, workoutsOn } from '../src/lib/day-view'
import { stepWeight, suggest } from '../src/lib/suggest'

const START = '2026-12-28'
const MON = { week: 1, weekday: 0 }
const REST = { seconds: 120, label: 'Rest' }
const set = (weight: number | null, reps = 13) => ({ kind: 'work' as const, weight, reps, rir: 2 })
const view = async (date: string) => workoutsOn(date, START, await db.programDays.toArray(), await db.sessions.toArray())
const exercises = (id: string) => db.sessionExercises.where('sessionId').equals(id).sortBy('order')

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('workouts', () => {
  it('copies the plan, so editing the program leaves history alone', async () => {
    const id = await a.startWorkout(MON, START)
    await db.programExercises.update('day-0-flat-press', { sets: 9, startWeight: 60 })
    const [press] = await exercises(id)
    expect(press.planned).toMatchObject({ sets: 2, low: 12, high: 15, startWeight: 25 })
  })

  it('starts only one workout when Start is double-tapped', async () => {
    const [x, y] = await Promise.all([a.startWorkout(MON, START), a.startWorkout(MON, START)])
    expect(x).toBe(y)
    expect(await db.sessionExercises.count()).toBe(6)
  })

  it('keeps everything when the app closes and reopens', async () => {
    const id = await a.startWorkout(MON, START)
    await a.logSets([{ exercise: (await exercises(id))[0], values: set(25) }], REST)
    db.close()
    await db.open()
    expect((await db.sessions.get(id))?.status).toBe('active')
    expect(await db.sets.count()).toBe(1)
    expect(await db.local.get('rest')).toBeTruthy()
  })

  it('moves, skips and restores a workout', async () => {
    await a.rescheduleSlot(MON, '2026-12-29', 'planned')
    expect((await view(START)).workouts).toHaveLength(0)
    expect((await view(START)).movedAway?.session?.date).toBe('2026-12-29')
    expect((await view('2026-12-29')).workouts).toHaveLength(2)
    await a.resetSlot(MON)
    expect((await view(START)).workouts).toHaveLength(1)
    await a.rescheduleSlot(MON, START, 'skipped')
    expect((await view(START)).workouts[0].session?.status).toBe('skipped')
  })

  it('counts a workout done on another day toward its own week', async () => {
    await a.finishWorkout(await a.startWorkout(MON, '2026-12-30'))
    const week = weekStatus(1, START, await db.programDays.toArray(), await db.sessions.toArray())
    expect(week.map((d) => d.status)).toEqual(['done', 'planned', 'planned', 'planned', 'planned', 'rest', 'rest'])
  })

  it('shifts moved workouts with the start date but not finished ones', async () => {
    await a.finishWorkout(await a.startWorkout(MON, START))
    await a.rescheduleSlot({ week: 1, weekday: 1 }, '2026-12-30', 'planned')
    await a.saveSettings({ startDate: '2027-01-04' }, (d) => addDays(d, 7))
    const dates = (await db.sessions.toArray()).map((s) => [s.status, s.date])
    expect(dates).toContainEqual(['done', START])
    expect(dates).toContainEqual(['planned', '2027-01-06'])
  })

  it('deleting a workout frees its slot and hides its sets from history', async () => {
    const id = await a.startWorkout(MON, START)
    await a.logSets([{ exercise: (await exercises(id))[0], values: set(30) }], REST)
    await a.deleteWorkout(id)
    expect((await view(START)).workouts[0].session).toBeUndefined()
    expect(await a.lastPerformance('flat-press', Infinity)).toEqual([])
  })

  it('swaps an exercise but remembers what was planned', async () => {
    const id = await a.startWorkout(MON, START)
    const session = (await db.sessions.get(id))!
    const [press] = await exercises(id)
    await a.swapExercise(press, 'plank', session)
    let now = (await db.sessionExercises.get(press.id))!
    expect(now.target).toMatchObject({ unit: 'sec', low: 60, sets: 2, startWeight: null })
    expect(now).toMatchObject({ plannedExerciseId: 'flat-press', planned: { unit: 'reps' } })
    await a.swapExercise(now, 'flat-press', session)
    now = (await db.sessionExercises.get(press.id))!
    expect(now.target).toEqual(now.planned)
  })
})

describe('prefill', () => {
  const target = { sets: 2, low: 12, high: 15, unit: 'reps', perSide: false, type: 'main', technique: null, startWeight: 25 } as const
  it('uses the starting weight first, then the last working weight', () => {
    expect(suggest(target, [])).toMatchObject({ weight: 25, reps: 13 })
    const last = [{ kind: 'warmup', weight: 50 }, { kind: 'work', weight: 30 }, { kind: 'drop', weight: 15 }] as SetRow[]
    expect(suggest(target, last).weight).toBe(30)
  })
  it('steps through the dumbbells you own', () => {
    expect(stepWeight(25, 1, [10, 25, 40], false)).toBe(40)
    expect(stepWeight(27, -1, [10, 25, 40], false)).toBe(25)
    expect(stepWeight(40, 1, [10, 25, 40], false)).toBe(40)
    expect(stepWeight(10, -1, [10, 25, 40], true)).toBeNull()
    expect(stepWeight(null, 1, [10, 25, 40], true)).toBe(10)
  })
})
