import { across, add, dist, mul, sub, unit, type V3 } from './vec'

/** Bone lengths for a 6'0" person. Nothing else ever sets a limb's length. */
export const BONES = { torso: 50, lowerSpine: 22, upperArm: 30, forearm: 28, thigh: 43, shin: 43, shoulder: 17, hip: 9, foot: 17 }

/** Near (toward the viewer) then far. */
export type Pair<T> = [near: T, far: T]

/** One key moment of a rep. Joints that aren't listed (elbows, knees) are solved. */
export interface Pose {
  /** Hip centre, or the base of the neck when the animation is anchored there */
  pelvis: V3
  /** Torso angle in degrees: 0 upright, 90 face down, -90 on the back */
  lean: number
  /** Angle of the lower spine when it differs, as in a crunch */
  low?: number
  /** Shoulders turned about the spine, in degrees; positive turns toward the far side */
  twist?: number
  /** Shoulders lifted toward the ears, in cm */
  shrug?: number
  /** Rib cage size, 1 = normal; used for breathing */
  breath?: number
  /** Centre of a stability ball that rolls */
  ball?: V3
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
  pelvis: V3; waist: V3; neck: V3; head: V3
  /** Unit vectors: up the spine, out of the chest, up the head, out of the face */
  up: V3; front: V3; headUp: V3; face: V3
  /** The same for the lower spine, and the shoulder line pointing to the near side */
  lowUp: V3; lowFront: V3; side: V3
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

/** What hand positions are measured from. Knee space keeps weights resting on the thighs. */
export type HandSpace = 'world' | 'torso' | 'knee'

export function solve(pose: Pose, handSpace: HandSpace = 'world', anchor: 'pelvis' | 'neck' = 'pelvis'): Joints {
  const up = spine(pose.lean)
  const [lowUp, lowFront] = [spine(pose.low ?? pose.lean), facing(pose.low ?? pose.lean)]
  const turn = (pose.twist ?? 0) * rad
  const flatFront = facing(pose.lean)
  // Turning the chest swings its front sideways and one shoulder forward.
  const front = add(mul(flatFront, Math.cos(turn)), [0, 0, -Math.sin(turn)])
  const side = add([0, 0, Math.cos(turn)], mul(flatFront, Math.sin(turn)))
  const spineLow = mul(lowUp, BONES.lowerSpine)
  const spineHigh = mul(up, BONES.torso - BONES.lowerSpine)
  const pelvis = anchor === 'pelvis' ? pose.pelvis : sub(sub(pose.pelvis, spineHigh), spineLow)
  const waist = add(pelvis, spineLow)
  const neck = add(waist, spineHigh)
  const headUp = spine(pose.head)
  const limb = (k: 0 | 1) => {
    const shoulder = add(add(neck, mul(up, -4 + (pose.shrug ?? 0))), mul(side, k === 0 ? BONES.shoulder : -BONES.shoulder))
    const hip = add(pelvis, [0, 0, k === 0 ? BONES.hip : -BONES.hip])
    const h = pose.hands[k]
    // In torso space a hand is [out from chest, up the spine, sideways] from the neck.
    const leg = solveMiddle(hip, pose.ankles[k], BONES.thigh, BONES.shin, pose.knees[k])
    const target = handSpace === 'world' ? h
      : handSpace === 'knee' ? add(leg.middle, h)
      : add(add(add(neck, mul(front, h[0])), mul(up, h[1])), mul(side, h[2]))
    const arm = solveMiddle(shoulder, target, BONES.upperArm, BONES.forearm, pose.elbows[k])
    return { shoulder, hip, arm, leg, toe: add(leg.end, mul(unit(pose.toes[k]), BONES.foot)) }
  }
  const [n, f] = [limb(0), limb(1)]
  return {
    pelvis, waist, neck, lowUp, lowFront, side, up, front, headUp, face: facing(pose.head),
    head: add(neck, mul(headUp, 17)),
    shoulders: [n.shoulder, f.shoulder], elbows: [n.arm.middle, f.arm.middle], hands: [n.arm.end, f.arm.end],
    hips: [n.hip, f.hip], knees: [n.leg.middle, f.leg.middle], ankles: [n.leg.end, f.leg.end], toes: [n.toe, f.toe],
    grips: [unit(pose.grips[0]), unit(pose.grips[1])],
  }
}
