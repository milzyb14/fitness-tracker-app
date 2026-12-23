import type { SetValues } from '../db/actions'
import type { SetKind } from '../db/db'
import { stepWeight } from '../lib/suggest'
import type { Exercise, Technique } from '../program/types'
import { NumberField } from './NumberField'

const KIND_NAMES: Record<SetKind, string> = { work: 'Working', warmup: 'Warm-up', 'rest-pause': 'Rest-pause', drop: 'Drop set' }
export const kindName = (k: SetKind) => KIND_NAMES[k]

export function weightLabel(e: Exercise): string {
  if (e.load === 'band' || e.load === 'bodyweight') return 'Added lb'
  if (e.load === 'ball') return 'Ball lb'
  return e.single ? 'lb, one dumbbell' : 'lb each'
}

interface Props {
  exercise: Exercise
  values: SetValues
  onChange: (v: SetValues) => void
  dumbbells: number[]
  technique: Technique | null
}

export function SetEditor({ exercise, values, onChange, dumbbells, technique }: Props) {
  const patch = (p: Partial<SetValues>) => onChange({ ...values, ...p })
  const sec = exercise.unit === 'sec'
  const canBeEmpty = exercise.load === 'bodyweight' || exercise.load === 'band'
  const kinds: SetKind[] = ['work', 'warmup', ...(technique ? [technique] : [])]
  if (!kinds.includes(values.kind)) kinds.push(values.kind)
  return (
    <div className="set-editor">
      <div className="chips" role="group" aria-label="Set type">
        {kinds.map((k) => (
          <button key={k} aria-pressed={values.kind === k} onClick={() => patch({ kind: k })}>{kindName(k)}</button>
        ))}
      </div>
      <div className="pair">
        <NumberField label={weightLabel(exercise)} value={values.weight} allowEmpty={canBeEmpty}
          emptyText={exercise.load === 'band' ? 'Band' : canBeEmpty ? 'BW' : ''} onChange={(weight) => patch({ weight })}
          step={(dir) => exercise.load === 'ball'
            ? Math.max(2, (values.weight ?? 0) + dir * 2)
            : stepWeight(values.weight, dir, dumbbells, canBeEmpty)} />
        <NumberField label={sec ? 'Seconds' : exercise.perSide ? 'Reps per side' : 'Reps'} value={values.reps}
          onChange={(n) => patch({ reps: Math.round(n ?? 0) })}
          step={(dir) => Math.max(0, values.reps + dir * (sec ? 5 : 1))} />
      </div>
      {!sec && (
        <div className="chips rir" role="group" aria-label="Reps in reserve">
          <span title="How many more reps you could have done">Reps left</span>
          {[0, 1, 2, 3, 4].map((n) => (
            <button key={n} aria-pressed={values.rir === n} onClick={() => patch({ rir: n })}>{n === 4 ? '4+' : n}</button>
          ))}
        </div>
      )}
    </div>
  )
}
