import type { SetRow } from '../db/db'
import type { Target } from '../program/types'

export interface Suggestion { weight: number | null; reps: number; reason: string }

/** Phase 1 only repeats the last weight. The full progression rules replace this in Phase 2. */
export function suggest(target: Target, last: SetRow[]): Suggestion {
  const reps = Math.floor((target.low + target.high) / 2)
  const work = last.filter((s) => s.kind === 'work')
  if (work.length === 0) return { weight: target.startWeight, reps, reason: 'First time: your program’s starting point' }
  const loads = work.map((s) => s.weight).filter((w) => w !== null)
  if (loads.length === 0) return { weight: null, reps, reason: 'Same as last time' }
  const weight = Math.max(...loads)
  return { weight, reps, reason: `Same weight as last time (${weight} lb)` }
}

/** Next dumbbell up or down from the list. Going below the lightest means bodyweight, if allowed. */
export function stepWeight(current: number | null, dir: 1 | -1, available: number[], allowNone: boolean): number | null {
  const list = [...available].sort((a, b) => a - b)
  if (current === null) return dir === 1 ? list[0] ?? null : null
  const next = dir === 1 ? list.find((w) => w > current) : list.findLast((w) => w < current)
  return next ?? (dir === -1 && allowNone ? null : current)
}
