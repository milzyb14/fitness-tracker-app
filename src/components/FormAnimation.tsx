import { useEffect, useRef, useState } from 'react'
import { ANIMATIONS } from '../figure/animations'
import { drawAngles, drawFrame, viewBox } from '../figure/draw'
import { cycleSeconds, jointsAt, phaseAt, type Animation, type View } from '../figure/motion'
import { add, mul } from '../figure/vec'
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
  const [swapped, setSwapped] = useState(false)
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

  const { view, second } = animation
  const sideBySide = view.aspect !== undefined
  const name = `Animated demonstration of ${exercise.name}`
  const picture = (v: View, label: string) => <Picture animation={animation} seconds={seconds} view={v} label={label} muscles={exercise.muscles} />
  const { phase } = phaseAt(animation, seconds)
  const label = animation.labels.find((l) => l.phase === phase)?.text

  return (
    <div className="figure">
      <div className="figure-stage">
        {sideBySide ? (
          <div className="figure-pair">
            {[view, second].map((v, i) => (
              <figure key={v.name} style={{ flexGrow: v.aspect }}>
                {picture(v, i === 0 ? name : `The same moment, ${v.name.toLowerCase()} view`)}
                <figcaption>{v.name}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="figure-view">
            {picture(swapped ? second : view, name)}
            {!swapped && (
              <div className="figure-inset" data-side={chest(animation)[0] > 0 ? 'left' : 'right'}>
                {picture(second.closeUp ? { ...second, center: chest(animation), height: 104 } : second, 'The same moment seen from above')}
              </div>
            )}
          </div>
        )}
        <p className="figure-label" data-on={Boolean(label)}>{label}</p>
      </div>
      {controls && (
        <>
          {!sideBySide && (
            <div className="chips" role="group" aria-label="Camera">
              <button aria-pressed={!swapped} onClick={() => setSwapped(false)}>From the side</button>
              <button aria-pressed={swapped} onClick={() => setSwapped(true)}>From above</button>
            </div>
          )}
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

/** A point just below the shoulders, to centre the small top view on. */
function chest(a: Animation) {
  const { neck, up } = jointsAt(a, 0)
  return add(neck, mul(up, -18))
}

function Picture({ animation, seconds, view, muscles, label }: {
  animation: Animation; seconds: number; view: View; muscles: string[]; label: string
}) {
  const shapes = drawFrame(animation, seconds, muscles, view)
  const marks = drawAngles(animation, seconds, view)
  const paths = (scenery: boolean) => shapes.filter((s) => Boolean(s.scenery) === scenery).map((s, i) => (
    <path key={i} d={s.d} fill={s.fill} stroke={s.plain ? 'none' : '#1f2428'} strokeWidth={0.9} strokeLinejoin="round" />
  ))
  const guides = (behind: boolean) => marks.filter((m) => Boolean(m.behind) === behind).map((m, i) => (
    <g key={i} className="angle" opacity={m.opacity}>
      <path d={m.wedge} className="angle-wedge" />
      <path d={m.lines} className="angle-lines" />
      {m.text && <text x={m.at[0]} y={m.at[1]} dy="0.35em">{m.text}</text>}
    </g>
  ))
  return (
    <svg viewBox={viewBox(view)} role="img" aria-label={label}>
      <g>{paths(true)}</g><g>{guides(true)}</g><g>{paths(false)}</g><g>{guides(false)}</g>
    </svg>
  )
}
