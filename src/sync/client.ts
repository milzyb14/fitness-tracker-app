import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { db, edits } from '../db/db'
import { syncOnce, Unreachable, type Remote } from './engine'
import { snake } from './tables'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
const SESSION = 'sync-session'
const supabase: SupabaseClient | null = url && key ? createClient(url, key, {
  auth: { detectSessionInUrl: false, storageKey: SESSION },
  // Sync retries by itself. The library's own retries would show "Syncing" for a minute with no signal.
  db: { retry: false, timeout: 20_000 },
}) : null

/** The login saved on this device. It is still mine when it needs renewing and there is no signal to do that. */
function savedEmail(): string | null {
  try { return (JSON.parse(localStorage.getItem(SESSION) ?? 'null') as { user?: { email?: string } } | null)?.user?.email ?? null } catch { return null }
}

export interface SyncStatus {
  state: 'not-set-up' | 'loading' | 'signed-out' | 'syncing' | 'synced' | 'offline' | 'error'
  email: string | null
  lastSync: number | null
  message: string
}

const OWNER = 'sync-owner'
const LAST = 'sync-last'
let status: SyncStatus = {
  state: supabase ? 'loading' : 'not-set-up', email: supabase && savedEmail(), message: '',
  lastSync: Number(localStorage.getItem(LAST)) || null,
}
const listeners = new Set<() => void>()
const set = (change: Partial<SyncStatus>) => { status = { ...status, ...change }; listeners.forEach((l) => l()) }
export const useSyncStatus = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => status)
/** True once this device has synced for somebody. */
export const hasSyncedBefore = () => localStorage.getItem(OWNER) !== null

function check(error: { message: string } | null, http: number): void {
  if (!error) return
  throw http === 0 || http >= 500 ? new Unreachable(error.message) : new Error(error.message)
}

const remote: Remote = {
  async push(table, rows) {
    const { error, status: http } = await supabase!.from(snake(table)).upsert(rows, { onConflict: 'user_id,id' })
    check(error, http)
  },
  async pull(table, rev, limit) {
    const { data, error, status: http } = await supabase!.from(snake(table)).select('*').gt('rev', rev).order('rev').limit(limit)
    check(error, http)
    return data ?? []
  },
}

let running = false
let again = false
export async function syncNow(): Promise<void> {
  if (!supabase || !status.email) return
  if (running) { again = true; return }
  running = true
  set({ state: 'syncing', message: '' })
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) throw new Unreachable('The login could not be renewed')
    if (session.user.id !== localStorage.getItem(OWNER)) return
    await syncOnce(db, remote)
    const now = Date.now()
    localStorage.setItem(LAST, String(now))
    if (status.email) set({ state: 'synced', lastSync: now })
  } catch (e) {
    if (status.email) set(e instanceof Unreachable || !navigator.onLine ? { state: 'offline' } : { state: 'error', message: (e as Error).message })
  } finally { running = false }
  if (again) { again = false; void syncNow() }
}

/** Syncs on opening, a moment after each save, on reconnecting, on returning to the app, and every minute. */
export function startSync(): () => void {
  if (!supabase) return () => {}
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    const user = session?.user
    if (!user) {
      const email = event === 'INITIAL_SESSION' ? savedEmail() : null
      return set(email ? { state: 'offline', email } : { state: 'signed-out', email: null })
    }
    const owner = localStorage.getItem(OWNER)
    // Uploading one person's workouts into another person's account could not be undone.
    if (owner && owner !== user.id) {
      set({ message: 'This device already holds another account’s workouts, so it can’t sync with this one.' })
      setTimeout(() => void supabase.auth.signOut({ scope: 'local' }), 0)
      return
    }
    localStorage.setItem(OWNER, user.id)
    set({ email: user.email ?? 'your account', message: '' })
    setTimeout(() => void syncNow(), 0) // supabase-js must finish this callback first
  })
  let soon: ReturnType<typeof setTimeout>
  const onEdit = () => { clearTimeout(soon); soon = setTimeout(() => void syncNow(), 1500) }
  const now = () => void syncNow()
  const minute = setInterval(() => { if (document.visibilityState === 'visible') now() }, 60_000)
  edits.addEventListener('edit', onEdit)
  window.addEventListener('online', now)
  document.addEventListener('visibilitychange', now)
  return () => {
    subscription.unsubscribe()
    clearTimeout(soon)
    clearInterval(minute)
    edits.removeEventListener('edit', onEdit)
    window.removeEventListener('online', now)
    document.removeEventListener('visibilitychange', now)
  }
}

/** Returns what went wrong, or null. */
export async function signIn(email: string, password: string): Promise<string | null> {
  set({ message: '' })
  const { error } = await supabase!.auth.signInWithPassword({ email, password })
  if (!error) return null
  if (error.code === 'invalid_credentials') return 'That email or password isn’t right.'
  return error.status ? error.message : 'Can’t reach the server. Check your connection and try again.'
}

/** Only this device; the other one stays signed in. Workouts stay here. */
export const signOut = () => supabase!.auth.signOut({ scope: 'local' })
