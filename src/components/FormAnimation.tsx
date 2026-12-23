import { useEffect, useMemo, useRef, useState } from 'react'
import { ANIMATIONS } from '../figure/animations'
import { drawFrame, viewBox } from '../figure/draw'
import { cycleSeconds, phaseAt } from '../figure/motion'
import { getExercise } from '../program/exercises'

export const hasAnimation = (exerciseId: string) => exerciseId in ANIMATIONS

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function FormAnimation({ exerciseId, controls = false }: { exerciseId: string; controls?: boolean }) {
  const animation = ANIMATIONS[exerciseId]
  const exercise = getExercise(exerciseId)
  const total = cycleSeconds(animation)
  const [seconds, setSeconds] = useState(0)
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const [slow, setSlow] = useState(false)
  const last = useRef<number | null>(null)

  useEffect(() => {
    if (!playing) return
    let id = requestAnimationFrame(function tick(now) {
      // The cap stops a jump when the phone was busy or the app was in the background.
      const dt = last.current === null ? 0 : Math.min(0.1, (now - last.current) / 1000)
      last.current = now
      setSeconds((s) => (s + dt * (slow ? 0.5 : 1)) % total)
      id = requestAnimationFrame(tick)
    })
    return () => { cancelAnimationFrame(id); last.current = null }
  }, [playing, slow, total])

  const shapes = useMemo(() => drawFrame(animation, seconds, exercise.muscles), [animation, seconds, exercise])
  const { phase } = phaseAt(animation, seconds)
  const label = animation.labels.find((l) => l.phase === phase)?.text

  return (
    <div className="figure">
      <div className="figure-stage">
        <svg viewBox={viewBox(animation)} role="img" aria-label={`Animated demonstration of ${exercise.name}`}>
          {shapes.map((s, i) => (
            <path key={i} d={s.d} fill={s.fill} stroke={s.muscle ? 'none' : '#1f2428'} strokeWidth={0.9} strokeLinejoin="round" />
          ))}
        </svg>
        <p className="figure-label" data-on={Boolean(label)}>{label}</p>
      </div>
      {controls && (
        <>
          <input type="range" min={0} max={1000} value={Math.round((seconds / total) * 1000)} aria-label="Move through the rep"
            onChange={(e) => { setPlaying(false); setSeconds((Number(e.target.value) / 1000) * total * 0.9999) }} />
          <div className="row">
            <button onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</button>
            <button aria-pressed={slow} onClick={() => setSlow((s) => !s)}>Half speed</button>
          </div>
        </>
      )}
    </div>
  )
}
