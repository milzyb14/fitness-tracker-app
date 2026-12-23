import { beforeAll, describe, expect, it } from 'vitest'
import { snake, TABLES, TABLE_NAMES, type RemoteRow } from '../src/sync/tables'
import { ME, startServer, STRANGER, type Server } from './support/server'

let server: Server
const SAMPLE: Record<string, RemoteRow> = {
  settings: { id: 'x', start_date: '2026-12-28', dumbbells: [5], rest_main: 1, rest_other: 1, updated_at: 10 },
  program_days: { id: 'x', weekday: 0, title: 't', kind: 'lifting', cardio: null, updated_at: 10 },
  program_exercises: { id: 'x', day_id: 'd', order: 0, exercise_id: 'e', type: 'main', sets: 3, start_weight: 25, fixed_reps: null, updated_at: 10 },
  sessions: { id: 'x', slot: 'w1-d0', week: 1, date: '2026-12-28', title: 't', kind: 'lifting', status: 'done', started_at: 1, finished_at: 2, note: '', cardio_plan: null, deleted: false, updated_at: 10 },
  session_exercises: { id: 'x', session_id: 's', order: 0, exercise_id: 'e', target: {}, planned_exercise_id: 'e', planned: {}, note: '', deleted: false, updated_at: 10 },
  sets: { id: 'x', session_id: 's', session_exercise_id: 'se', exercise_id: 'e', kind: 'work', weight: 22.5, reps: 10, rir: 2, logged_at: 1, deleted: false, updated_at: 10 },
  cardio: { id: 'x', session_id: 's', date: '2026-12-28', type: 'walk', minutes: 17.5, speed: 3, incline: 5, distance: null, effort: 5, intervals: null, deleted: false, updated_at: 10 },
  guides: { id: 'x', cues: 'c', video: null, painful: null, deleted: false, updated_at: 10 },
}
const tables = TABLE_NAMES.map(snake)

beforeAll(async () => {
  server = await startServer()
  for (const t of tables) await server.upsert(ME, t, [SAMPLE[t]])
})

it('the app sends exactly the columns the database has', async () => {
  for (const t of TABLE_NAMES) {
    const { rows } = await server.pg.query<{ c: string }>("select column_name c from information_schema.columns where table_schema = 'public' and table_name = $1", [snake(t)])
    expect(rows.map((r) => r.c).sort(), t).toEqual([...TABLES[t].map(snake), 'rev', 'user_id'].sort())
  }
  const { rows } = await server.pg.query("select 1 from pg_tables where schemaname = 'public'")
  expect(rows).toHaveLength(tables.length) // a new table can't be forgotten here
})

describe.each(tables)('%s', (t) => {
  it('gives me my row back', async () => expect(await server.after(ME, t, 0, 10)).toMatchObject([SAMPLE[t]]))

  it('shows another login nothing, and lets it change nothing', async () => {
    expect(await server.as(STRANGER, `select * from ${t}`)).toEqual([])
    expect(await server.as(STRANGER, `update ${t} set updated_at = 999 returning id`)).toEqual([])
    await expect(server.as(STRANGER, `update ${t} set user_id = '${STRANGER}'`)).resolves.toEqual([])
    expect(await server.after(ME, t, 0, 10)).toMatchObject([SAMPLE[t]])
  })

  it('stops another login writing a row in my name, or handing one to me', async () => {
    await expect(server.upsert(STRANGER, t, [{ ...SAMPLE[t], id: 'planted', user_id: ME }])).rejects.toThrow(/row-level security/)
    await server.upsert(STRANGER, t, [{ ...SAMPLE[t], updated_at: 99 }]) // same id, but it is their own row
    await expect(server.as(STRANGER, `update ${t} set user_id = '${ME}', id = 'moved', updated_at = 100`)).rejects.toThrow(/row-level security/)
    expect(await server.after(ME, t, 0, 10)).toMatchObject([SAMPLE[t]])
  })

  it('refuses anyone not signed in, and refuses real deletes', async () => {
    await expect(server.as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/)
    await expect(server.upsert(null, t, [SAMPLE[t]])).rejects.toThrow(/permission denied/)
    await expect(server.as(ME, `delete from ${t}`)).rejects.toThrow(/permission denied/)
    await expect(server.as(ME, `truncate ${t}`)).rejects.toThrow(/permission denied/)
  })

  it('keeps the latest edit, whatever order they arrive in', async () => {
    const stamp = async () => (await server.after(ME, t, 0, 10)).map((r) => [r.updated_at, r.rev])
    const before = await stamp()
    await server.upsert(ME, t, [{ ...SAMPLE[t], updated_at: 5 }])
    await server.upsert(ME, t, [{ ...SAMPLE[t], updated_at: 10 }]) // a retried upload changes nothing
    expect(await stamp()).toEqual(before)
    await server.upsert(ME, t, [{ ...SAMPLE[t], updated_at: 20, rev: 1 }] as never)
    const [[at, rev]] = await stamp()
    expect(at).toBe(20)
    expect(rev).toBeGreaterThan(before[0][1] as number) // the database numbers changes, not the device
  })
})
