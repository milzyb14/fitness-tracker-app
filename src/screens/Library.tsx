import { useState } from 'react'
import { GuideSheet } from '../components/Guide'
import { go } from '../lib/hooks'
import { EXERCISES, searchExercises } from '../program/exercises'

/** The open guide is in the URL, so the phone's back button closes it. */
export function Library({ openId }: { openId?: string }) {
  const [query, setQuery] = useState('')
  const found = searchExercises(query)
  return (
    <main>
      <header className="page-head"><h1>Exercises</h1></header>
      <input className="search" type="search" placeholder="Name or muscle" aria-label="Search exercises" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="options">
        {found.map((e) => (
          <button key={e.id} onClick={() => go(`library/${e.id}`)}><span>{e.name}</span><em>{e.muscles.join(', ')}</em></button>
        ))}
        {found.length === 0 && <p className="muted">No exercise matches that search.</p>}
      </div>
      {openId && EXERCISES.has(openId) && <GuideSheet key={openId} exerciseId={openId} onClose={() => go('library')} />}
    </main>
  )
}
