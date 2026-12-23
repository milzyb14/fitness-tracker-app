import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { db } from '../db/db'
import { useNow } from '../lib/hooks'
import { hasSyncedBefore, signIn, signOut, syncNow, useSyncStatus } from '../sync/client'
import { waitingCount } from '../sync/engine'

function ago(then: number, now: number): string {
  const min = Math.floor((now - then) / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  return new Date(then).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function SignedOutBanner() {
  const { state } = useSyncStatus()
  if (state !== 'signed-out' || !hasSyncedBefore()) return null
  return <div className="banner">You’re signed out, so nothing is syncing.<a className="button" href="#/settings">Sign in</a></div>
}

export function SyncCard() {
  const status = useSyncStatus()
  const now = useNow(30_000)
  const waiting = useLiveQuery(() => waitingCount(db)) ?? 0
  const { state, email, lastSync, message } = status
  const left = `${waiting} ${waiting === 1 ? 'change' : 'changes'} waiting to upload.`
  return (
    <section className="card" aria-label="Sync">
      <h2>Sync</h2>
      {state === 'not-set-up' && <p className="muted">Sync isn’t connected yet. Everything is saved on this device only.</p>}
      {state === 'signed-out' && <SignIn message={message} />}
      {email && (
        <>
          <p role="status">
            {state === 'syncing' || state === 'loading' ? 'Syncing…'
              : state === 'offline' ? 'Offline. Your workouts are saved here and will upload when you reconnect.'
              : state === 'error' ? `Sync didn’t finish: ${message}`
              : waiting ? left : 'Everything is synced.'}
          </p>
          <p className="muted">{email}{lastSync !== null && ` · Last synced ${ago(lastSync, now)}`}{waiting > 0 && (state === 'offline' || state === 'error') && ` · ${left}`}</p>
          <div className="row">
            <button disabled={state === 'syncing'} onClick={() => void syncNow()}>Sync now</button>
            <button onClick={() => void signOut()}>Sign out</button>
          </div>
        </>
      )}
    </section>
  )
}

function SignIn({ message }: { message: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try { setError((await signIn(email.trim(), password)) ?? '') } finally { setBusy(false) }
  }
  return (
    <form className="stack" onSubmit={(e) => void submit(e)}>
      <p className="muted">Sign in to keep your phone and computer matched. Workouts already on this device are kept and uploaded.</p>
      <label className="field">Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="field">Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {(error || message) && <p className="banner error" role="alert">{error || message}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  )
}
