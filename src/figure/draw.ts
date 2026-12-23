import { jointsAt, phaseAt, poseAt, type Animation, type Box, type Slab, type View } from './motion'
import type { Joints } from './skeleton'
import { across, add, cross, dot, mix, mul, sub, unit, type V3 } from './vec'

export interface Shape { d: string; fill: string; depth: number; /** Drawn without an outline */ plain?: boolean; /** Floor and furniture, drawn before any guide mark */ scenery?: boolean }
type Ball = [center: V3, radius: number]
type P2 = [number, number]

const COLOR = {
  skin: ['#d5dadd', '#9da5ab'], top: '#a9b6be', cloth: ['#4b5862', '#38424a'], shoe: ['#f3f1ea', '#b7bbbd'], hair: '#5b6670',
  floor: '#293036', mat: '#33505a', wall: '#30383e', ball: '#4f7f8f', seam: '#3f6b7a', medicine: '#7a5f9a', band: '#5fc9a8', pad: '#46525c', frame: '#6f7b84', iron: '#8b969e', ironDark: '#59646c', main: '#ff7a4d', assist: '#e8b09a',
}

/** Turns 3D points into flat ones with an orthographic camera, so size doesn't change with depth. */
function camera(view: View) {
  const [t, e] = [view.turn * Math.PI / 180, view.tilt * Math.PI / 180]
  const right: V3 = [Math.cos(t), 0, -Math.sin(t)]
  const toward: V3 = [Math.sin(t) * Math.cos(e), Math.sin(e), Math.cos(t) * Math.cos(e)]
  const up = cross(toward, right)
  return {
    flat: (p: V3): P2 => { const q = sub(p, view.center); return [dot(q, right), -dot(q, up)] },
    depth: (p: V3) => dot(p, toward),
  }
}

/** Outline around a set of points: the smallest convex shape containing them all. */
function hull(points: P2[]): string {
  const pts = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: P2[]) => {
    const out: P2[] = []
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out.at(-2)!, out.at(-1)!]
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return `M${[...half(pts), ...half(pts.toReversed())].map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`
}

const CIRCLE = Array.from({ length: 20 }, (_, i) => [Math.cos(i * Math.PI / 10), Math.sin(i * Math.PI / 10)])

/** Every shape in one frame, sorted back to front. `muscles` is listed main mover first. */
export function drawFrame(a: Animation, seconds: number, muscles: string[], view: View = a.view): Shape[] {
  const j = jointsAt(a, seconds)
  const cam = camera(view)
  const shapes: Shape[] = []
  const put = (points: P2[], fill: string, depth: number) => shapes.push({ d: hull(points), fill, depth })
  const middle = (b: Ball[]) => b.reduce((s, [c]) => s + cam.depth(c), 0) / b.length
  const blob = (balls: Ball[], fill: string, depth = middle(balls)) => {
    put(balls.flatMap(([c, r]) => { const [x, y] = cam.flat(c); return CIRCLE.map(([u, v]): P2 => [x + u * r, y + v * r]) }), fill, depth)
    return depth
  }
  const rod = (from: V3, to: V3, r: number, fill: string, depth: number) => {
    const axis = unit(sub(to, from))
    const u = across(Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], axis)
    const v = cross(axis, u)
    put([from, to].flatMap((c) => CIRCLE.map(([p, q]) => cam.flat(add(c, add(mul(u, p * r), mul(v, q * r)))))), fill, depth)
  }
  const box = (b: Box, fill: string, depth: number) =>
    put([0, 1, 2, 3, 4, 5, 6, 7].map((i) => cam.flat([(i & 1 ? b.to : b.from)[0], (i & 2 ? b.to : b.from)[1], (i & 4 ? b.to : b.from)[2]])), fill, depth)
  const slab = ({ a: from, b: to }: Slab, fill: string, depth: number) => {
    const along = unit(sub(to, from))
    const down = across([0, -1, 0], along)
    put([from, to].flatMap((p) => [0, 7].flatMap((t) => [-14, 14].map((z) => cam.flat(add(add(p, mul(down, t)), [0, 0, z]))))), fill, depth)
  }
  const dumbbell = (c: V3, axis: V3, depth: number) => {
    const at = (k: number) => add(c, mul(axis, k))
    const ends = [[-14, -6], [6, 14]].sort((p, q) => cam.depth(at(p[0])) - cam.depth(at(q[0])))
    rod(at(ends[0][0]), at(ends[0][1]), 7, COLOR.iron, depth - 0.02)
    rod(at(-7), at(7), 1.8, COLOR.ironDark, depth - 0.01)
    rod(at(ends[1][0]), at(ends[1][1]), 7, COLOR.iron, depth)
    const face = cam.depth(at(ends[1][0])) > cam.depth(at(ends[1][1])) ? ends[1][0] : ends[1][1]
    if (Math.abs(cam.depth(axis)) > 0.2) rod(at(face), at(face * 1.001), 4.5, COLOR.ironDark, depth + 0.005)
  }
  /** True when a surface pointing this way is on the far side of the body, so its muscle can't be seen. */
  const hidden = (outward: V3) => cam.depth(outward) < -0.75
  /** Highlights a muscle just above the body part it belongs to. */
  const muscle = (name: string, balls: Ball[], depth: number) => {
    const rank = muscles.indexOf(name)
    if (rank === -1) return
    blob(balls, rank === 0 ? COLOR.main : COLOR.assist, depth + 0.004 - rank * 0.001)
    shapes.at(-1)!.plain = true
  }

  // Floor
  const [cx, , cz] = view.center
  put(CIRCLE.map(([u, v]) => cam.flat([cx + u * view.height * 0.6, 0, cz + v * 62])), COLOR.floor, -999)

  if (a.bench) {
    const padDepth = cam.depth(j.pelvis) - 60
    for (const leg of a.bench.legs) box(leg, COLOR.frame, padDepth - 1)
    a.bench.pads.forEach((p, i) => ('a' in p ? slab : box)(p as Slab & Box, COLOR.pad, padDepth + i * 0.1))
  }
  if (a.wall) box(a.wall, COLOR.wall, -900)
  if (a.mat) box(a.mat, COLOR.mat, -950)
  const pose = poseAt(a, phaseAt(a, seconds).p)
  if (a.ball && pose.ball) {
    const [r, depth] = [a.ball, cam.depth(j.pelvis) - 60]
    blob([[pose.ball, r]], COLOR.ball, depth)
    const mark = (at: V3, radius: number, fill: string, k: number) => { blob([[at, radius]], fill, depth + k * 0.01); shapes.at(-1)!.plain = true }
    ;[0.8, 0.75, 0.48, 0.43].forEach((size, k) => mark(pose.ball!, r * size, k % 2 ? COLOR.ball : COLOR.seam, k + 1))
    // The valve turns as the ball rolls, so the rolling is visible.
    const turn = 2.2 - pose.ball[0] / r
    mark(add(pose.ball, [Math.cos(turn) * r * 0.62, Math.sin(turn) * r * 0.62, 0]), 1.8, COLOR.floor, 5)
  }
  for (const s of shapes) s.scenery = true
  if (a.medicineBall) {
    const c = mix(j.hands[0], j.hands[1], 0.5)
    blob([[c, 11]], COLOR.medicine, Math.max(cam.depth(c), cam.depth(mix(j.pelvis, j.neck, 0.5))) + 2)
  }
  if (a.band) for (const k of [0, 1] as const) {
    const foot = add(mix(j.ankles[k], j.toes[k], 0.55), [5, 0, 0])
    rod(j.hands[k], foot, 1.1, COLOR.band, cam.depth(j.hands[k]) + 1.5)
    if (k === 0) rod(foot, add(mix(j.ankles[1], j.toes[1], 0.55), [5, 0, 0]), 1.3, COLOR.band, cam.depth(foot) + 6)
  }

  const torsoDepth = cam.depth(mix(j.pelvis, j.neck, 0.5))
  body(j, torsoDepth)
  for (const k of [0, 1] as const) { leg(j, k); arm(j, k) }

  if (a.dumbbells === 'goblet') {
    const top = mix(j.hands[0], j.hands[1], 0.5)
    dumbbell(add(top, mul(j.up, -11)), j.up, Math.max(cam.depth(top), torsoDepth) + 1)
  } else if (a.dumbbells === 'shared') {
    const c = add(mix(j.hands[0], j.hands[1], 0.5), mul(j.grips[0], 4))
    dumbbell(c, j.grips[0], cam.depth(c))
  } else if (a.dumbbells !== 'none') {
    for (const k of a.dumbbells === 'near' ? [0] as const : [0, 1] as const) dumbbell(j.hands[k], j.grips[k], cam.depth(j.hands[k]) + 2)
  }
  return shapes.sort((p, q) => p.depth - q.depth)

  function body(j: Joints, depth: number) {
    const breath = pose.breath ?? 1
    // Heights below 22 belong to the lower spine, which can bend and doesn't twist.
    const on = (up: number, front: number, z: number): V3 => up < 22
      ? add(add(add(j.pelvis, mul(j.lowUp, up)), mul(j.lowFront, front)), [0, 0, z])
      : add(add(add(j.waist, mul(j.up, up - 22)), mul(j.front, front * breath)), mul(j.side, z))
    const lift = pose.shrug ?? 0
    blob([[j.neck, 5], [mix(j.neck, j.head, 0.7), 5]], COLOR.skin[0], depth - 0.5)
    blob([[on(2, 0, 7), 9], [on(2, 0, -7), 9], [on(20, 0, 7), 8.5], [on(20, 0, -7), 8.5]], COLOR.cloth[0], depth - 0.02)
    blob([[on(16, 0, 6), 9], [on(16, 0, -6), 9], [on(24, 0, 7), 9.2 * breath], [on(24, 0, -7), 9.2 * breath], [on(36, 1, 10), 10 * breath], [on(36, 1, -10), 10 * breath], [on(46 + lift, 0, 12), 6], [on(46 + lift, 0, -12), 6]], COLOR.top, depth)
    const near = cam.depth([0, 0, 1]) >= 0 ? 1 : -1
    if (cam.depth(j.front) > -0.3) {
      for (const s of [near, -near]) muscle('Chest', [[on(38, 4.6, 9 * s), 6.3], [on(39, 5.5, 3 * s), 5.3], [on(41, 4, 13 * s), 4.4]], depth)
      muscle('Abs', [[on(30, 5.5, 2 * near), 5], [on(22, 5.5, 2 * near), 5]], depth)
      muscle('Abs', [[on(22, 5.5, 2 * near), 5], [on(10, 5.5, 2 * near), 4.5]], depth)
    }
    if (cam.depth([0, 0, near]) > 0.25 || cam.depth(j.front) > 0.3) muscle('Obliques', [[on(26, 1, 11 * near), 5], [on(14, 1, 10 * near), 4.5]], depth + 0.001)
    // Seen end-on, both sides of the back show.
    const sides = cam.depth([0, 0, near]) < 0.3 ? [near, -near] : [near]
    if (cam.depth(j.front) < 0.6) for (const s of sides) muscle('Back', [[on(40, -3, 9 * s), 6], [on(29, -2.5, 8 * s), 6], [on(23, -2.5, 7 * s), 4.5]], depth)
    for (const s of [1, -1]) muscle('Traps', [[on(52 + lift * 0.3, -2, 4 * s), 3.4], [on(48 + lift, -1, 11 * s), 3.6]], depth + 0.4)
    const headDepth = cam.depth(j.head)
    blob([[add(j.head, mul(j.headUp, 2)), 9.4], [add(add(j.head, mul(j.headUp, -6)), mul(j.face, 3.5)), 5.2]], COLOR.skin[0], headDepth)
    blob([[add(add(j.head, mul(j.headUp, 8.5)), mul(j.face, 1)), 3.6], [add(add(j.head, mul(j.headUp, 7.5)), mul(j.face, -3)), 4.6], [add(add(j.head, mul(j.headUp, 1)), mul(j.face, -7)), 3]], COLOR.hair, headDepth + 0.01)
  }

  function leg(j: Joints, k: 0 | 1) {
    const [hip, knee, ankle, toe] = [j.hips[k], j.knees[k], j.ankles[k], j.toes[k]]
    const bend = across(sub(knee, mix(hip, ankle, 0.5)), unit(sub(knee, hip)))
    const shinFront = across(sub(knee, mix(hip, ankle, 0.5)), unit(sub(ankle, knee)))
    const thigh = blob([[hip, 9], [mix(hip, knee, 0.5), 8.2], [knee, 6]], COLOR.skin[k])
    blob([[hip, 9.6], [mix(hip, knee, 0.55), 8.6]], COLOR.cloth[k], thigh + 0.002)
    if (!hidden(bend)) muscle('Quads', [[add(mix(hip, knee, 0.35), mul(bend, 2.6)), 5.6], [add(mix(hip, knee, 0.8), mul(bend, 1.8)), 4.4]], thigh)
    if (!hidden(mul(bend, -1))) muscle('Hamstrings', [[add(mix(hip, knee, 0.3), mul(bend, -3.5)), 4.6], [add(mix(hip, knee, 0.8), mul(bend, -2.5)), 3.4]], thigh)
    if (!hidden(mul(j.lowFront, -1))) muscle('Glutes', [[add(hip, mul(j.lowFront, -2.6)), 6.4], [add(add(hip, mul(j.lowFront, -2.4)), mul(j.lowUp, 3)), 5]], thigh)
    const shin = blob([[knee, 5.8], [add(mix(knee, ankle, 0.3), mul(shinFront, -1.5)), 6], [ankle, 3.8]], COLOR.skin[k], cam.depth(mix(knee, ankle, 0.5)))
    if (!hidden(mul(shinFront, -1)) && !(a.oneLeg && k === 1)) muscle('Calves', [[add(mix(knee, ankle, 0.22), mul(shinFront, -3)), 3.8], [add(mix(knee, ankle, 0.5), mul(shinFront, -2.2)), 3]], shin)
    // The sole faces away from the shin; built this way it also works for a foot pointed back in a kneel.
    const forward = unit(sub(toe, ankle))
    const sole = across(sub(unit(sub(ankle, knee)), mul(shinFront, 0.6)), forward)
    const heel = add(add(ankle, mul(forward, -3)), mul(sole, 4.6))
    blob([[ankle, 4.2], [heel, 4.2], [toe, 3.2]], COLOR.shoe[k], shin + 0.5)
  }

  function arm(j: Joints, k: 0 | 1) {
    const [shoulder, elbow, hand] = [j.shoulders[k], j.elbows[k], j.hands[k]]
    const bend = across(sub(elbow, mix(shoulder, hand, 0.5)), unit(sub(elbow, shoulder)))
    const upper = blob([[shoulder, 6.6], [mix(shoulder, elbow, 0.5), 5.4], [elbow, 4.3]], COLOR.skin[k],
      // Looking straight down, the arm stays in front of the torso even when the elbow drops below it.
      view.tilt > 60 ? Math.max(cam.depth(mix(shoulder, elbow, 0.5)), torsoDepth + 0.1) : undefined)
    if (k === 1 && a.dumbbells === 'near') return forearm()
    muscle('Triceps', [[add(mix(shoulder, elbow, 0.35), mul(bend, 1.8)), 3.8], [add(mix(shoulder, elbow, 0.75), mul(bend, 1.2)), 2.8]], upper)
    muscle('Biceps', [[add(mix(shoulder, elbow, 0.4), mul(bend, -1.8)), 3.6], [add(mix(shoulder, elbow, 0.75), mul(bend, -1.4)), 2.8]], upper)
    muscle('Front delts', [[add(shoulder, mul(j.front, 1.5)), 4.6], [mix(shoulder, elbow, 0.22), 3.8]], upper)
    muscle('Shoulders', [[shoulder, 5.6], [mix(shoulder, elbow, 0.3), 4]], upper)
    muscle('Rear delts', [[add(shoulder, mul(j.front, -2)), 4.8], [add(mix(shoulder, elbow, 0.25), mul(j.front, -1.5)), 3.6]], upper)
    forearm()

    function forearm() {
      const fore = blob([[elbow, 4.3], [mix(elbow, hand, 0.3), 4.6], [hand, 3]], COLOR.skin[k], cam.depth(mix(elbow, hand, 0.5)) + 0.5)
      blob([[hand, 4.4]], COLOR.skin[k], Math.max(fore, cam.depth(hand)) + 2.5)
    }
  }
}

/** Both views together are always 3:2, so the page never jumps between exercises. */
export const viewBox = ({ height: h, aspect = 1.5 }: View): string => `${(-h * aspect) / 2} ${-h / 2} ${h * aspect} ${h}`

/** Angle between the upper arm and the side of the body, measured flat across the chest. */
export function elbowAngle(j: Joints, k: 0 | 1): number {
  const arm = sub(j.elbows[k], j.shoulders[k])
  return Math.atan2(Math.abs(arm[2]), -dot(arm, j.up)) * 180 / Math.PI
}

export interface AngleMark { lines: string; wedge: string; text: string; at: P2; opacity: number; /** Drawn behind the body, on the furniture */ behind?: boolean }

/**
 * Guide marks drawn over the figure: bench slope, body line, or the wedge between body and upper arm.
 * The wedge fades in near the turnaround, where its cue applies.
 */
export function drawAngles(a: Animation, seconds: number, view: View): AngleMark[] {
  const { p } = phaseAt(a, seconds)
  const cam = camera(view)
  const text = (q: P2) => q.map((n) => n.toFixed(1)).join(' ')
  const j = jointsAt(a, seconds)
  if (view === a.view && a.benchAngle) {
    const { at, degrees } = a.benchAngle
    const reach = degrees > 45 ? 54 : 36 // steep benches need the label clear of the hanging arm
    const spot = (r: number, t: number) => cam.flat(add(at, [-r * Math.cos(t), r * Math.sin(t), 0]))
    const slope = degrees * Math.PI / 180
    const arc = Array.from({ length: 13 }, (_, i) => text(spot(reach * 0.55, (slope * i) / 12))).join('L')
    const hub = text(spot(0, 0))
    return [{ lines: `M${text(spot(reach, 0))}L${hub}L${text(spot(reach, slope))}`, wedge: `M${hub}L${arc}Z`, text: `${degrees}°`, at: spot(reach * 0.86, slope / 2), opacity: 1, behind: true }]
  }
  if (view === a.view && a.bodyLine) {
    const above = (q: V3) => text(cam.flat(add(q, mul(j.front, -13))))
    return [{ lines: `M${above(j.shoulders[0])}L${above(add(j.ankles[0], [0, 0, 9]))}`, wedge: '', text: '', at: [0, 0], opacity: 0.8 }]
  }
  const opacity = Math.min(1, Math.max(0, (p - 0.6) / 0.25))
  // Only from above: any other camera squashes the angle, and the picture would contradict its label.
  if (!a.elbowAngle || opacity === 0 || view.tilt < 90) return []
  return ([0, 1] as const).map((k) => {
    const angle = elbowAngle(j, k) * Math.PI / 180
    const spot = (r: number, t: number) => cam.flat(add(j.shoulders[k],
      add(mul(j.up, -r * Math.cos(t)), [0, 0, (k === 0 ? 1 : -1) * r * Math.sin(t)])))
    const arc = Array.from({ length: 13 }, (_, i) => text(spot(24, (angle * i) / 12))).join('L')
    const hub = text(spot(0, 0))
    return {
      lines: `M${text(spot(40, 0))}L${hub}L${text(spot(40, angle))}`, wedge: `M${hub}L${arc}Z`,
      text: `${a.elbowAngle}°`, at: spot(33, angle / 2), opacity,
    }
  })
}
