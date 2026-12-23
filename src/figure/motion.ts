import { solve, type Joints, type Pose } from './skeleton'
import type { V3 } from './vec'

export interface Box { from: V3; to: V3 }

/** Turn and tilt of the camera in degrees. Turn 0 is a pure side view; tilt 90 looks straight down. */
export interface View { turn: number; tilt: number; center: V3; height: number }

export interface Animation {
  view: View
  /** Optional second camera, for a cue the main view can't show */
  above?: View
  /** Marks the angle between the upper arm and the body as the rep reaches the turnaround */
  elbowAngle?: number
  handSpace?: 'world' | 'torso'
  dumbbells: 'pair' | 'near' | 'goblet'
  bench?: { pad: Box; legs: Box[] }
  /** Key moments. `at` runs from 0 (start of the rep) to 1 (the turnaround). */
  keys: (Pose & { at: number })[]
  /** Seconds going from 0 to 1, and back again */
  out: number
  back: number
  labels: { text: string; phase: 'out' | 'back' }[]
}

const PAUSE = 0.4
export const cycleSeconds = (a: Animation) => a.out + a.back + PAUSE * 2

/** Minimum-jerk easing: how a controlled human movement speeds up and slows down. */
const ease = (t: number) => t * t * t * (10 - 15 * t + 6 * t * t)

/** Where in the rep we are at time `s`: start pause, out, turnaround pause, back. */
export function phaseAt(a: Animation, s: number): { p: number; phase: 'out' | 'back' | 'start' | 'turn' } {
  let t = ((s % cycleSeconds(a)) + cycleSeconds(a)) % cycleSeconds(a)
  if (t < PAUSE) return { p: 0, phase: 'start' }
  t -= PAUSE
  if (t < a.out) return { p: ease(t / a.out), phase: 'out' }
  t -= a.out
  if (t < PAUSE) return { p: 1, phase: 'turn' }
  t -= PAUSE
  return { p: ease(1 - Math.min(1, t / a.back)), phase: 'back' }
}

/** Smooth curve through the key values that never overshoots them (monotone cubic). */
function curve(xs: number[], ys: number[], x: number): number {
  const n = xs.length
  const slope = xs.slice(1).map((x1, i) => (ys[i + 1] - ys[i]) / (x1 - xs[i]))
  const m = xs.map((_, i) => {
    if (i === 0) return slope[0]
    if (i === n - 1) return slope[n - 2]
    const [a, b] = [slope[i - 1], slope[i]]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  let i = xs.findIndex((v, k) => k > 0 && x <= v) - 1
  if (i < 0) i = n - 2
  const h = xs[i + 1] - xs[i]
  const t = (x - xs[i]) / h
  return ys[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h * t * (1 - t) ** 2
    + ys[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1)
}

type Nested = number | Nested[]
function blend(xs: number[], values: Nested[], x: number): Nested {
  if (typeof values[0] === 'number') return curve(xs, values as number[], x)
  return (values[0] as Nested[]).map((_, i) => blend(xs, values.map((v) => (v as Nested[])[i]), x))
}

export function poseAt(a: Animation, p: number): Pose {
  const xs = a.keys.map((k) => k.at)
  const pick = <K extends keyof Pose>(k: K) => blend(xs, a.keys.map((key) => key[k] as Nested), p) as Pose[K]
  return {
    pelvis: pick('pelvis'), lean: pick('lean'), head: pick('head'), hands: pick('hands'), elbows: pick('elbows'),
    ankles: pick('ankles'), knees: pick('knees'), toes: pick('toes'), grips: pick('grips'),
  }
}

export const jointsAt = (a: Animation, seconds: number): Joints => solve(poseAt(a, phaseAt(a, seconds).p), a.handSpace)
