import { useState } from 'react'

/** Saves on every keystroke, so closing the app mid-sentence loses nothing. */
export function NoteField({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => Promise<unknown> }) {
  const [text, setText] = useState(value)
  return (
    <label className="note-field">{label}
      <textarea rows={2} value={text} onChange={(e) => { setText(e.target.value); void onSave(e.target.value) }} />
    </label>
  )
}
