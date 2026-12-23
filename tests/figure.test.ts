import { describe, expect, it } from 'vitest'
import { ANIMATIONS } from '../src/figure/animations'
import { drawFrame, elbowAngle } from '../src/figure/draw'
import { cycleSeconds, jointsAt, phaseAt, poseAt } from '../src/figure/motion'
import { BONES, type Joints } from '../src/figure/skeleton'
import { add, dist, dot, len, mix, mul, sub } from '../src/figure/vec'
import { EXERCISES } from '../src/program/exercises'

const SAMPLES = 120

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
        expect(dist(j.pelvis, j.neck)).toBeCloseTo(BONES.torso, 3)
      }
    })

    it('reaches every hand and foot target, so hands stay on weights and feet stay planted', () => {
      for (const { j, pose } of frames) for (const k of [0, 1] as const) {
        const h = pose.hands[k]
        const target = a.handSpace === 'torso' ? add(add(add(j.neck, mul(j.front, h[0])), mul(j.up, h[1])), [0, 0, h[2]]) : h
        expect(dist(j.hands[k], target)).toBeLessThan(0.05)
        expect(dist(j.ankles[k], pose.ankles[k])).toBeLessThan(0.05)
        expect(dist(j.ankles[k], frames[0].j.ankles[k])).toBeLessThan(0.05)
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

    it('stays inside the picture', () => {
      for (const view of [a.view, a.above ?? a.view]) for (const { t } of frames) for (const s of drawFrame(a, t, [], view)) {
        const h = view.height
        if (s.depth === -999) continue
        for (const pair of s.d.slice(1, -1).split('L')) {
          const [x, y] = pair.split(' ').map(Number)
          expect(Math.abs(x)).toBeLessThan(h * 0.75)
          expect(Math.abs(y)).toBeLessThan(h / 2)
        }
      }
    })

    it('takes about 1 second on the effort and 2 to 3 seconds lowering', () => {
      const [lift, lower] = [a.out, a.back].sort((x, y) => x - y)
      expect(lift).toBeCloseTo(1, 0)
      expect(lower).toBeGreaterThanOrEqual(2)
      expect(lower).toBeLessThanOrEqual(3)
    })
  })
}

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
})
