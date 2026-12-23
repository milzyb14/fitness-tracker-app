import { across, add, dist, mul, sub, unit, type V3 } from './vec'

/** Bone lengths for a 6'0" person. Nothing else ever sets a limb's length. */
export const BONES = { torso: 50, upperArm: 30, forearm: 28, thigh: 43, shin: 43, shoulder: 17, hip: 9, foot: 17 }

/** Near (toward the viewer) then far. */
export type Pair<T> = [near: T, far: T]

/** One key moment of a rep. Joints that aren't listed (elbows, knees) are solved. */
export interface Pose {
  pelvis: V3
  /** Torso angle in degrees: 0 upright, 90 face down, -90 on the back */
  lean: number
  /** Head angle in degrees, on the same scale */
  head: number
  hands: Pair<V3>
  /** Which way each elbow and knee points */
  elbows: Pair<V3>
  ankles: Pair<V3>
  knees: Pair<V3>
  toes: Pair<V3>
  /** Direction of each dumbbell's handle */
  grips: Pair<V3>
}

export interface Joints {
  pelvis: V3; neck: V3; head: V3
  /** Unit vectors: up the spine, out of the chest, up the head, out of the face */
  up: V3; front: V3; headUp: V3; face: V3
  shoulders: Pair<V3>; elbows: Pair<V3>; hands: Pair<V3>
  hips: Pair<V3>; knees: Pair<V3>; ankles: Pair<V3>; toes: Pair<V3>
  grips: Pair<V3>
}

/** Mirrors a near-side value to the far side. */
export const both = (v: V3): Pair<V3> => [v, [v[0], v[1], -v[2]]]

/**
 * Two-bone inverse kinematics: given both ends of a limb, finds the middle joint from the
 * law of cosines. `pole` picks which way it bends, so it can never fold backwards.
 */
export function solveMiddle(root: V3, end: V3, a: number, b: number, pole: V3): { middle: V3; end: V3 } {
  const dir = unit(sub(end, root))
  const d = Math.min(Math.max(dist(root, end), Math.abs(a - b) + 0.01), a + b - 0.01)
  const along = (a * a + d * d - b * b) / (2 * d)
  const out = Math.sqrt(Math.max(0, a * a - along * along))
  return { middle: add(add(root, mul(dir, along)), mul(across(pole, dir), out)), end: add(root, mul(dir, d)) }
}

const rad = Math.PI / 180
const spine = (deg: number): V3 => [Math.sin(deg * rad), Math.cos(deg * rad), 0]
const facing = (deg: number): V3 => [Math.cos(deg * rad), -Math.sin(deg * rad), 0]

export function solve(pose: Pose, handSpace: 'world' | 'torso' = 'world'): Joints {
  const up = spine(pose.lean)
  const front = facing(pose.lean)
  const neck = add(pose.pelvis, mul(up, BONES.torso))
  const headUp = spine(pose.head)
  const side = (k: number, z: number): V3 => [0, 0, k === 0 ? z : -z]
  const limb = (k: 0 | 1) => {
    const shoulder = add(add(neck, mul(up, -4)), side(k, BONES.shoulder))
    const hip = add(pose.pelvis, side(k, BONES.hip))
    const h = pose.hands[k]
    // In torso space a hand is [out from chest, up the spine, sideways] from the neck.
    const target = handSpace === 'world' ? h : add(add(add(neck, mul(front, h[0])), mul(up, h[1])), [0, 0, h[2]])
    const arm = solveMiddle(shoulder, target, BONES.upperArm, BONES.forearm, pose.elbows[k])
    const leg = solveMiddle(hip, pose.ankles[k], BONES.thigh, BONES.shin, pose.knees[k])
    return { shoulder, hip, arm, leg, toe: add(leg.end, mul(unit(pose.toes[k]), BONES.foot)) }
  }
  const [n, f] = [limb(0), limb(1)]
  return {
    pelvis: pose.pelvis, neck, up, front, headUp, face: facing(pose.head),
    head: add(neck, mul(headUp, 17)),
    shoulders: [n.shoulder, f.shoulder], elbows: [n.arm.middle, f.arm.middle], hands: [n.arm.end, f.arm.end],
    hips: [n.hip, f.hip], knees: [n.leg.middle, f.leg.middle], ankles: [n.leg.end, f.leg.end], toes: [n.toe, f.toe],
    grips: [unit(pose.grips[0]), unit(pose.grips[1])],
  }
}
