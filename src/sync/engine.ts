import type { AppDb } from '../db/db'
import { TABLE_NAMES, toLocal, toRemote, type LocalRow, type RemoteRow, type TableName } from './tables'

/** The two things sync needs from the server, so tests can use a different one. */
export interface Remote {
  /** Adds or updates rows. The server itself ignores any that aren't newer than what it has. */
  push(table: TableName, rows: RemoteRow[]): Promise<void>
  /** Rows changed after `rev`, in order, at most `limit`. */
  pull(table: TableName, rev: number, limit: number): Promise<RemoteRow[]>
}

/** The server couldn't be reached at all, so this is about the connection and not the data. */
export class Unreachable extends Error {}

const PAGE = 500

/** Sends unsent rows, then fetches what changed elsewhere. Safe to stop anywhere and run again. */
export async function syncOnce(db: AppDb, remote: Remote): Promise<void> {
  let failed: { error: unknown } | undefined
  for (const step of [pushTable, pullTable]) {
    for (const name of TABLE_NAMES) {
      try {
        await step(db, remote, name)
      } catch (error) {
        if (error instanceof Unreachable) throw error // no signal, so the other tables would fail too
        failed ??= { error } // one table's problem must not keep the others from being saved online
      }
    }
  }
  if (failed) throw failed.error
}

async function pushTable(db: AppDb, remote: Remote, name: TableName): Promise<void> {
  const table = db.table<LocalRow, string>(name)
  const waiting = await table.where('dirty').equals(1).toArray()
  for (let i = 0; i < waiting.length; i += PAGE) {
    const batch = waiting.slice(i, i + PAGE)
    await remote.push(name, batch.map((r) => toRemote(name, r)))
    await db.quietly([table], async () => {
      for (const sent of batch) {
        // If I edited the row while it was uploading, it stays marked and goes up next time.
        await table.where('id').equals(sent.id).and((now) => now.updatedAt === sent.updatedAt).modify({ dirty: 0 })
      }
    })
  }
}

async function pullTable(db: AppDb, remote: Remote, name: TableName): Promise<void> {
  const table = db.table<LocalRow, string>(name)
  for (;;) {
    const rev = (await db.cursors.get(name))?.rev ?? 0
    const rows = await remote.pull(name, rev, PAGE)
    if (rows.length === 0) return
    // Rows and position are saved together, so closing the app here can't skip any.
    await db.quietly([table, db.cursors], async () => {
      const mine = await table.bulkGet(rows.map((r) => String(r.id)))
      const newer = rows.map((r) => toLocal(name, r)).filter((r, i) => !mine[i] || r.updatedAt > mine[i].updatedAt)
      await table.bulkPut(newer)
      await db.cursors.put({ table: name, rev: Number(rows.at(-1)!.rev) })
    })
    if (rows.length < PAGE) return
  }
}

export async function waitingCount(db: AppDb): Promise<number> {
  const counts = await Promise.all(TABLE_NAMES.map((t) => db.table(t).where('dirty').equals(1).count()))
  return counts.reduce((a, b) => a + b, 0)
}
