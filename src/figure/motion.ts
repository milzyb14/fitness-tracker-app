import { solve, type HandSpace, type Joints, type Pose } from './skeleton'
import type { V3 } from './vec'

export interface Box { from: V3; to: V3 }
/** A padded board running from a to b, for benches set at an angle. a and b are on its top surface. */
export interface Slab { a: V3; b: V3 }

/** Turn and tilt of the camera in degrees. Turn 0 is a pure side view; tilt 90 looks straight down. */
export interface View {
  name: string
  turn: number
  tilt: number
  center: V3
  height: number
  /** Width divided by height. Two views that add up to 1.5 sit side by side; a full 1.5 gets a small second picture instead. */
  aspect?: number
  /** Zooms the small picture in on the chest, for cues about the elbows */
  closeUp?: boolean
}

export interface Animation {
  view: View
  /** A second camera, for what the main view can't show */
  second: View
  /** Marks the angle between the upper arm and the body as the rep reaches the turnaround */
  elbowAngle?: number
  handSpace?: HandSpace
  /** 'neck' holds the shoulders still and lets the hips move */
  anchor?: 'pelvis' | 'neck'
  /** 'shared' is one dumbbell hanging from both hands along the grip direction */
  dumbbells: 'pair' | 'near' | 'goblet' | 'shared' | 'none'
  bench?: { pads: (Box | Slab)[]; legs: Box[] }
  /** Radius of a stability ball, whose centre is in the key poses */
  ball?: number
  medicineBall?: boolean
  band?: boolean
  mat?: Box
  wall?: Box
  /** Marks the slope of an inclined bench */
  benchAngle?: { at: V3; degrees: number }
  /** Draws the straight line the body should make from shoulder to ankle */
  bodyLine?: boolean
  /** Key moments. `at` runs from 0 (start of the rep) to 1 (the turnaround). */
  keys: (Pose & { at: number })[]
  /** Only the near leg works, so only it is highlighted */
  oneLeg?: boolean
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
  // Optional parts are either in every key or in none.
  const maybe = <K extends keyof Pose>(k: K) => (a.keys[0][k] === undefined ? undefined : pick(k))
  const pick = <K extends keyof Pose>(k: K) => blend(xs, a.keys.map((key) => key[k] as Nested), p) as Pose[K]
  return {
    pelvis: pick('pelvis'), lean: pick('lean'), head: pick('head'), hands: pick('hands'), elbows: pick('elbows'),
    ankles: pick('ankles'), knees: pick('knees'), toes: pick('toes'), grips: pick('grips'),
    low: maybe('low'), twist: maybe('twist'), shrug: maybe('shrug'), breath: maybe('breath'), ball: maybe('ball'),
  }
}

export const jointsAt = (a: Animation, seconds: number): Joints => solve(poseAt(a, phaseAt(a, seconds).p), a.handSpace, a.anchor)
