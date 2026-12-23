import 'fake-indexeddb/auto'
import { existsSync, readdirSync } from 'node:fs'
import Dexie from 'dexie'
import { expect, it } from 'vitest'
import { saveCues } from '../src/db/actions'
import { db } from '../src/db/db'
import { EXERCISES, searchExercises } from '../src/program/exercises'
import { photosFor } from '../src/program/photos'

it('every photo exists, none is unused, and the four custom exercises have none', () => {
  const used = [...EXERCISES.values()].flatMap((e) => photosFor(e).items.map((p) => p.src))
  for (const src of used) expect(existsSync(`public${src}`), src).toBe(true)
  expect(readdirSync('public/photos')).toHaveLength(used.length)
  const without = [...EXERCISES.values()].filter((e) => !photosFor(e).items.length).map((e) => e.id)
  expect(without).toEqual(['single-leg-calf-raise', 'band-row', 'squat-to-press', 'seated-calf-raise'])
})

it('searches by name or muscle', () => {
  expect(searchExercises('')).toHaveLength(29)
  expect(searchExercises(' CURL ').map((e) => e.id)).toEqual(['standing-curl', 'incline-curl', 'ball-leg-curl'])
  expect(searchExercises('calves').map((e) => e.id)).toEqual(['single-leg-calf-raise', 'seated-calf-raise'])
  expect(searchExercises('zzz')).toEqual([])
})

it('updating the app keeps workouts saved by the previous version', async () => {
  const old = new Dexie('fitness-tracker')
  old.version(1).stores({
    settings: 'id', programDays: 'id', programExercises: 'id, dayId', sessions: 'id, slot, date, status',
    sessionExercises: 'id, sessionId', sets: 'id, sessionId, sessionExerciseId, exerciseId', cardio: 'id, sessionId, date', local: 'key',
  })
  await old.table('sets').add({ id: 'old-set', exerciseId: 'flat-press', weight: 25, reps: 13 })
  old.close()
  await db.open()
  expect(await db.sets.get('old-set')).toMatchObject({ weight: 25, reps: 13 })
  await saveCues('flat-press', 'Squeeze the bench')
  await saveCues('flat-press', 'Squeeze the bench hard')
  expect(await db.guides.toArray()).toMatchObject([{ id: 'flat-press', cues: 'Squeeze the bench hard', deleted: false }])
})
