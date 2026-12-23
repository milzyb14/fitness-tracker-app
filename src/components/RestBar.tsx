import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef } from 'react'
import { db } from '../db/db'
import { alertRestOver } from '../lib/alert'
import { useNow } from '../lib/hooks'

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Remaining time always comes from the stored end time, so a locked phone can't make it drift. */
export function RestBar() {
  const timer = useLiveQuery(() => db.local.get('rest'))
  const now = useNow(250)
  const alerted = useRef(0)
  // `now` can lag by one tick, so round to the nearest second rather than up (no "2:01"),
  // but never show zero before the rest has really ended.
  const left = timer && now < timer.endsAt ? Math.max(1, Math.round((timer.endsAt - now) / 1000)) : 0

  useEffect(() => {
    if (!timer || now < timer.endsAt || alerted.current === timer.endsAt) return
    alerted.current = timer.endsAt
    // Reopening long after the rest ended shouldn't make a noise.
    if (now - timer.endsAt < 3000) alertRestOver()
  }, [timer, now])

  if (!timer) return null
  const change = (s: number) => db.local.update('rest', { endsAt: Math.max(Date.now(), timer.endsAt) + s * 1000 })
  const progress = Math.min(1, left / timer.seconds)
  return (
    <div className={left ? 'rest' : 'rest over'} role="timer" aria-label="Rest timer">
      <div className="rest-fill" style={{ transform: `scaleX(${progress})` }} />
      <strong>{left ? clock(left) : 'Go'}</strong>
      <span>{left ? timer.label : 'Rest is over'}</span>
      {left > 0 && <button onClick={() => void change(-15)}>−15</button>}
      <button onClick={() => void change(15)}>+15</button>
      <button onClick={() => void db.local.delete('rest')}>{left ? 'Skip' : 'Close'}</button>
    </div>
  )
}
