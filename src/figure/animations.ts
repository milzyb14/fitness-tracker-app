import type { Animation } from './motion'
import { both, type Pose } from './skeleton'
import type { V3 } from './vec'

const FORWARD: V3 = [1, 0, 0]

// ---- Goblet squat: the dumbbell stays at the chest, so hands are set relative to the torso.
const squat = {
  hands: both([20, -5, 5]), elbows: both([0.1, -1, 0.35]),
  ankles: both([0, 8, 19]), knees: both([1, 0, 0.5]), toes: both([0.88, -0.28, 0.42]), grips: both([0, 1, 0]),
} satisfies Partial<Pose>

// ---- One-arm row: everything is planted except the working arm.
const row = {
  pelvis: [-25, 92, 0], lean: 80, head: 74,
  elbows: [[-1, 0.6, 0.1], [-0.3, -0.2, -1]],
  ankles: [[-30, 8, 21], [-54, 51, -13]], knees: [[1, 0, 0.1], [1, -0.6, 0]],
  toes: [[0.95, -0.27, 0.1], [-1, -0.12, 0]], grips: both(FORWARD),
} satisfies Partial<Pose>
const SUPPORT: V3 = [36, 49.5, -14]

// ---- Flat press: lying on the bench with the head to the left.
const press = {
  pelvis: [20, 55, 0], lean: -89, head: -86,
  ankles: both([60, 8, 21]), knees: both([0.6, 1, 0.15]), toes: both([0.94, -0.28, 0.2]),
  elbows: both([0.7, -0.35, 0.7]),
} satisfies Partial<Pose>

export const ANIMATIONS: Readonly<Record<string, Animation>> = {
  'goblet-squat': {
    view: { turn: 36, tilt: 6, center: [2, 88, 0], height: 204 },
    handSpace: 'torso', dumbbells: 'goblet', out: 2.4, back: 1.1,
    keys: [
      { at: 0, pelvis: [0, 93, 0], lean: 2, head: 0, ...squat },
      { at: 0.5, pelvis: [-13, 70, 0], lean: 17, head: 5, ...squat },
      { at: 1, pelvis: [-19, 43, 0], lean: 24, head: 6, ...squat },
    ],
    labels: [{ text: 'Sit down between your hips', phase: 'out' }, { text: 'Drive through your whole foot', phase: 'back' }],
  },
  'one-arm-row': {
    view: { turn: 14, tilt: 10, center: [-2, 62, 0], height: 158 },
    dumbbells: 'near', out: 1.1, back: 2.4,
    bench: { pad: { from: [-52, 38, -29], to: [66, 45, -1] }, legs: [{ from: [-40, 0, -26], to: [-34, 38, -4] }, { from: [48, 0, -26], to: [54, 38, -4] }] },
    keys: [
      { at: 0, hands: [[22, 42.8, 20], SUPPORT], ...row },
      { at: 0.5, hands: [[14, 60, 24], SUPPORT], ...row },
      { at: 1, hands: [[-5, 80, 27], SUPPORT], ...row },
    ],
    labels: [{ text: 'Pull your elbow toward your hip', phase: 'out' }, { text: 'Lower all the way', phase: 'back' }],
  },
  'flat-press': {
    view: { turn: -26, tilt: 14, center: [22, 62, 0], height: 150 },
    above: { turn: 0, tilt: 90, center: [8, 60, 0], height: 116 }, elbowAngle: 45,
    dumbbells: 'pair', out: 2.4, back: 1.1,
    bench: { pad: { from: [-58, 38, -14], to: [30, 45, 14] }, legs: [{ from: [-48, 0, -12], to: [-42, 38, 12] }, { from: [16, 0, -12], to: [22, 38, 12] }] },
    keys: [
      { at: 0, hands: both([-25, 113.4, 16]), grips: both([0.1, 0, 1]), ...press },
      { at: 0.5, hands: both([-17, 97, 29]), grips: both([0.25, 0, 1]), ...press },
      { at: 1, hands: both([-5.5, 76, 37.5]), grips: both([0.35, 0, 1]), ...press },
    ],
    labels: [{ text: 'Elbows about 45° from your body', phase: 'out' }, { text: 'Press up, shoulder blades back', phase: 'back' }],
  },
}
