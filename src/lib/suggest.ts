import type { SetRow } from '../db/db'
import { phaseOf } from '../program/schedule'
import type { Exercise, Target } from '../program/types'

// Pure functions: everything they need is passed in, so every rule can be tested without a database.

type LoggedSet = Pick<SetRow, 'kind' | 'weight' | 'reps' | 'rir'>

/** One earlier workout's sets of an exercise, with what was asked for that day. */
export interface Performance { week: number; target: Target; sets: LoggedSet[] }

export interface Suggestion { weight: number | null; reps: number; reason: string }

export interface SuggestInput {
  exercise: Exercise
  target: Target
  week: number
  /** Earlier workouts, oldest first */
  history: Performance[]
  dumbbells: number[]
  painful?: boolean
}

const DEFAULT_RIR = 2
const SLOWER = 'Lower for 3–4 seconds or add reps.'

/** The most you could probably lift once, judged from one set. */
export const e1RM = (weight: number, reps: number, rir: number | null) => weight * (1 + (reps + (rir ?? DEFAULT_RIR)) / 30)

/** Heaviest dumbbell at or under a weight, or the lightest one if they are all heavier. */
export function roundDown(weight: number, dumbbells: number[]): number {
  if (dumbbells.length === 0) return weight
  // The tiny extra stops 34.9999999 from counting as less than 35.
  const fits = dumbbells.filter((d) => d <= weight + 1e-6)
  return fits.length ? Math.max(...fits) : Math.min(...dumbbells)
}

const work = (p: Performance) => p.sets.filter((s) => s.kind === 'work')
const heaviest = (p: Performance) => Math.max(...work(p).map((s) => s.weight ?? 0))
const mean = (ns: number[]) => ns.reduce((a, b) => a + b, 0) / ns.length
const times = (n: number, unit: Target['unit']) => (unit === 'sec' ? `${n} sec` : `${n} reps`)

/** The same week of the previous 4-week cycle, if it was done. */
function sameWeekLastCycle(week: number, history: Performance[]): Performance | undefined {
  const now = phaseOf(week)
  if (now.ramp) return undefined
  return history.findLast((p) => {
    const then = phaseOf(p.week)
    return !then.ramp && then.cycle === now.cycle - 1 && then.cycleWeek === now.cycleWeek
  })
}

export function suggest(input: SuggestInput): Suggestion {
  const history = input.history.filter((p) => work(p).length > 0)
  const { target, exercise, dumbbells } = input
  const last = history.at(-1)
  if (!last) {
    const weight = target.startWeight !== null && exercise.load === 'dumbbell' ? roundDown(target.startWeight, dumbbells) : target.startWeight
    return { weight, reps: middleReps(target), reason: 'First time: your program’s starting point.' }
  }
  if (input.painful) return holdBack(target, last)

  const earlier = target.type === 'fixed' ? undefined : sameWeekLastCycle(input.week, history)
  const from = earlier ?? last
  const weighted = work(from).some((s) => s.weight !== null)
  if (weighted && (target.type === 'main' || target.type === 'isolation')) return nextWeight(input, last, earlier)
  if (weighted && target.type === 'fixed' && target.startWeight !== null) {
    const weight = heaviest(last)
    return { weight, reps: middleReps(target), reason: `Same as last time. Go heavier if every rep felt easy.` }
  }
  return nextReps(input, from)
}

/** Rounded up: the formula aims at the exact middle, so aiming under it would lower the weight every week. */
const middleReps = (t: Target) => Math.ceil((t.low + t.high) / 2)

/** Painful: never more weight or reps than last time. */
function holdBack(target: Target, last: Performance): Suggestion {
  const weighted = work(last).some((s) => s.weight !== null)
  return {
    weight: weighted ? heaviest(last) : null,
    reps: Math.min(middleReps(target), Math.floor(mean(work(last).map((s) => s.reps)))),
    reason: 'No increase while this is marked as painful.',
  }
}

/** Weighted main and isolation lifts. */
function nextWeight({ target, dumbbells }: SuggestInput, last: Performance, earlier?: Performance): Suggestion {
  const reps = middleReps(target)
  const lastWeight = heaviest(last)
  const max = dumbbells.length ? Math.max(...dumbbells) : Infinity
  let wanted: number
  let reason: string

  if (earlier) {
    const weight = heaviest(earlier)
    const sets = work(earlier)
    const earned = sets.length >= earlier.target.sets
      && sets.every((s) => s.weight === weight && s.reps >= earlier.target.low)
      && mean(sets.map((s) => s.rir ?? DEFAULT_RIR)) >= 1
    wanted = earned ? weight + 5 : weight
    reason = earned
      ? `You hit every set at ${weight} lb in this week of last cycle, so add 5.`
      : `Repeat this week’s weight from last cycle and aim for ${target.low}+ on every set.`
    if (earned && wanted <= max && roundDown(wanted, dumbbells) <= weight) reason = `You’re ready for more than ${weight} lb, but your next dumbbell is a bigger jump.`
  } else {
    const best = work(last).filter((s) => s.weight !== null)
      .reduce((a, b) => (e1RM(b.weight!, b.reps, b.rir) > e1RM(a.weight!, a.reps, a.rir) ? b : a))
    const estimate = e1RM(best.weight!, best.reps, best.rir) / (1 + ((target.low + target.high) / 2 + 2) / 30)
    const step = dumbbells.filter((d) => d > lastWeight).sort((a, b) => a - b)[0] ?? lastWeight + 5
    wanted = Math.min(estimate, Math.max(lastWeight * 1.1, step))
    // My own rule, added to the brief: hitting the range on every set never earns a lighter weight.
    const hitAll = work(last).every((s) => s.weight === lastWeight && s.reps >= last.target.low)
    const harderNow = target.low > last.target.low || target.high > last.target.high
    const hold = hitAll && !harderNow && roundDown(wanted, dumbbells) < lastWeight
    if (hold) wanted = lastWeight
    const next = roundDown(wanted, dumbbells)
    reason = hold && next === lastWeight ? `You hit the range on every set, so stay at ${lastWeight} lb.`
      : next > lastWeight ? `Up from ${lastWeight} lb: your best set was ${best.weight} × ${best.reps} with ${best.rir ?? DEFAULT_RIR} left.`
      : next === lastWeight ? `Same as last time, based on your best set of ${best.weight} × ${best.reps}.`
      : target.low > last.target.low ? 'Lighter than last time because the reps are higher.'
      : `Lighter than last time so you can reach ${target.low}–${target.high} reps.`
  }

  const missed = work(last).filter((s) => s.reps < last.target.low).length
  if (missed >= 2 && roundDown(wanted, dumbbells) > lastWeight) {
    wanted = lastWeight
    reason = `No increase: ${missed} sets came in under ${last.target.low} reps last time.`
  }
  if (wanted > max + 1e-6) return { weight: max, reps, reason: `This is your heaviest dumbbell. ${SLOWER}` }
  return { weight: roundDown(wanted, dumbbells), reps, reason }
}

/** Bodyweight, band, calf and ab work: add reps first, then make it harder. */
function nextReps({ exercise, target, dumbbells }: SuggestInput, from: Performance): Suggestion {
  const sets = work(from)
  const weight = sets.some((s) => s.weight !== null) ? heaviest(from) : null
  const { high, unit } = target
  const atTop = sets.every((s) => s.reps >= high && (weight === null || s.weight === weight))
  if (!atTop) {
    const usual = Math.floor(mean(sets.map((s) => s.reps)))
    const reps = Math.min(high, usual + (unit === 'sec' ? 5 : 1))
    const reason = reps > usual ? `You averaged ${times(usual, unit)} last time, so try ${reps}.` : `Reach ${times(high, unit)} on every set before making it harder.`
    return { weight, reps, reason }
  }
  if (weight !== null) {
    const next = stepWeight(weight, 1, dumbbells, false)!
    if (next > weight) return { weight: next, reps: target.low, reason: `You reached ${times(high, unit)} at ${weight} lb, so add weight.` }
    return { weight, reps: high, reason: `This is your heaviest dumbbell. ${SLOWER}` }
  }
  const harder = exercise.load === 'band' ? 'Use a stronger band.' : unit === 'sec' ? 'Try a harder variation.' : 'Add weight or try a harder variation.'
  return { weight, reps: high, reason: `You reached ${times(high, unit)} on every set. ${harder}` }
}

/** A drop set goes down to this cycle's week 1 weight, or one dumbbell lighter if that isn't lower. */
export function dropWeight(week: number, current: number | null, history: Performance[], dumbbells: number[]): number | null {
  if (current === null) return null
  const now = phaseOf(week)
  const first = history.findLast((p) => {
    const then = phaseOf(p.week)
    return !now.ramp && !then.ramp && then.cycle === now.cycle && then.cycleWeek === 1 && work(p).length > 0
  })
  const weight = first ? heaviest(first) : 0
  return weight > 0 && weight < current ? weight : stepWeight(current, -1, dumbbells, false)
}

/** Next dumbbell up or down from the list. Going below the lightest means bodyweight, if allowed. */
export function stepWeight(current: number | null, dir: 1 | -1, available: number[], allowNone: boolean): number | null {
  const list = [...available].sort((a, b) => a - b)
  if (current === null) return dir === 1 ? list[0] ?? null : null
  const next = dir === 1 ? list.find((w) => w > current) : list.findLast((w) => w < current)
  return next ?? (dir === -1 && allowNone ? null : current)
}
