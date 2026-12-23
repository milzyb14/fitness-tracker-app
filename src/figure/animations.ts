import type { Animation, Box, Slab } from './motion'
import { BONES, both, type Pose } from './skeleton'
import { add, mix, sub, unit, type V3 } from './vec'

type Key = Pose & { at: number }
const rad = Math.PI / 180
const FORWARD: V3 = [1, 0, 0]
const ACROSS: V3 = [0, 0, 1]
const keys = (n: number, make: (p: number) => Pose): Key[] =>
  Array.from({ length: n }, (_, i) => ({ at: i / (n - 1), ...make(i / (n - 1)) }))
const say = (out: string, back: string): Animation['labels'] => [{ text: out, phase: 'out' }, { text: back, phase: 'back' }]
const post = (x: number, top = 38): Box => ({ from: [x - 3, 0, -11], to: [x + 3, top, 11] })

// ---- Shared stances

/** Standing tall with straight legs. */
const stand = {
  ankles: both([0, 8, 11]), knees: both([1, 0, 0.1]), toes: both([0.95, -0.28, 0.15]),
} satisfies Partial<Pose>

/** On the back on a flat bench, head to the left, feet flat. */
const lying = {
  pelvis: [20, 55, 0], lean: -89, head: -86,
  ankles: both([60, 8, 21]), knees: both([0.6, 1, 0.15]), toes: both([0.94, -0.28, 0.2]),
} satisfies Partial<Pose>
const flatBench = { pads: [{ from: [-58, 38, -14], to: [30, 45, 14] }], legs: [post(-45), post(19)] } satisfies Animation['bench']

/** Leaning back on a bench raised `degrees` from flat, with the slope marked on the drawing. */
function reclined(degrees: number) {
  const up: V3 = [-Math.cos(degrees * rad), Math.sin(degrees * rad), 0]
  const back: V3 = [-Math.sin(degrees * rad), -Math.cos(degrees * rad), 0]
  const pelvis: V3 = [16, 55, 0]
  const at = (along: number, out: number): V3 => add(add(pelvis, up.map((v) => v * along) as V3), back.map((v) => v * out) as V3)
  const pad: Slab = { a: at(-4, 10), b: at(76, 10) }
  const mid = at(45, 17)
  return {
    pose: {
      pelvis, lean: degrees - 90, head: degrees - 87,
      ankles: both([60, 8, 20]), knees: both([0.6, 1, 0.15]), toes: both([0.94, -0.28, 0.2]),
    } satisfies Partial<Pose>,
    /** Shoulder position, to place hands from */
    shoulder: at(46, 0),
    bench: { pads: [{ from: [8, 38, -14], to: [44, 45, 14] }, pad], legs: [post(34), { from: [mid[0] - 3, 0, -11], to: [mid[0] + 3, mid[1], 11] }] } satisfies Animation['bench'],
    benchAngle: { at: at(-4, 17), degrees },
  }
}

/** A curl: the elbow stays put and the forearm swings around it. */
const curl = (shoulder: V3, from: number, to: number) => {
  const elbow = add(shoulder, [-1, -29.9, 2])
  return (p: number) => {
    const t = (from + (to - from) * p) * rad
    const hand = add(elbow, [Math.sin(t) * BONES.forearm, -Math.cos(t) * BONES.forearm, 0])
    return { hands: both(hand), elbows: both(unit(sub(elbow, mix(shoulder, hand, 0.5)))) }
  }
}

/** Straight body from ankle to shoulder, tilted `slope` degrees above the floor (plank and push-up). */
const plankBody = (slope: number) => {
  const dir: V3 = [Math.cos(slope * rad), Math.sin(slope * rad), 0]
  const ankle: V3 = [-78, 21, 8]
  return {
    pelvis: [ankle[0] + dir[0] * 85.6, ankle[1] + dir[1] * 85.6, 0] as V3, lean: 90 - slope, head: 88 - slope,
    ankles: both(ankle), knees: both([0, -1, 0]), toes: both([0.2, -0.98, 0]), grips: both(FORWARD),
  } satisfies Partial<Pose>
}

/** Rising onto the toes: the toes stay on the floor and the ankle travels around them. */
const onToes = (heel: number, toeX: number): { ankle: V3; toe: V3 } => {
  const y = 8 + heel
  const rise = y - 3.2
  const run = Math.sqrt(BONES.foot ** 2 - rise ** 2)
  return { ankle: [toeX - run, y, 0], toe: [run, -rise, 0] }
}
const MAT: Box = { from: [-88, 0, -34], to: [92, 1.5, 34] }

// ---- Poses that need more than a line or two

const squat = {
  hands: both([20, -5, 5]), elbows: both([0.1, -1, 0.35]),
  ankles: both([0, 8, 19]), knees: both([1, 0, 0.5]), toes: both([0.88, -0.28, 0.42]), grips: both([0, 1, 0]),
} satisfies Partial<Pose>

const row = {
  pelvis: [-25, 92, 0], lean: 80, head: 74,
  elbows: [[-1, 0.6, 0.1], [-0.3, -0.2, -1]],
  ankles: [[-30, 8, 21], [-54, 51, -13]], knees: [[1, 0, 0.1], [1, -0.6, 0]],
  toes: [[0.95, -0.27, 0.1], [-1, -0.12, 0]], grips: both(FORWARD),
} satisfies Partial<Pose>
const SUPPORT: V3 = [36, 49.5, -14]

const incline = reclined(30)
const steep = reclined(60)
const upright = reclined(80)

const calf = (p: number): Pose => {
  const { ankle, toe } = onToes(10 * p, 16.4)
  const pelvis: V3 = [3 + 6 * p, 92.8 + 10 * p, 0]
  return {
    pelvis, lean: 3, head: 0, hands: both([37, 128, 15]), elbows: both([0, -1, 0.5]),
    ankles: [[ankle[0], ankle[1], 5], [pelvis[0] - 27, pelvis[1] - 57, -9]], knees: both(FORWARD),
    toes: [toe, [-0.5, -0.85, 0]], grips: both(FORWARD),
  }
}

const prone = {
  pelvis: [-20, 70, 0], lean: 55, head: 62, elbows: both([-1, 0.6, 0.35]),
  ankles: both([-84, 19, 12]), knees: both([1, -1, 0]), toes: both([0.35, -0.94, 0]), grips: both(FORWARD),
} satisfies Partial<Pose>

const pullover = {
  pelvis: [22, 48, 0], lean: -80, head: -84, elbows: both([0.2, 0.3, 1]),
  ankles: both([60, 8, 18]), knees: both([0.6, 1, 0.15]), toes: both([0.94, -0.28, 0.2]),
} satisfies Partial<Pose>

const bandRow = {
  pelvis: [-20, 10, 0], lean: 0, head: 0, elbows: both([-1, -0.3, 0.3]),
  ankles: both([64, 9, 8]), knees: both([0, 1, 0]), toes: both([0.15, 1, 0]), grips: both([0, 1, 0]),
} satisfies Partial<Pose>

const ballCrunch = {
  pelvis: [17, 66, 0], low: -80, elbows: both([0.2, 0.3, 1]), hands: both([2, 17, 13]),
  ankles: both([62, 8, 24]), knees: both([1, 1, 0.1]), toes: both([0.94, -0.28, 0.2]), grips: both(FORWARD), ball: [0, 30, 0],
} satisfies Partial<Pose>

const thruster = { ankles: both([0, 8, 19]), knees: both([1, 0, 0.5]), toes: both([0.88, -0.28, 0.42]), elbows: both([0.4, -1, 0.5]), grips: both(ACROSS) } satisfies Partial<Pose>

/** Legs finish by 0.55, slowing into the lockout so the knees don't snap straight; then the arms press. */
const squatToPress = (p: number): Pose => {
  const q = (1 - Math.min(1, p / 0.55) ** 2) ** 4 // 1 at the bottom of the squat, 0 standing
  const v = Math.max(0, (p - 0.55) / 0.45)
  const press = v * v * (2 - v)
  return {
    pelvis: [-33 * q + 14 * q * q, 93 - 42 * q - 8 * q * q, 0], lean: 1 + 35 * q - 14 * q * q, head: 8 * q - 4 * q * q,
    hands: both([13 - 11 * press, 51 * press, 26 - 2 * press]), ...thruster,
  }
}

const bentRow = {
  pelvis: [-14, 88, 0], lean: 65, head: 58, elbows: both([-1, 0.6, 0.3]), ...stand, grips: both(FORWARD),
} satisfies Partial<Pose>

const lunge = {
  hands: both([2, -60, 24]), elbows: both([-1, 0, 0.2]), grips: both(FORWARD),
  knees: [[1, 0.2, 0], [0.5, -0.85, 0]],
} satisfies Partial<Pose>

const twist = {
  pelvis: [-12, 10, 0], lean: -30, head: -14, hands: both([32, -14, 9]), elbows: both([0, -1, 0.5]),
  ankles: both([45, 8, 9]), knees: both([0, 1, 0]), toes: both([0.95, -0.28, 0]), grips: both(FORWARD),
} satisfies Partial<Pose>

const rearDelt = {
  pelvis: [0, 55, 0], lean: 68, head: 56, elbows: both([0, 1, 0.6]),
  ankles: both([36, 8, 9]), knees: both([0.4, 1, 0]), toes: both([0.96, -0.28, 0]), grips: both(FORWARD),
} satisfies Partial<Pose>

const seatedCalf = (p: number): Pose => {
  const { ankle, toe } = onToes(9 * p, 58)
  return {
    pelvis: [0, 55, 0], lean: 0, head: 0, hands: both([-9, 21, 0]), elbows: both([-0.3, -1, 0.4]),
    ankles: both([ankle[0], ankle[1], 11]), knees: both([0, 1, 0]), toes: both(toe), grips: both([0, 1, 0]),
  }
}

const splitSquat = {
  ankles: [[0, 8, 9], [-76, 51, -9]], knees: [[1, 0.2, 0], [0.5, -0.9, 0]], toes: [[0.96, -0.28, 0], [-1, -0.12, 0]],
  hands: both([6, -45, 22]), elbows: both([-1, 0, 0.8]), grips: both(FORWARD),
} satisfies Partial<Pose>

const deadlift = { ...stand, elbows: both([-1, 0, 0.2]), grips: both(ACROSS) } satisfies Partial<Pose>

const legCurl = {
  hands: both([-14, 5, 32]), elbows: both([0, 0.3, 1]), knees: both([0, 1, 0]), grips: both(FORWARD), head: -92,
} satisfies Partial<Pose>

const reverseCrunch = {
  pelvis: [-45, 11, 0], lean: -90, head: -92, hands: both([14, 5, 25]), elbows: both([0, 0.3, 1]),
  knees: both([-1, 1, 0]), toes: both([0.7, 0.7, 0]), grips: both(FORWARD),
} satisfies Partial<Pose>

export const ANIMATIONS: Readonly<Record<string, Animation>> = {
  // ---- Monday
  'flat-press': {
    view: { name: 'Side', turn: -26, tilt: 14, center: [22, 62, 0], height: 150 },
    second: { name: 'Above', turn: 0, tilt: 90, center: [8, 60, 0], height: 116, closeUp: true },
    elbowAngle: 45,
    dumbbells: 'pair', out: 2.4, back: 1.1, bench: flatBench,
    keys: [
      { at: 0, hands: both([-25, 113.4, 16]), grips: both([0.1, 0, 1]), elbows: both([0.7, -0.35, 0.7]), ...lying },
      { at: 0.5, hands: both([-17, 97, 29]), grips: both([0.25, 0, 1]), elbows: both([0.7, -0.35, 0.7]), ...lying },
      { at: 1, hands: both([-5.5, 76, 37.5]), grips: both([0.35, 0, 1]), elbows: both([0.7, -0.35, 0.7]), ...lying },
    ],
    labels: say('Elbows about 45° from your body', 'Press up, shoulder blades back'),
  },
  'incline-press': {
    view: { name: 'Side', turn: -20, tilt: 8, center: [8, 72, 0], height: 172 },
    second: { name: 'Above', turn: 0, tilt: 90, center: [8, 60, 0], height: 130, closeUp: true },
    dumbbells: 'pair', out: 2.4, back: 1.1, bench: incline.bench, benchAngle: incline.benchAngle,
    keys: [
      { at: 0, hands: both(add(incline.shoulder, [2, 57, 16])), grips: both([0.1, 0, 1]), elbows: both([0.6, -0.5, 0.7]), ...incline.pose },
      { at: 0.5, hands: both(add(incline.shoulder, [7, 39, 29])), grips: both([0.25, 0, 1]), elbows: both([0.6, -0.5, 0.7]), ...incline.pose },
      { at: 1, hands: both(add(incline.shoulder, [14, 14, 37])), grips: both([0.35, 0, 1]), elbows: both([0.6, -0.5, 0.7]), ...incline.pose },
    ],
    labels: say('Lower to your upper chest', 'Press up'),
  },
  'incline-flye': {
    view: { name: 'Side', turn: 48, tilt: 14, center: [2, 71, 0], height: 206, aspect: 0.8 },
    second: { name: 'Above', turn: 0, tilt: 90, center: [8, 60, 0], height: 212, aspect: 0.7 },
    dumbbells: 'pair', out: 2.4, back: 1.1, bench: incline.bench,
    keys: [
      { at: 0, hands: both(add(incline.shoulder, [3, 55.4, 13])), ...incline.pose },
      { at: 0.5, hands: both(add(incline.shoulder, [4, 41, 54.5])), ...incline.pose },
      { at: 1, hands: both(add(incline.shoulder, [6, 9, 71.5])), ...incline.pose },
    ].map((k) => ({ ...k, grips: both([1, -0.3, 0]), elbows: both([0.2, -1, 0.6]) })),
    labels: say('Open wide, slight elbow bend', 'Close like a hug'),
  },
  'close-grip-press': {
    view: { name: 'Side', turn: -26, tilt: 14, center: [22, 62, 0], height: 150 },
    second: { name: 'Above', turn: 0, tilt: 90, center: [8, 60, 0], height: 116, closeUp: true },
    dumbbells: 'pair', out: 2.4, back: 1.1, bench: flatBench,
    keys: [
      { at: 0, hands: both([-24, 111, 7.5]), ...lying }, { at: 0.5, hands: both([-18, 95, 7.5]), ...lying }, { at: 1, hands: both([-9, 76, 7.5]), ...lying },
    ].map((k) => ({ ...k, grips: both(FORWARD), elbows: both([1, -0.6, 0.3]) })),
    labels: say('Elbows close to your body', 'Press, dumbbells together'),
  },
  'overhead-extension': {
    view: { name: 'Side', turn: -38, tilt: 5, center: [-2, 102, 0], height: 230, aspect: 0.75 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 102, 0], height: 230, aspect: 0.75 },
    dumbbells: 'shared', out: 2.4, back: 1.1,
    keys: [
      { at: 0, hands: both([-1, 193, 6]), grips: both([-0.1, -1, 0]) },
      { at: 0.5, hands: both([-14, 180, 6]), grips: both([-0.25, -1, 0]) },
      { at: 1, hands: both([-19, 154, 6]), grips: both([-0.3, -1, 0]) },
    ].map((k) => ({ ...k, pelvis: [0, 93, 0], lean: 1, head: 3, elbows: both([0.6, 1, 0.15]), ...stand })),
    labels: say('Lower behind your head, elbows still', 'Straighten your arms'),
  },
  'single-leg-calf-raise': {
    view: { name: 'Side', turn: 14, tilt: 6, center: [2, 92, 0], height: 214, aspect: 0.75 },
    second: { name: 'Back', turn: -84, tilt: 6, center: [0, 92, 0], height: 214, aspect: 0.75 },
    dumbbells: 'none', oneLeg: true, out: 1.1, back: 2.4, wall: { from: [42, 0, -40], to: [48, 190, 40] },
    keys: keys(5, calf), labels: say('Rise as high as you can', 'Lower slowly'),
  },

  // ---- Tuesday
  'one-arm-row': {
    view: { name: 'Side', turn: 14, tilt: 10, center: [-2, 62, 0], height: 158, aspect: 0.9 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 62, 0], height: 158, aspect: 0.6 },
    dumbbells: 'near', out: 1.1, back: 2.4,
    bench: { pads: [{ from: [-52, 38, -29], to: [66, 45, -1] }], legs: [{ from: [-40, 0, -26], to: [-34, 38, -4] }, { from: [48, 0, -26], to: [54, 38, -4] }] },
    keys: [
      { at: 0, hands: [[22, 42.8, 20], SUPPORT], ...row }, { at: 0.5, hands: [[14, 60, 24], SUPPORT], ...row }, { at: 1, hands: [[-5, 80, 27], SUPPORT], ...row },
    ],
    labels: say('Pull your elbow toward your hip', 'Lower all the way'),
  },
  'chest-supported-row': {
    view: { name: 'Side', turn: 16, tilt: 10, center: [-22, 58, 0], height: 156, aspect: 0.95 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 58, 0], height: 156, aspect: 0.55 },
    dumbbells: 'pair', out: 1.1, back: 2.4,
    bench: { pads: [{ a: [32, 92.5, 0], b: [-22, 55, 0] }, { from: [-52, 38, -14], to: [-20, 45, 14] }], legs: [post(-36), { from: [8, 0, -11], to: [14, 72, 11] }] },
    keys: [
      { at: 0, hands: both([19, 40.5, 20]), ...prone }, { at: 0.5, hands: both([9, 56, 24]), ...prone }, { at: 1, hands: both([-7, 73, 27]), ...prone },
    ],
    labels: say('Squeeze your shoulder blades', 'Chest stays on the bench'),
  },
  pullover: {
    view: { name: 'Side', turn: -30, tilt: 14, center: [-16, 70, 0], height: 178 },
    second: { name: 'Above', turn: 0, tilt: 90, center: [-12, 60, 0], height: 140 },
    dumbbells: 'shared', out: 2.4, back: 1.1,
    bench: { pads: [{ from: [-100, 38, -14], to: [-8, 45, 14] }], legs: [post(-88), post(-20)] },
    keys: [
      { at: 0, hands: both([-20, 110, 6]), grips: both([0, -1, 0]), ...pullover },
      { at: 0.5, hands: both([-59, 96, 6]), grips: both([0.7, -0.7, 0]), ...pullover },
      { at: 1, hands: both([-76, 68, 6]), grips: both([0.98, -0.15, 0]), ...pullover },
    ],
    labels: say('Lower until you feel a stretch', 'Pull back over your chest'),
  },
  'band-row': {
    view: { name: 'Side', turn: 22, tilt: 12, center: [18, 38, 0], height: 122 },
    second: { name: 'Above', turn: 0, tilt: 90, center: [20, 60, 0], height: 112 },
    dumbbells: 'none', band: true, mat: MAT, out: 1.1, back: 2.4,
    keys: [
      { at: 0, hands: both([29, 44, 12]), ...bandRow }, { at: 0.5, hands: both([10, 38, 17]), ...bandRow }, { at: 1, hands: both([-7, 32, 20]), ...bandRow },
    ],
    labels: say('Pull to your lower ribs', 'Sit tall, return slowly'),
  },
  'standing-curl': {
    view: { name: 'Side', turn: 16, tilt: 6, center: [4, 90, 0], height: 206, aspect: 0.75 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 90, 0], height: 206, aspect: 0.75 },
    dumbbells: 'pair', out: 1.1, back: 2.4,
    keys: keys(9, (p) => ({ pelvis: [0, 93, 0], lean: 1, head: 0, ...stand, ...curl([0.8, 139, 19], 8, 142)(p), grips: both(ACROSS) })),
    labels: say('Elbows stay by your sides', 'Lower all the way'),
  },
  'incline-curl': {
    view: { name: 'Side', turn: 24, tilt: 8, center: [15, 68, 0], height: 164, aspect: 0.85 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 68, 0], height: 164, aspect: 0.65 },
    dumbbells: 'pair', out: 1.1, back: 2.4, bench: steep.bench, benchAngle: steep.benchAngle,
    keys: keys(9, (p) => ({ ...steep.pose, ...curl(add(steep.shoulder, [0, 0, 17]), 4, 135)(p), grips: both(ACROSS) })),
    labels: say('Upper arms stay still', 'Lower to a full stretch'),
  },
  'ball-crunch': {
    view: { name: 'Side', turn: 16, tilt: 8, center: [12, 68, 0], height: 168 },
    second: { name: 'Above', turn: 0, tilt: 90, center: [12, 60, 0], height: 120 },
    dumbbells: 'none', ball: 30, handSpace: 'torso', out: 1.1, back: 2.4,
    keys: [
      { at: 0, lean: -97, head: -94, ...ballCrunch }, { at: 0.5, lean: -75, head: -68, ...ballCrunch }, { at: 1, lean: -52, head: -42, ...ballCrunch },
    ],
    labels: say('Curl your ribs toward your hips', 'Lower slowly, neck relaxed'),
  },

  // ---- Wednesday
  'squat-to-press': {
    view: { name: 'Side', turn: 16, tilt: 6, center: [2, 102, 0], height: 236, aspect: 0.75 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 102, 0], height: 236, aspect: 0.75 },
    handSpace: 'torso', dumbbells: 'pair', out: 2.2, back: 2.8,
    keys: keys(21, squatToPress),
    labels: say('Stand up first, then press', 'Lower to your shoulders, then squat'),
  },
  'push-up': {
    view: { name: 'Side', turn: 18, tilt: 12, center: [-2, 46, 0], height: 130 },
    second: { name: 'Above', turn: 0, tilt: 90, center: [0, 30, 0], height: 124, closeUp: true },
    elbowAngle: 45,
    dumbbells: 'none', out: 2.2, back: 1.1,
    keys: keys(5, (p) => ({ ...plankBody(17.2 - 17 * p), hands: both([43, 5, 27]), elbows: both([-0.7, 0.45, 0.7]) })),
    labels: say('Elbows angled back, body straight', 'Press the floor away'),
  },
  'bent-over-row': {
    view: { name: 'Side', turn: 20, tilt: 6, center: [6, 70, 0], height: 164, aspect: 0.85 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 70, 0], height: 164, aspect: 0.65 },
    dumbbells: 'pair', out: 1.1, back: 2.4,
    keys: [
      { at: 0, hands: both([28, 51.5, 20]), ...bentRow }, { at: 0.5, hands: both([18, 67, 24]), ...bentRow }, { at: 1, hands: both([3, 85, 27]), ...bentRow },
    ],
    labels: say('Pull your elbows toward your hips', 'Back stays flat'),
  },
  'step-back-lunge': {
    view: { name: 'Side', turn: 16, tilt: 6, center: [-22, 88, 0], height: 206, aspect: 0.8 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 88, 0], height: 206, aspect: 0.7 },
    handSpace: 'torso', dumbbells: 'pair', out: 2.4, back: 1.3,
    keys: [
      { at: 0, pelvis: [0, 93, 0], lean: 2, head: 0, ankles: [[0, 8, 9], [0, 8, -9]], toes: [[0.96, -0.28, 0], [0.96, -0.28, 0]], ...lunge },
      { at: 0.5, pelvis: [-16, 82, 0], lean: 4, head: 0, ankles: [[0, 8, 9], [-46, 22, -9]], toes: [[0.96, -0.28, 0], [0.6, -0.8, 0]], ...lunge },
      { at: 1, pelvis: [-34, 52, 0], lean: 5, head: 0, ankles: [[0, 8, 9], [-84, 20, -9]], toes: [[0.96, -0.28, 0], [0.2, -0.98, 0]], ...lunge },
    ],
    labels: say('Step back, then straight down', 'Push through your front foot'),
  },
  'ball-twist': {
    view: { name: 'Side', turn: 42, tilt: 14, center: [6, 34, 0], height: 116 },
    second: { name: 'Above', turn: 0, tilt: 90, center: [12, 60, 0], height: 112 },
    handSpace: 'torso', dumbbells: 'none', medicineBall: true, mat: MAT, out: 1.5, back: 1.5,
    keys: [{ at: 0, twist: -48, ...twist }, { at: 0.5, twist: 0, ...twist }, { at: 1, twist: 48, ...twist }],
    labels: say('Turn your ribs and shoulders', 'Chest stays tall'),
  },

  // ---- Thursday
  'seated-press': {
    view: { name: 'Side', turn: 16, tilt: 8, center: [10, 82, 0], height: 190, aspect: 0.85 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 82, 0], height: 190, aspect: 0.65 },
    dumbbells: 'pair', out: 1.1, back: 2.4, bench: upright.bench,
    keys: [
      { at: 0, hands: both(add(upright.shoulder, [6, 18, 38])), ...upright.pose },
      { at: 0.5, hands: both(add(upright.shoulder, [5, 39, 31])), ...upright.pose },
      { at: 1, hands: both(add(upright.shoulder, [3, 57, 20])), ...upright.pose },
    ].map((k) => ({ ...k, grips: both(ACROSS), elbows: both([0.3, -1, 0.6]) })),
    labels: say('Press up', 'Lower to ear height'),
  },
  'lateral-raise': {
    view: { name: 'Front', turn: 82, tilt: 5, center: [0, 89, 0], height: 204, aspect: 0.9 },
    second: { name: 'Side', turn: 10, tilt: 6, center: [0, 89, 0], height: 204, aspect: 0.6 },
    dumbbells: 'pair', out: 1.1, back: 2.4,
    keys: [
      { at: 0, hands: both([8, 83.5, 24]) }, { at: 0.5, hands: both([10, 99, 54]) }, { at: 1, hands: both([11, 138, 70]) },
    ].map((k) => ({ ...k, pelvis: [-3, 92.8, 0], lean: 7, head: 2, ...stand, elbows: both([-1, 0.2, 0]), grips: both(FORWARD) })),
    labels: say('Raise to shoulder height', 'Lower slowly, no swinging'),
  },
  'rear-delt-raise': {
    view: { name: 'Front', turn: 62, tilt: 12, center: [22, 54, 0], height: 192, aspect: 0.9 },
    second: { name: 'Side', turn: 10, tilt: 6, center: [17, 54, 0], height: 200, aspect: 0.6 },
    dumbbells: 'pair', out: 1.1, back: 2.4,
    bench: { pads: [{ from: [-40, 38, -14], to: [10, 45, 14] }], legs: [post(-30), post(0)] },
    keys: [
      { at: 0, hands: both([44, 16.8, 19]), ...rearDelt }, { at: 0.5, hands: both([42, 33, 55.5]), ...rearDelt }, { at: 1, hands: both([40, 73, 72]), ...rearDelt },
    ],
    labels: say('Open your arms out to the sides', 'Back stays flat'),
  },
  shrug: {
    view: { name: 'Front', turn: 82, tilt: 5, center: [0, 89, 0], height: 204, aspect: 0.75 },
    second: { name: 'Side', turn: 10, tilt: 6, center: [0, 89, 0], height: 204, aspect: 0.75 },
    dumbbells: 'pair', out: 1.1, back: 2.4,
    keys: [0, 1].map((p) => ({
      at: p, shrug: 7 * p, hands: both([3, 83 + 7 * p, 25]), pelvis: [0, 93, 0], lean: 1, head: 0, ...stand, elbows: both([-1, 0, 0]), grips: both(FORWARD),
    })),
    labels: say('Shoulders straight up', 'Arms stay straight'),
  },
  'seated-calf-raise': {
    view: { name: 'Side', turn: 24, tilt: 8, center: [18, 66, 0], height: 160, aspect: 0.85 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 66, 0], height: 160, aspect: 0.65 },
    handSpace: 'knee', dumbbells: 'pair', out: 1.1, back: 2.4,
    bench: { pads: [{ from: [-40, 38, -14], to: [14, 45, 14] }], legs: [post(-30), post(4)] },
    keys: keys(5, seatedCalf), labels: say('Raise your heels high', 'Lower slowly'),
  },

  // ---- Friday
  'goblet-squat': {
    view: { name: 'Side', turn: 36, tilt: 6, center: [2, 88, 0], height: 204, aspect: 0.75 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 88, 0], height: 204, aspect: 0.75 },
    handSpace: 'torso', dumbbells: 'goblet', out: 2.4, back: 1.1,
    keys: [
      { at: 0, pelvis: [0, 93, 0], lean: 2, head: 0, ...squat },
      { at: 0.5, pelvis: [-13, 70, 0], lean: 17, head: 5, ...squat },
      { at: 1, pelvis: [-19, 43, 0], lean: 24, head: 6, ...squat },
    ],
    labels: say('Sit down between your hips', 'Drive through your whole foot'),
  },
  'split-squat': {
    view: { name: 'Side', turn: 16, tilt: 6, center: [-26, 86, 0], height: 200, aspect: 0.8 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 86, 0], height: 200, aspect: 0.7 },
    handSpace: 'torso', dumbbells: 'none', out: 2.4, back: 1.1,
    bench: { pads: [{ from: [-98, 38, -30], to: [-70, 45, 30] }], legs: [{ from: [-88, 0, -26], to: [-80, 38, 26] }] },
    keys: [
      { at: 0, pelvis: [-12, 90, 0], lean: 5, head: 0, ...splitSquat },
      { at: 0.5, pelvis: [-20, 73, 0], lean: 9, head: 2, ...splitSquat },
      { at: 1, pelvis: [-30, 53, 0], lean: 12, head: 3, ...splitSquat },
    ],
    labels: say('Lower straight down', 'Push through your front foot'),
  },
  'romanian-deadlift': {
    view: { name: 'Side', turn: 8, tilt: 5, center: [2, 88, 0], height: 204, aspect: 0.8 },
    second: { name: 'Front', turn: 84, tilt: 6, center: [0, 88, 0], height: 204, aspect: 0.7 },
    dumbbells: 'pair', out: 2.4, back: 1.1,
    keys: [
      { at: 0, pelvis: [0, 92.5, 0], lean: 3, head: 0, hands: both([12, 84, 20]), ...deadlift },
      { at: 0.5, pelvis: [-15, 89.5, 0], lean: 38, head: 32, hands: both([13, 70.5, 20]), ...deadlift },
      { at: 1, pelvis: [-26, 85, 0], lean: 70, head: 60, hands: both([15, 45, 20]), ...deadlift },
    ],
    labels: say('Push your hips back, back flat', 'Drive your hips forward'),
  },
  'ball-leg-curl': {
    view: { name: 'Side', turn: 12, tilt: 10, center: [-4, 36, 0], height: 180, aspect: 1.05 },
    second: { name: 'Above', turn: 90, tilt: 90, center: [-8, 40, 0], height: 200, aspect: 0.45 },
    anchor: 'neck', dumbbells: 'none', ball: 28, mat: MAT, out: 1.1, back: 2.4,
    keys: [
      { at: 0, pelvis: [-70, 11, 0], lean: -111, ankles: both([56, 59, 8]), toes: both([0.35, 0.94, 0]), ball: [48, 28, 0], ...legCurl },
      { at: 0.5, pelvis: [-70, 11, 0], lean: -121, ankles: both([35.5, 60, 8]), toes: both([0.65, 0.76, 0]), ball: [37.7, 28, 0], ...legCurl },
      { at: 1, pelvis: [-70, 11, 0], lean: -130, ankles: both([15, 57.4, 8]), toes: both([0.9, 0.44, 0]), ball: [27.5, 28, 0], ...legCurl },
    ],
    labels: say('Pull the ball in, hips stay up', 'Extend slowly'),
  },
  'reverse-crunch': {
    view: { name: 'Side', turn: 14, tilt: 10, center: [-4, 40, 0], height: 160, aspect: 1.0 },
    second: { name: 'Feet end', turn: 84, tilt: 6, center: [0, 50, 0], height: 140, aspect: 0.5 },
    anchor: 'neck', dumbbells: 'none', mat: MAT, out: 1.1, back: 2.4,
    keys: [
      { at: 0, low: -90, ankles: both([50, 52, 7]), ...reverseCrunch },
      { at: 0.5, low: -115, ankles: both([36, 70, 7]), ...reverseCrunch },
      { at: 1, low: -140, ankles: both([14, 82, 7]), ...reverseCrunch },
    ],
    labels: say('Curl your hips off the floor', 'Lower slowly, no swinging'),
  },
  plank: {
    view: { name: 'Side', turn: 10, tilt: 8, center: [9, 44, 0], height: 138 },
    second: { name: 'Above', turn: 0, tilt: 90, center: [4, 60, 0], height: 128 },
    dumbbells: 'none', mat: MAT, bodyLine: true, out: 2, back: 2.4,
    keys: [0, 1].map((p) => ({ at: p, breath: 1 + 0.07 * p, ...plankBody(6), hands: both([80, 5, 17]), elbows: both([-0.7, -0.7, 0]) })),
    labels: say('Breathe in, body in one line', 'Breathe out, squeeze glutes and abs'),
  },
}

