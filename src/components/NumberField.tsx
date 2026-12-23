import { useState } from 'react'

interface Props {
  label: string
  value: number | null
  onChange: (v: number | null) => void
  /** Shown when the value is null, such as BW */
  emptyText?: string
  allowEmpty?: boolean
  step?: (dir: 1 | -1) => number | null
}

/** Big − / + buttons around a number. Tapping the number opens the phone's number keypad. */
export function NumberField({ label, value, onChange, emptyText = '', allowEmpty = false, step }: Props) {
  // While typing, keep the raw text so "12." isn't rewritten to "12" mid-entry.
  const [draft, setDraft] = useState<string | null>(null)
  const type = (text: string) => {
    if (!/^\d*[.,]?\d*$/.test(text)) return
    setDraft(text)
    const n = parseFloat(text.replace(',', '.'))
    if (!Number.isNaN(n)) onChange(n)
    else if (allowEmpty) onChange(null)
  }
  const bump = (dir: 1 | -1) => {
    setDraft(null)
    if (step) onChange(step(dir))
  }
  return (
    <div className="number">
      <span className="number-label">{label}</span>
      <div className="number-row">
        {step && <button aria-label={`Less ${label}`} onClick={() => bump(-1)}>−</button>}
        <input aria-label={label} inputMode="decimal" autoComplete="off" placeholder={emptyText}
          value={draft ?? (value === null ? '' : String(value))}
          onFocus={(e) => e.target.select()} onChange={(e) => type(e.target.value)} onBlur={() => setDraft(null)} />
        {step && <button aria-label={`More ${label}`} onClick={() => bump(1)}>+</button>}
      </div>
    </div>
  )
}
