import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { NumberField } from '../components/NumberField'
import { SyncCard } from '../components/SyncCard'
import { saveSettings } from '../db/actions'
import { db, type Settings } from '../db/db'
import { addDays, daysBetween, formatDay, weekdayOf } from '../lib/dates'
import { PROGRAM_WEEKS } from '../program/schedule'

export function SettingsScreen() {
  const settings = useLiveQuery(() => db.settings.get('me'))
  if (!settings) return null
  return (
    <main>
      <header className="page-head"><h1>Settings</h1></header>
      <SyncCard />
      <StartDate settings={settings} />
      <Dumbbells settings={settings} />
      <section className="card">
        <h2>Rest timer</h2>
        <div className="pair">
          <NumberField label="Main lifts, sec" value={settings.restMain} onChange={(n) => void saveSettings({ restMain: n ?? 0 })}
            step={(d) => Math.max(0, settings.restMain + d * 15)} />
          <NumberField label="Others, sec" value={settings.restOther} onChange={(n) => void saveSettings({ restOther: n ?? 0 })}
            step={(d) => Math.max(0, settings.restOther + d * 15)} />
        </div>
      </section>
    </main>
  )
}

function StartDate({ settings }: { settings: Settings }) {
  const [draft, setDraft] = useState(settings.startDate)
  const monday = draft && weekdayOf(draft) === 0
  const changed = draft !== settings.startDate
  const save = () => {
    const shift = daysBetween(settings.startDate, draft)
    return saveSettings({ startDate: draft }, (d) => addDays(d, shift))
  }
  return (
    <section className="card">
      <h2>Program start</h2>
      <label className="field">Start date, a Monday<input type="date" value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
      {monday
        ? <p className="muted">Runs {formatDay(draft, 'short')} to {formatDay(addDays(draft, PROGRAM_WEEKS * 7 - 1), 'short')}. Finished workouts stay on the day you did them.</p>
        : <p className="warn">Pick a Monday, because program weeks start on Monday.</p>}
      {changed && monday && <button className="primary" onClick={() => void save()}>Shift program</button>}
    </section>
  )
}

function Dumbbells({ settings }: { settings: Settings }) {
  const [adding, setAdding] = useState<number | null>(null)
  const list = settings.dumbbells
  const add = async () => {
    if (!adding) return
    await saveSettings({ dumbbells: [...new Set([...list, adding])].sort((a, b) => a - b) })
    setAdding(null)
  }
  return (
    <section className="card">
      <h2>Dumbbells at your gym</h2>
      <p className="muted">The − and + buttons step through this list. Tap a weight to remove it.</p>
      <div className="weights">
        {list.map((w) => (
          <button key={w} aria-label={`Remove ${w} lb`} disabled={list.length === 1} onClick={() => void saveSettings({ dumbbells: list.filter((x) => x !== w) })}>{w}</button>
        ))}
      </div>
      <div className="add-weight">
        <NumberField label="Add a weight, lb" value={adding} allowEmpty onChange={setAdding} />
        <button disabled={!adding} onClick={() => void add()}>Add</button>
      </div>
    </section>
  )
}
