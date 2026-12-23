import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import type { RemoteRow } from '../../src/sync/tables.ts'

/** The few parts of Supabase that schema.sql relies on: its roles, its users table and auth.uid(). */
const SUPABASE = `
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  -- Older projects hand every new table to everyone, so the schema has to take that back.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;`

export const ME = '00000000-0000-0000-0000-000000000001'
export const STRANGER = '00000000-0000-0000-0000-000000000002'

/** A real Postgres running schema.sql, inside the test. */
export async function startServer() {
  const pg = await PGlite.create()
  await pg.exec(SUPABASE)
  await pg.exec(readFileSync('supabase/schema.sql', 'utf8'))
  await pg.query('insert into auth.users values ($1), ($2)', [ME, STRANGER])

  /** Runs SQL the way Supabase's API does: as a role, for one login. Null is somebody not signed in. */
  const as = <T = RemoteRow>(user: string | null, sql: string, params: unknown[] = []) => pg.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user ?? ''])
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
    return (await tx.query<T>(sql, params)).rows
  })

  const name = (s: string) => {
    if (!/^[a-z_]+$/.test(s)) throw new Error(`Unexpected name ${s}`)
    return `"${s}"`
  }
  return {
    pg,
    as,
    async upsert(user: string | null, table: string, rows: RemoteRow[]) {
      const cols = Object.keys(rows[0]).map(name)
      await as(user, `insert into public.${name(table)} (${cols}) select ${cols} from jsonb_populate_recordset(null::public.${name(table)}, $1::jsonb)
        on conflict (user_id, id) do update set ${cols.map((c) => `${c} = excluded.${c}`)}`, [JSON.stringify(rows)])
    },
    /** Rows as JSON, exactly as the API would send them. */
    async after(user: string | null, table: string, rev: number, limit: number): Promise<RemoteRow[]> {
      const rows = await as<{ r: RemoteRow }>(user, `select to_jsonb(t) r from public.${name(table)} t where rev > $1 order by rev limit $2`, [rev, limit])
      return rows.map((x) => x.r)
    },
  }
}
export type Server = Awaited<ReturnType<typeof startServer>>
