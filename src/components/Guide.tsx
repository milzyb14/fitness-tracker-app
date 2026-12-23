import { useLiveQuery } from 'dexie-react-hooks'
import { saveCues } from '../db/actions'
import { db } from '../db/db'
import { getExercise } from '../program/exercises'
import { photosFor } from '../program/photos'
import { FormAnimation } from './FormAnimation'
import { NoteField } from './NoteField'
import { Sheet } from './Sheet'

export function Cues({ exerciseId }: { exerciseId: string }) {
  const e = getExercise(exerciseId)
  return (
    <dl className="cues">
      <dt>Set up</dt><dd>{e.setup}</dd>
      <dt>Move</dt><dd>{e.movement}</dd>
      <dt className="avoid">Avoid</dt><dd>{e.avoid}</dd>
    </dl>
  )
}

export function GuideSheet({ exerciseId, onClose }: { exerciseId: string; onClose: () => void }) {
  return <Sheet title={getExercise(exerciseId).name} onClose={onClose}><Guide exerciseId={exerciseId} /></Sheet>
}

/** Exercises that aren't lifted up and lowered down. */
const RHYTHM: Record<string, [tempo: string, breathe: string]> = {
  plank: ['Hold still for the whole time', 'Slow and steady, never hold your breath'],
  'ball-twist': ['Slow and even, side to side', 'Out as you turn, in through the middle'],
}

export function Guide({ exerciseId }: { exerciseId: string }) {
  const { name, muscles } = getExercise(exerciseId)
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
      <Photos exerciseId={exerciseId} />
      <MyCues exerciseId={exerciseId} />
      <a className="button wide" target="_blank" rel="noopener noreferrer"
        href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} proper form`)}`}>Search YouTube for form videos</a>
    </>
  )
}

function Photos({ exerciseId }: { exerciseId: string }) {
  const exercise = getExercise(exerciseId)
  const { items, note } = photosFor(exercise)
  if (!items.length) return null
  return (
    <div className="photos">
      {items.map(({ src, caption }) => (
        <figure key={src}><img src={src} alt={`${exercise.name}: ${caption.toLowerCase()}`} /><figcaption>{caption}</figcaption></figure>
      ))}
      {note && <p className="muted">{note}</p>}
    </div>
  )
}

function MyCues({ exerciseId }: { exerciseId: string }) {
  // null while loading, so the box never starts empty and then overwrites what was saved.
  const saved = useLiveQuery(async () => (await db.guides.get(exerciseId))?.cues ?? '', [exerciseId], null)
  return saved === null ? null : <NoteField key={exerciseId} label="My cues" value={saved} onSave={(v) => saveCues(exerciseId, v)} />
}
