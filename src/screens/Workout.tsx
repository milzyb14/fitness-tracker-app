import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { CardioCard } from '../components/CardioCard'
import { FormAnimation, hasAnimation } from '../components/FormAnimation'
import { RestBar } from '../components/RestBar'
import { kindName, SetEditor } from '../components/SetEditor'
import { Sheet } from '../components/Sheet'
import {
  deleteSet, deleteWorkout, finishWorkout, lastPerformance, logSets, setExerciseNote, setSessionNote,
  swapExercise, updateSet, type SetValues,
} from '../db/actions'
import { db, type Cardio, type Session, type SessionExercise, type SetRow, type Settings } from '../db/db'
import { unlockSound } from '../lib/alert'
import { formatDay } from '../lib/dates'
import { go, useWakeLock } from '../lib/hooks'
import { suggest } from '../lib/suggest'
import { EXERCISES, getExercise } from '../program/exercises'
import { formatTarget, weekLabel } from '../program/schedule'

interface Data {
  session: Session
  exercises: SessionExercise[]
  sets: SetRow[]
  cardio: Cardio[]
  settings: Settings
}

const alive = (r: { deleted: boolean }) => !r.deleted
const workSets = (sets: SetRow[], se: SessionExercise) => sets.filter((s) => s.sessionExerciseId === se.id && s.kind === 'work')

export function describeSet(s: SetRow): string {
  const e = getExercise(s.exerciseId)
  const load = s.weight === null ? (e.load === 'band' ? 'Band' : 'BW') : `${s.weight} lb`
  return `${load} × ${s.reps}${e.unit === 'sec' ? ' sec' : ''}`
}

export function Workout({ id }: { id: string }) {
  const data = useLiveQuery(async (): Promise<Data | null> => {
    const session = await db.sessions.get(id)
    if (!session || session.deleted) return null
    return {
      session,
      exercises: (await db.sessionExercises.where('sessionId').equals(id).sortBy('order')).filter(alive),
      sets: (await db.sets.where('sessionId').equals(id).sortBy('loggedAt')).filter(alive),
      cardio: await db.cardio.where('sessionId').equals(id).filter(alive).toArray(),
      settings: (await db.settings.get('me'))!,
    }
  }, [id])
  const [finishing, setFinishing] = useState(false)
  useWakeLock(data?.session.status === 'active')

  if (data === undefined) return null
  if (data === null) return <main><p className="note">This workout isn’t here any more.</p><a className="button" href="#/today">Back to Today</a></main>
  const { session } = data
  return (
    <>
      <header className="workout-head">
        <a href="#/today" aria-label="Back to Today">‹</a>
        <div>
          <h1>{session.title}</h1>
          <p>{weekLabel(session.week)}{session.status === 'done' && ` · Done ${formatDay(session.date, 'short')}`}</p>
        </div>
        <button onClick={() => setFinishing(true)}>{session.status === 'active' ? 'Finish' : 'Options'}</button>
      </header>
      {session.kind === 'conditioning' ? <Circuit data={data} /> : <Lifting data={data} />}
      {finishing && <FinishSheet data={data} onClose={() => setFinishing(false)} />}
    </>
  )
}

function Lifting({ data }: { data: Data }) {
  const { session, exercises, sets, cardio } = data
  const isDone = (i: number) => i < exercises.length
    ? workSets(sets, exercises[i]).length >= exercises[i].target.sets
    : cardio.length > 0
  const steps = exercises.length + (session.cardioPlan ? 1 : 0)
  // Opens at the first unfinished exercise, so reopening the app lands where you left off.
  const [index, setIndex] = useState(() => {
    const i = Array.from({ length: steps }, (_, n) => n).findIndex((n) => !isDone(n))
    return i === -1 ? 0 : i
  })
  const goTo = (i: number) => { setIndex(i); window.scrollTo(0, 0) }
  const se = exercises[index]
  const next = index + 1 < steps
    ? { label: exercises[index + 1] ? getExercise(exercises[index + 1].exerciseId).name : session.cardioPlan!.label, onNext: () => goTo(index + 1) }
    : null

  return (
    <>
      <div className="steps" role="group" aria-label="Exercises">
        {Array.from({ length: steps }, (_, i) => (
          <button key={i} aria-pressed={i === index} className={isDone(i) ? 'done' : ''} onClick={() => goTo(i)}
            aria-label={exercises[i] ? getExercise(exercises[i].exerciseId).name : session.cardioPlan!.label}>
            {isDone(i) ? '✓' : exercises[i] ? i + 1 : '♥'}
          </button>
        ))}
      </div>
      {se
        ? <Lift key={`${se.id}-${se.exerciseId}`} data={data} se={se} next={next} />
        : <><main><CardioCard session={session} logged={cardio} /></main><div className="dock"><RestBar /></div></>}
    </>
  )
}

function Lift({ data, se, next }: { data: Data; se: SessionExercise; next: { label: string; onNext: () => void } | null }) {
  const { session, settings } = data
  const exercise = getExercise(se.exerciseId)
  const { target } = se
  const sets = data.sets.filter((s) => s.sessionExerciseId === se.id)
  const work = sets.filter((s) => s.kind === 'work')
  const last = useLiveQuery(() => lastPerformance(se.exerciseId, session.startedAt ?? 0), [se.exerciseId, session.startedAt])
  const [extra, setExtra] = useState<SetValues['kind'] | null>(null)
  const [editing, setEditing] = useState<SetRow | null>(null)
  const [swapping, setSwapping] = useState(false)
  const [guide, setGuide] = useState(false)
  if (!last) return null

  const suggestion = suggest(target, last)
  const previous = work.at(-1)
  const complete = work.length >= target.sets
  const kind = extra ?? 'work'

  const log = async (values: SetValues) => {
    unlockSound()
    const isFinalSet = values.kind === 'work' && work.length + 1 === target.sets
    const seconds = isFinalSet && target.technique === 'rest-pause' ? 15 : target.type === 'main' ? settings.restMain : settings.restOther
    const noRest = session.status === 'done' || (isFinalSet && target.technique === 'drop')
    await logSets([{ exercise: se, values }],
      noRest ? null : { seconds, label: seconds === 15 ? 'Then rest-pause reps' : 'Rest' }, session.finishedAt ?? undefined)
    setExtra(null)
  }

  return (
    <>
      <main className="lift">
        <h2 className="lift-name">{exercise.name}</h2>
        <p className="target"><b>{target.sets} × {formatTarget(target)}</b><span>{exercise.muscles.join(', ')}</span></p>
        {se.exerciseId !== se.plannedExerciseId && <p className="muted">Swapped from {getExercise(se.plannedExerciseId).name.toLowerCase()}</p>}
        {hasAnimation(se.exerciseId) && (
          <button className="figure-button" aria-label={`Open form guide for ${exercise.name}`} onClick={() => setGuide(true)}>
            <FormAnimation exerciseId={se.exerciseId} />
          </button>
        )}
        <dl className="history">
          <dt>Last time</dt><dd>{last.length ? last.filter((s) => s.kind !== 'warmup').map(describeSet).join(', ') : 'Nothing logged yet'}</dd>
          <dt>Try</dt><dd>{suggestion.weight === null ? (exercise.load === 'band' ? 'Band' : 'Bodyweight') : `${suggestion.weight} lb`}. {suggestion.reason}</dd>
        </dl>
        <SetList sets={sets} onEdit={setEditing} />
        <Cues exerciseId={se.exerciseId} />
        <NoteField label="Notes for this exercise" value={se.note} onSave={(n) => setExerciseNote(se.id, n)} />
        <button className="wide" onClick={() => setSwapping(true)}>Swap exercise</button>
      </main>
      <div className="dock">
        <RestBar />
        {complete && !extra ? (
          <div className="dock-body">
            {target.technique && !sets.some((s) => s.kind === target.technique) && (
              <button className="wide" onClick={() => setExtra(target.technique)}>
                {target.technique === 'rest-pause' ? 'Add rest-pause set after 15 sec' : 'Add drop set now, go lighter'}
              </button>
            )}
            {next && <button className="primary" onClick={next.onNext}>Next: {next.label}</button>}
            <button className="quiet" onClick={() => setExtra('work')}>Add another set</button>
          </div>
        ) : (
          <LogForm key={`${sets.length}-${kind}`} exerciseId={se.exerciseId} settings={settings} technique={target.technique}
            title={kind === 'work' ? `Set ${work.length + 1}${work.length < target.sets ? ` of ${target.sets}` : ''}` : kindName(kind)}
            initial={{ kind, weight: previous ? previous.weight : suggestion.weight, reps: suggestion.reps, rir: 2 }}
            onLog={log} onCancel={extra ? () => setExtra(null) : undefined} />
        )}
      </div>
      {editing && <EditSetSheet set={editing} settings={settings} onClose={() => setEditing(null)} />}
      {guide && <GuideSheet exerciseId={se.exerciseId} onClose={() => setGuide(false)} />}
      {swapping && <SwapSheet se={se} session={session} onClose={() => setSwapping(false)} />}
    </>
  )
}

function LogForm({ exerciseId, settings, technique, title, initial, onLog, onCancel }: {
  exerciseId: string; settings: Settings; technique: SessionExercise['target']['technique']; title: string
  initial: SetValues; onLog: (v: SetValues) => Promise<void>; onCancel?: () => void
}) {
  const [values, setValues] = useState(initial)
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true) // a fast double tap must not log twice
    try { await onLog(values) } finally { setBusy(false) }
  }
  return (
    <div className="dock-body">
      <SetEditor exercise={getExercise(exerciseId)} values={values} onChange={setValues} dumbbells={settings.dumbbells} technique={technique} />
      <button className="primary" disabled={busy || values.reps === 0} onClick={() => void submit()}>
        {values.kind === 'warmup' ? 'Log warm-up' : `Log ${title.toLowerCase()}`}
      </button>
      {onCancel && <button className="quiet" onClick={onCancel}>Cancel</button>}
    </div>
  )
}

function SetList({ sets, onEdit }: { sets: SetRow[]; onEdit: (s: SetRow) => void }) {
  let n = 0
  return (
    <div className="sets">
      {sets.map((s) => {
        const mark = s.kind === 'work' ? String(++n) : { warmup: 'W', 'rest-pause': 'RP', drop: 'D' }[s.kind]
        return (
          <button key={s.id} className="set-row" onClick={() => onEdit(s)}>
            <b>{mark}</b><span>{describeSet(s)}{s.rir !== null && <small> {s.rir === 4 ? '4+' : s.rir} left</small>}</span><em>Edit</em>
          </button>
        )
      })}
    </div>
  )
}

function EditSetSheet({ set, settings, onClose }: { set: SetRow; settings: Settings; onClose: () => void }) {
  const { kind, weight, reps, rir } = set
  const [values, setValues] = useState<SetValues>({ kind, weight, reps, rir })
  return (
    <Sheet title={getExercise(set.exerciseId).name} onClose={onClose}>
      <SetEditor exercise={getExercise(set.exerciseId)} values={values} onChange={setValues} dumbbells={settings.dumbbells} technique={null} />
      <button className="primary" disabled={values.reps === 0} onClick={() => void updateSet(set.id, values).then(onClose)}>Save set</button>
      <button className="danger" onClick={() => void deleteSet(set.id).then(onClose)}>Delete set</button>
    </Sheet>
  )
}

function Cues({ exerciseId }: { exerciseId: string }) {
  const e = getExercise(exerciseId)
  return (
    <dl className="cues">
      <dt>Set up</dt><dd>{e.setup}</dd>
      <dt>Move</dt><dd>{e.movement}</dd>
      <dt className="avoid">Avoid</dt><dd>{e.avoid}</dd>
    </dl>
  )
}

function GuideSheet({ exerciseId, onClose }: { exerciseId: string; onClose: () => void }) {
  return <Sheet title={getExercise(exerciseId).name} onClose={onClose}><Guide exerciseId={exerciseId} /></Sheet>
}

/** Exercises that aren't lifted up and lowered down. */
const RHYTHM: Record<string, [tempo: string, breathe: string]> = {
  plank: ['Hold still for the whole time', 'Slow and steady, never hold your breath'],
  'ball-twist': ['Slow and even, side to side', 'Out as you turn, in through the middle'],
}

function Guide({ exerciseId }: { exerciseId: string }) {
  const { muscles } = getExercise(exerciseId)
  const [tempo, breathe] = RHYTHM[exerciseId] ?? ['About 1 second up, 2–3 seconds down', 'Out on the effort, in on the way down']
  return (
    <>
      <FormAnimation exerciseId={exerciseId} controls />
      <Cues exerciseId={exerciseId} />
      <dl className="cues">
        <dt>Feel it</dt><dd>{muscles[0]}{muscles.length > 1 && `, helped by ${muscles.slice(1).join(' and ').toLowerCase()}`}</dd>
        <dt>Tempo</dt><dd>{tempo}</dd>
        <dt>Breathe</dt><dd>{breathe}</dd>
      </dl>
    </>
  )
}

/** Saves on every keystroke, so closing the app mid-sentence loses nothing. */
function NoteField({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => Promise<unknown> }) {
  const [text, setText] = useState(value)
  return (
    <label className="note-field">{label}
      <textarea rows={2} value={text} onChange={(e) => { setText(e.target.value); void onSave(e.target.value) }} />
    </label>
  )
}

function SwapSheet({ se, session, onClose }: { se: SessionExercise; session: Session; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const planned = getExercise(se.plannedExerciseId)
  const shared = (muscles: string[]) => muscles.filter((m) => planned.muscles.includes(m)).length + (muscles[0] === planned.muscles[0] ? 2 : 0)
  const options = [...EXERCISES.values()]
    .filter((e) => e.id !== se.exerciseId && `${e.name} ${e.muscles.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => shared(b.muscles) - shared(a.muscles))
  return (
    <Sheet title="Swap exercise" onClose={onClose}>
      <p className="muted">For this workout only. Closest matches are first.</p>
      <input className="search" type="search" placeholder="Search by name or muscle" aria-label="Search exercises" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="options">
        {options.map((e) => (
          <button key={e.id} onClick={() => void swapExercise(se, e.id, session).then(onClose)}>
            <span>{e.name}{e.id === planned.id && ' (planned)'}</span><em>{e.muscles.join(', ')}</em>
          </button>
        ))}
        {options.length === 0 && <p className="muted">No exercise matches that search.</p>}
      </div>
    </Sheet>
  )
}

function Circuit({ data }: { data: Data }) {
  const { session, exercises, sets, settings } = data
  const last = useLiveQuery(async () => {
    const entries = await Promise.all(exercises.map(async (e) => [e.id, await lastPerformance(e.exerciseId, session.startedAt ?? 0)] as const))
    return new Map(entries)
  }, [exercises.map((e) => e.exerciseId).join(), session.startedAt])
  const [changes, setChanges] = useState<Record<string, SetValues>>({})
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<SetRow | null>(null)
  const [swapping, setSwapping] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!last) return null

  const total = exercises[0]?.target.sets ?? 0
  const rounds = Math.max(0, ...exercises.map((e) => workSets(sets, e).length))
  const valuesFor = (se: SessionExercise): SetValues => {
    const changed = changes[`${se.id}-${se.exerciseId}`]
    if (changed) return changed
    const previous = workSets(sets, se).findLast((s) => s.exerciseId === se.exerciseId)
    const s = suggest(se.target, last.get(se.id) ?? [])
    return { kind: 'work', weight: previous ? previous.weight : s.weight, reps: previous?.reps ?? s.reps, rir: 2 }
  }
  const logRound = async () => {
    unlockSound()
    setBusy(true)
    try {
      const entries = exercises.map((exercise) => ({ exercise, values: valuesFor(exercise) })).filter((e) => e.values.reps > 0)
      const rest = session.status === 'done' || rounds + 1 >= total ? null : { seconds: 90, label: 'Rest between rounds' }
      await logSets(entries, rest, session.finishedAt ?? undefined)
    } finally { setBusy(false) }
  }
  const current = exercises.find((e) => e.id === open)

  return (
    <>
      <main>
        <h2 className="lift-name">Circuit</h2>
        <p className="target"><b>{total} rounds</b><span>90 sec rest between rounds</span></p>
        <div className="options circuit">
          {exercises.map((se) => {
            const e = getExercise(se.exerciseId)
            const v = valuesFor(se)
            return (
              <button key={se.id} onClick={() => setOpen(se.id)}>
                <span>{e.name}<small>{formatTarget(se.target)}</small></span>
                <em>{v.weight === null ? 'BW' : `${v.weight} lb`} × {v.reps}</em>
              </button>
            )
          })}
        </div>
        {Array.from({ length: rounds }, (_, i) => (
          <details key={i} className="round">
            <summary>Round {i + 1} logged</summary>
            {exercises.map((se) => {
              const s = workSets(sets, se)[i]
              return s && (
                <button key={s.id} className="set-row" onClick={() => setEditing(s)}>
                  <b>✓</b><span>{getExercise(s.exerciseId).name}<small> {describeSet(s)}</small></span><em>Edit</em>
                </button>
              )
            })}
          </details>
        ))}
        <CardioCard session={session} logged={data.cardio} />
      </main>
      <div className="dock">
        <RestBar />
        {rounds < total && (
          <div className="dock-body">
            <button className="primary" disabled={busy} onClick={() => void logRound()}>Log round {rounds + 1} of {total}</button>
          </div>
        )}
      </div>
      {current && !swapping && (
        <Sheet title={getExercise(current.exerciseId).name} onClose={() => setOpen(null)}>
          <SetEditor exercise={getExercise(current.exerciseId)} values={valuesFor(current)} dumbbells={settings.dumbbells} technique={null}
            onChange={(v) => setChanges((c) => ({ ...c, [`${current.id}-${current.exerciseId}`]: v }))} />
          <button className="primary" onClick={() => setOpen(null)}>Use for next round</button>
          <Guide exerciseId={current.exerciseId} />
          <NoteField label="Notes for this exercise" value={current.note} onSave={(n) => setExerciseNote(current.id, n)} />
          <button className="wide" onClick={() => setSwapping(true)}>Swap exercise</button>
        </Sheet>
      )}
      {current && swapping && <SwapSheet se={current} session={session} onClose={() => { setSwapping(false); setOpen(null) }} />}
      {editing && <EditSetSheet set={editing} settings={settings} onClose={() => setEditing(null)} />}
    </>
  )
}

function FinishSheet({ data, onClose }: { data: Data; onClose: () => void }) {
  const { session, exercises, sets, cardio } = data
  const [confirming, setConfirming] = useState(false)
  const planned = exercises.reduce((n, e) => n + e.target.sets, 0)
  const logged = sets.filter((s) => s.kind === 'work').length
  const active = session.status === 'active'
  const finish = async () => { await finishWorkout(session.id); go('today') }
  const remove = async () => { await deleteWorkout(session.id); go('today') }
  return (
    <Sheet title={active ? 'Finish workout' : 'Workout options'} onClose={onClose}>
      <p><b>{logged}</b> of {planned} sets logged{cardio.length > 0 && ', plus cardio'}.{active && logged < planned && ' Finishing early is fine; what you did still counts.'}</p>
      <NoteField label="Workout notes" value={session.note} onSave={(n) => setSessionNote(session.id, n)} />
      {active && <button className="primary" onClick={() => void finish()}>Finish workout</button>}
      {confirming ? (
        <div className="confirm">
          <p>Delete this workout and its {sets.length} logged sets?</p>
          <div className="row"><button onClick={() => setConfirming(false)}>Keep it</button><button className="danger" onClick={() => void remove()}>Delete</button></div>
        </div>
      ) : <button className="danger" onClick={() => setConfirming(true)}>Delete workout</button>}
    </Sheet>
  )
}
