import { describe, expect, it } from 'vitest'
import { ANIMATIONS } from '../src/figure/animations'
import { drawFrame, elbowAngle } from '../src/figure/draw'
import { cycleSeconds, jointsAt, phaseAt, poseAt } from '../src/figure/motion'
import { BONES, type Joints } from '../src/figure/skeleton'
import { add, dist, dot, len, mix, mul, sub, type V3 } from '../src/figure/vec'
import { EXERCISES } from '../src/program/exercises'

const SAMPLES = 120

/** Which hands and feet must not move at all, [near, far]. Written out here so a bad pose can't excuse itself. */
type Fixed = [near: boolean, far: boolean]
const FEET_MOVE: Record<string, Fixed> = {
  'single-leg-calf-raise': [false, false], 'seated-calf-raise': [false, false], 'step-back-lunge': [true, false],
  'ball-leg-curl': [false, false], 'reverse-crunch': [false, false],
}
const HANDS_PLANTED: Record<string, Fixed> = {
  'one-arm-row': [false, true], 'single-leg-calf-raise': [true, true], 'push-up': [true, true], plank: [true, true],
  'ball-leg-curl': [true, true], 'reverse-crunch': [true, true],
}

for (const [id, a] of Object.entries(ANIMATIONS)) {
  describe(id, () => {
    const total = cycleSeconds(a)
    const times = Array.from({ length: SAMPLES }, (_, i) => (i / SAMPLES) * total)
    const frames = times.map((t) => ({ t, j: jointsAt(a, t), pose: poseAt(a, phaseAt(a, t).p) }))

    it('belongs to a real exercise', () => expect(EXERCISES.has(id)).toBe(true))

    it('never changes a limb’s length', () => {
      for (const { j } of frames) for (const k of [0, 1] as const) {
        expect(dist(j.shoulders[k], j.elbows[k])).toBeCloseTo(BONES.upperArm, 3)
        expect(dist(j.elbows[k], j.hands[k])).toBeCloseTo(BONES.forearm, 3)
        expect(dist(j.hips[k], j.knees[k])).toBeCloseTo(BONES.thigh, 3)
        expect(dist(j.knees[k], j.ankles[k])).toBeCloseTo(BONES.shin, 3)
        expect(dist(j.pelvis, j.waist)).toBeCloseTo(BONES.lowerSpine, 3)
        expect(dist(j.waist, j.neck)).toBeCloseTo(BONES.torso - BONES.lowerSpine, 3)
      }
    })

    it('reaches every hand and foot target, so hands stay on weights and feet stay planted', () => {
      for (const { j, pose } of frames) for (const k of [0, 1] as const) {
        const h = pose.hands[k]
        const target = a.handSpace === 'torso' ? add(add(add(j.neck, mul(j.front, h[0])), mul(j.up, h[1])), mul(j.side, h[2]))
          : a.handSpace === 'knee' ? add(j.knees[k], h) : h
        expect(dist(j.hands[k], target)).toBeLessThan(0.05)
        expect(dist(j.ankles[k], pose.ankles[k])).toBeLessThan(0.05)
        if ((FEET_MOVE[id] ?? [true, true])[k]) expect(dist(j.ankles[k], frames[0].j.ankles[k])).toBeLessThan(0.05)
        if (HANDS_PLANTED[id]?.[k]) expect(dist(j.hands[k], frames[0].j.hands[k])).toBeLessThan(0.05)
      }
    })

    it('never bends an elbow or knee backwards', () => {
      for (const { j, pose } of frames) for (const k of [0, 1] as const) {
        expect(dot(sub(j.elbows[k], mix(j.shoulders[k], j.hands[k], 0.5)), pose.elbows[k])).toBeGreaterThan(0)
        expect(dot(sub(j.knees[k], mix(j.hips[k], j.ankles[k], 0.5)), pose.knees[k])).toBeGreaterThan(0)
      }
    })

    it('moves smoothly, with no jumps between frames or when the loop restarts', () => {
      const dt = 1 / 60
      const points = (j: Joints) => [j.pelvis, j.neck, ...j.hands, ...j.elbows, ...j.knees]
      const n = Math.round(total / dt)
      let before = points(jointsAt(a, -dt))
      let step = before.map(() => 0)
      for (let i = 0; i <= n; i++) {
        const now = points(jointsAt(a, i * dt))
        const next = now.map((p, k) => len(sub(p, before[k])))
        for (const [k, s] of next.entries()) {
          expect(s).toBeLessThan(3) // cm in 1/60 sec
          expect(Math.abs(s - step[k])).toBeLessThan(0.5) // no sudden change of speed
        }
        before = now
        step = next
      }
    })

    it('keeps every joint above the floor', () => {
      for (const { j } of frames) for (const p of [j.pelvis, j.head, ...j.hands, ...j.elbows, ...j.knees, ...j.ankles, ...j.toes]) {
        expect(p[1]).toBeGreaterThan(3)
      }
    })

    it('keeps the whole body and weights inside the picture', () => {
      for (const view of [a.view, a.second]) {
        let [x, y] = [0, 0]
        for (const { t } of frames) for (const s of drawFrame(a, t, [], view)) {
          if (s.scenery) continue
          for (const pair of s.d.slice(1, -1).split('L')) {
            const [px, py] = pair.split(' ').map(Number)
            x = Math.max(x, Math.abs(px))
            y = Math.max(y, Math.abs(py))
          }
        }
        expect(x).toBeLessThan((view.height * (view.aspect ?? 1.5)) / 2)
        expect(y).toBeLessThan(view.height / 2)
      }
    })

    it('shows two different angles that fill the picture together', () => {
      expect(a.second.name).not.toBe(a.view.name)
      if (a.view.aspect) expect(a.view.aspect + a.second.aspect!).toBeCloseTo(1.5)
      else expect(a.second).toMatchObject({ name: 'Above', tilt: 90 })
    })

    // A hold and a side-to-side turn have no lowering half; the squat to press is two lifts in one.
    it.skipIf(['plank', 'ball-twist', 'squat-to-press'].includes(id))('takes about 1 second on the effort and 2 to 3 seconds lowering', () => {
      const [lift, lower] = [a.out, a.back].sort((x, y) => x - y)
      expect(lift).toBeCloseTo(1, 0)
      expect(lower).toBeGreaterThanOrEqual(2)
      expect(lower).toBeLessThanOrEqual(3)
    })
  })
}

it('covers all 29 exercises', () => expect(Object.keys(ANIMATIONS).sort()).toEqual([...EXERCISES.keys()].sort()))

describe('positions match the cues', () => {
  const deg = (r: number) => (r * 180) / Math.PI
  const end = (id: string) => { const a = ANIMATIONS[id]; return { start: jointsAt(a, 0), turn: jointsAt(a, 0.4 + a.out) } }

  it('goblet squat: thighs reach about parallel, chest stays up', () => {
    const { turn } = end('goblet-squat')
    expect(Math.abs(turn.hips[0][1] - turn.knees[0][1])).toBeLessThan(6)
    expect(deg(Math.asin(turn.up[0]))).toBeLessThan(35)
  })
  it('one-arm row: flat back, elbow finishes above the torso and moves toward the hip', () => {
    const { start, turn } = end('one-arm-row')
    expect(deg(Math.acos(turn.up[0]))).toBeLessThan(15)
    expect(turn.elbows[0][1]).toBeGreaterThan(turn.shoulders[0][1])
    expect(turn.elbows[0][0]).toBeLessThan(start.elbows[0][0] - 20)
  })
  it('flat press: elbows about 45 degrees from the body, forearms vertical, arms nearly straight at the top', () => {
    const { start, turn } = end('flat-press')
    // The app labels this angle "45°", so the drawing has to really be 45°.
    for (const k of [0, 1] as const) expect(Math.abs(elbowAngle(turn, k) - 45)).toBeLessThan(1.5)
    expect(turn.hands[0][1] - turn.elbows[0][1]).toBeGreaterThan(BONES.forearm * 0.95)
    expect(dist(start.shoulders[0], start.hands[0])).toBeGreaterThan(56.5)
  })

  const all = (id: string) => { const a = ANIMATIONS[id]; return Array.from({ length: 60 }, (_, i) => jointsAt(a, (i / 60) * cycleSeconds(a))) }
  const drift = (points: V3[]) => Math.max(...points.map((p) => dist(p, points[0])))

  it('curls: elbows stay still', () => {
    for (const id of ['standing-curl', 'incline-curl']) expect(drift(all(id).map((j) => j.elbows[0]))).toBeLessThan(1.5)
  })
  it('overhead extension: elbows stay still while the weight goes behind the head', () => {
    expect(drift(all('overhead-extension').map((j) => j.elbows[0]))).toBeLessThan(6)
    const { turn } = end('overhead-extension')
    expect(turn.hands[0][0]).toBeLessThan(turn.head[0] - 10)
  })
  it('close-grip press: elbows stay close to the body', () => {
    for (const j of all('close-grip-press')) expect(Math.abs(j.elbows[0][2] - j.shoulders[0][2])).toBeLessThan(10)
  })
  it('calf raises: toes stay on the floor while the heels rise', () => {
    for (const id of ['single-leg-calf-raise', 'seated-calf-raise']) {
      expect(drift(all(id).map((j) => j.toes[0]))).toBeLessThan(0.6)
      const { start, turn } = end(id)
      expect(turn.ankles[0][1] - start.ankles[0][1]).toBeGreaterThan(8)
    }
  })
  it('single-leg calf raise: the knee stays straight', () => {
    for (const j of all('single-leg-calf-raise')) expect(dist(j.hips[0], j.ankles[0])).toBeGreaterThan(84)
  })
  it('push-up and plank: shoulders, hips and ankles stay in line', () => {
    for (const id of ['push-up', 'plank']) for (const j of all(id)) {
      const a = sub(j.neck, j.pelvis)
      const b = sub(j.pelvis, mix(j.ankles[0], j.ankles[1], 0.5))
      expect(deg(Math.acos(Math.min(1, dot(a, b) / len(a) / len(b))))).toBeLessThan(2)
    }
  })
  it('push-up: chest gets close to the floor, elbows about 45 degrees out', () => {
    const { turn } = end('push-up')
    expect(turn.shoulders[0][1]).toBeLessThan(23)
    expect(Math.abs(elbowAngle(turn, 0) - 45)).toBeLessThan(1.5)
  })
  it('squat to press: the legs finish before the arms press', () => {
    for (const j of all('squat-to-press')) if (j.hands[0][1] - j.neck[1] > 6) expect(j.pelvis[1]).toBeGreaterThan(90)
  })
  it('lateral and rear delt raises: hands stop at about shoulder height', () => {
    for (const id of ['lateral-raise', 'rear-delt-raise']) {
      const { turn } = end(id)
      expect(Math.abs(turn.hands[0][1] - turn.shoulders[0][1])).toBeLessThan(5)
    }
  })
  it('shrug: shoulders go straight up and arms stay straight', () => {
    for (const j of all('shrug')) expect(dist(j.shoulders[0], j.hands[0])).toBeGreaterThan(56)
    const { start, turn } = end('shrug')
    expect(Math.abs(turn.shoulders[0][0] - start.shoulders[0][0])).toBeLessThan(0.5)
  })
  it('Romanian deadlift: weights stay close to the legs, knees stay soft', () => {
    for (const j of all('romanian-deadlift')) {
      expect(dist(j.hips[0], j.ankles[0])).toBeGreaterThan(78)
      expect(j.hands[0][0]).toBeLessThan(18)
    }
  })
  it('ball leg curl: feet stay on the ball and hips never drop', () => {
    const a = ANIMATIONS['ball-leg-curl']
    for (let i = 0; i < 60; i++) {
      const t = (i / 60) * cycleSeconds(a)
      const ball = poseAt(a, phaseAt(a, t).p).ball!
      const ankle = jointsAt(a, t).ankles[0]
      expect(Math.abs(Math.hypot(ankle[0] - ball[0], ankle[1] - ball[1]) - 32)).toBeLessThan(1)
      expect(jointsAt(a, t).pelvis[1]).toBeGreaterThan(27)
    }
  })
  it('reverse crunch: the hips lift while the upper back stays down', () => {
    const { start, turn } = end('reverse-crunch')
    expect(turn.pelvis[1] - start.pelvis[1]).toBeGreaterThan(12)
    expect(dist(turn.neck, start.neck)).toBeLessThan(0.05)
  })
  it('lunge and split squat: front shin stays near vertical', () => {
    for (const id of ['step-back-lunge', 'split-squat']) {
      const { turn } = end(id)
      expect(turn.knees[0][0] - turn.ankles[0][0]).toBeLessThan(18)
    }
  })
  it('incline benches are at the angle the drawing says', () => {
    for (const id of ['incline-press', 'incline-curl']) {
      const { up } = end(id).start
      expect(deg(Math.atan2(up[1], -up[0]))).toBeCloseTo(ANIMATIONS[id].benchAngle!.degrees, 5)
    }
  })
})
