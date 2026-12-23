import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDb, type AppDb } from '../src/db/db'
import { syncOnce, waitingCount, type Remote } from '../src/sync/engine'
import { snake } from '../src/sync/tables'
import { ME, startServer, STRANGER, type Server } from './support/server'

let server: Server
let phone: AppDb
let laptop: AppDb
let n = 0
const remoteFor = (user: string): Remote => ({
  push: (table, rows) => server.upsert(user, snake(table), rows),
  pull: (table, rev, limit) => server.after(user, snake(table), rev, limit),
})
const sync = (db: AppDb) => syncOnce(db, remoteFor(ME))
const newSet = (id: string, reps = 10, updatedAt = Date.now()) => ({
  id, sessionId: 's', sessionExerciseId: 'se', exerciseId: 'flat-press', kind: 'work' as const,
  weight: 22.5, reps, rir: null, loggedAt: 5, deleted: false, updatedAt,
})
const strip = (rows: object[]) => rows.map((r) => ({ ...r, dirty: 0 }))

beforeEach(async () => {
  server = await startServer()
  phone = openDb(`phone${++n}`)
  laptop = openDb(`laptop${n}`)
})

it('a fresh device has nothing to upload', async () => {
  expect(await phone.programExercises.count()).toBe(29)
  expect(await waitingCount(phone)).toBe(0)
})

it('a set logged offline appears once on the other device, exactly the same', async () => {
  await phone.sets.add(newSet('a'))
  await phone.sessions.add({ id: 's', slot: 'w1-d0', week: 1, date: '2026-12-28', title: 'Chest', kind: 'lifting', status: 'active', startedAt: 1, finishedAt: null, note: '', cardioPlan: { kind: 'walk', label: 'Walk', minutes: 20 }, deleted: false, updatedAt: 7 })
  await phone.guides.add({ id: 'plank', cues: 'Squeeze', deleted: false, updatedAt: 7, painful: true, video: { id: '3QZlgJ40LfU', start: 1, end: null } })
  await phone.settings.update('me', { restMain: 90, updatedAt: 8 })
  expect(await waitingCount(phone)).toBe(4)
  await sync(phone); await sync(phone)
  await sync(laptop); await sync(laptop)
  expect(await waitingCount(phone)).toBe(0)
  expect(await waitingCount(laptop)).toBe(0) // receiving a row must not send it back
  for (const t of ['sets', 'sessions', 'guides', 'settings'] as const) {
    expect(await laptop.table(t).toArray(), t).toEqual(strip(await phone.table(t).toArray()))
  }
})

it('a retry after a lost reply makes no copy', async () => {
  await phone.sets.add(newSet('a'))
  const real = remoteFor(ME)
  await expect(syncOnce(phone, { ...real, push: async (t, r) => { await real.push(t, r); throw new Error('signal lost') } })).rejects.toThrow('signal lost')
  expect(await waitingCount(phone)).toBe(1)
  await sync(phone); await sync(laptop)
  expect(await laptop.sets.count()).toBe(1)
})

describe('the same set edited on both devices', () => {
  beforeEach(async () => { await phone.sets.add(newSet('a', 10, 100)); await sync(phone); await sync(laptop) })

  it.each([['phone first', true], ['laptop first', false]])('keeps the latest edit, %s to reconnect', async (_, phoneFirst) => {
    await phone.sets.update('a', { reps: 11, updatedAt: 200 })
    await laptop.sets.update('a', { reps: 12, updatedAt: 300 })
    for (const d of phoneFirst ? [phone, laptop, phone] : [laptop, phone, laptop]) await sync(d)
    expect([(await phone.sets.get('a'))?.reps, (await laptop.sets.get('a'))?.reps]).toEqual([12, 12])
    expect([await waitingCount(phone), await waitingCount(laptop)]).toEqual([0, 0])
  })
  it('a deletion reaches the other device', async () => {
    await laptop.sets.update('a', { deleted: true, updatedAt: 200 })
    await sync(laptop); await sync(phone)
    expect((await phone.sets.get('a'))?.deleted).toBe(true)
  })
  it('my later edit counts even if the other device’s clock is ahead', async () => {
    await laptop.sets.update('a', { reps: 12, updatedAt: 900_000 })
    await sync(laptop); await sync(phone)
    await phone.sets.update('a', { reps: 13, updatedAt: 500 })
    await sync(phone); await sync(laptop)
    expect((await laptop.sets.get('a'))?.reps).toBe(13)
  })
  it('an edit made during an upload is not lost', async () => {
    await phone.sets.update('a', { reps: 11, updatedAt: 200 })
    const real = remoteFor(ME)
    await syncOnce(phone, { ...real, push: async (t, r) => { await real.push(t, r); if (t === 'sets') await phone.sets.update('a', { reps: 15, updatedAt: 250 }) } })
    expect((await phone.sets.get('a'))?.reps).toBe(15)
    expect(await waitingCount(phone)).toBe(1)
    await sync(phone); await sync(laptop)
    expect((await laptop.sets.get('a'))?.reps).toBe(15)
  })
})

it('moves more than one page, and picks up where it stopped', async () => {
  await phone.sets.bulkAdd(Array.from({ length: 1203 }, (_, i) => newSet(`s${i}`)))
  await sync(phone)
  const real = remoteFor(ME)
  let pages = 0
  await expect(syncOnce(laptop, { ...real, pull: async (t, r, l) => { if (t === 'sets' && ++pages === 3) throw new Error('signal lost'); return real.pull(t, r, l) } })).rejects.toThrow()
  expect(await laptop.sets.count()).toBe(1000)
  await sync(laptop)
  expect(await laptop.sets.count()).toBe(1203)
})

it('another login receives none of it', async () => {
  await phone.sets.add(newSet('a')); await sync(phone)
  await syncOnce(laptop, remoteFor(STRANGER))
  expect(await laptop.sets.count()).toBe(0)
})

it('updating the app marks earlier workouts for upload, but not the untouched program', async () => {
  const old = new Dexie(`old${n}`)
  old.version(2).stores({ settings: 'id', programDays: 'id', programExercises: 'id, dayId', sessions: 'id, slot, date, status', sessionExercises: 'id, sessionId', sets: 'id, sessionId, sessionExerciseId, exerciseId', cardio: 'id, sessionId, date', local: 'key', guides: 'id' })
  await old.table('sets').add(newSet('old', 9, 123))
  await old.table('programDays').add({ id: 'day-0', updatedAt: 0 })
  old.close()
  const now = openDb(`old${n}`)
  expect(await now.sets.get('old')).toEqual({ ...newSet('old', 9, 123), dirty: 1 })
  expect(await now.programDays.get('day-0')).toEqual({ id: 'day-0', updatedAt: 0, dirty: 0 })
  expect(await waitingCount(now)).toBe(1)
})
