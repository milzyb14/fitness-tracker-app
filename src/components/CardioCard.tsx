import { useState } from 'react'
import { deleteCardio, saveCardio, type CardioValues } from '../db/actions'
import type { Cardio, Session } from '../db/db'
import { NumberField } from './NumberField'

const summary = (c: Cardio) => [
  `${c.minutes} min`, c.speed && `${c.speed} mph`, c.incline && `${c.incline}%`, c.distance && `${c.distance} mi`,
  c.intervals && `${c.intervals} intervals`, c.effort && `effort ${c.effort}/10`,
].filter(Boolean).join(' · ')

export function CardioCard({ session, logged }: { session: Session; logged: Cardio[] }) {
  const [editing, setEditing] = useState<Cardio | null>(null)
  const plan = session.cardioPlan
  if (!plan) return null
  return (
    <section className="cardio">
      <h2>{plan.label}</h2>
      <p className="muted">
        {plan.kind === 'intervals'
          ? `5 min easy, then ${plan.intervals} × (30 sec hard, 60 sec easy), then 5 min easy`
          : plan.kind === 'walk' ? '20 min at about 3 mph, 5–8% incline' : `Optional, ${plan.minutes} min`}
      </p>
      {logged.map((c) => (
        <button key={c.id} className="set-row" onClick={() => setEditing(c)}><b>✓</b><span>{summary(c)}</span><em>Edit</em></button>
      ))}
      {(editing || logged.length === 0) && (
        <CardioForm key={editing?.id ?? 'new'} session={session} existing={editing} onDone={() => setEditing(null)} />
      )}
    </section>
  )
}

function CardioForm({ session, existing, onDone }: { session: Session; existing: Cardio | null; onDone: () => void }) {
  const plan = session.cardioPlan!
  const [v, setV] = useState<CardioValues>(existing ?? {
    type: plan.label, minutes: plan.minutes, speed: plan.speed ?? null, incline: plan.incline ?? null,
    distance: null, effort: null, intervals: plan.intervals ?? null,
  })
  const set = (p: Partial<CardioValues>) => setV((old) => ({ ...old, ...p }))
  const save = async () => {
    const { type, minutes, speed, incline, distance, effort, intervals } = v
    await saveCardio(session, { type, minutes, speed, incline, distance, effort, intervals }, existing?.id)
    onDone()
  }
  return (
    <div className="cardio-form">
      <div className="pair">
        <NumberField label="Minutes" value={v.minutes} onChange={(n) => set({ minutes: n ?? 0 })} step={(d) => Math.max(0, v.minutes + d)} />
        {plan.kind === 'intervals'
          ? <NumberField label="Intervals" value={v.intervals} onChange={(intervals) => set({ intervals })} step={(d) => Math.max(0, (v.intervals ?? 0) + d)} />
          : <NumberField label="Speed, mph" value={v.speed} allowEmpty onChange={(speed) => set({ speed })} step={(d) => Math.max(0, Math.round(((v.speed ?? 3) + d * 0.1) * 10) / 10)} />}
      </div>
      <div className="pair">
        {plan.kind !== 'intervals' && (
          <NumberField label="Incline, %" value={v.incline} allowEmpty onChange={(incline) => set({ incline })} step={(d) => Math.max(0, (v.incline ?? 0) + d * 0.5)} />
        )}
        <NumberField label="Distance, mi" value={v.distance} allowEmpty emptyText="–" onChange={(distance) => set({ distance })} />
      </div>
      <div className="effort" role="group" aria-label="Effort from 1 to 10">
        <span>Effort</span>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} aria-pressed={v.effort === n} onClick={() => set({ effort: n })}>{n}</button>
        ))}
      </div>
      <button className="primary" onClick={() => void save()}>{existing ? 'Save changes' : 'Log cardio'}</button>
      {existing && (
        <div className="row">
          <button className="quiet" onClick={onDone}>Cancel</button>
          <button className="danger" onClick={() => void deleteCardio(existing.id).then(onDone)}>Delete</button>
        </div>
      )}
    </div>
  )
}
