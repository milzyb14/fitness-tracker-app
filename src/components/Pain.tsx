import { setPainful } from '../db/actions'

export function PainButton({ exerciseId }: { exerciseId: string }) {
  return <button onClick={() => void setPainful(exerciseId, true)}>This is painful</button>
}

/** Stays until I say it no longer hurts, in this workout and later ones. */
export function PainNote({ exerciseId, onSwap }: { exerciseId: string; onSwap: () => void }) {
  return (
    <div className="pain" role="note">
      <p><b>Marked as painful.</b> Stop if the pain is sharp or continues.</p>
      <div className="row">
        <button onClick={onSwap}>Swap exercise</button>
        <button onClick={() => void setPainful(exerciseId, false)}>No longer hurts</button>
      </div>
    </div>
  )
}
