// A stand-in for Supabase, for browser tests: the same web addresses, answered by a Postgres running schema.sql.
// Any email signs in with the password "test-password", and each email is a separate account.
import { createHash } from 'node:crypto'
import { createServer, type ServerResponse } from 'node:http'
import { startServer } from './server.ts'

const server = await startServer()
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
const idFor = (email: string) => createHash('md5').update(email).digest('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
const send = (res: ServerResponse, status: number, body?: unknown) => {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(body === undefined ? '' : JSON.stringify(body))
}

createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', '*')
  res.setHeader('access-control-allow-headers', '*, authorization')
  res.setHeader('access-control-allow-methods', '*')
  if (req.method === 'OPTIONS') return send(res, 204)
  const url = new URL(req.url!, 'http://localhost')
  let text = ''
  for await (const chunk of req) text += chunk
  const body = text ? JSON.parse(text) : null
  try {
    if (url.pathname === '/auth/v1/token') {
      const email: string = body.email ?? body.refresh_token
      if (body.password !== undefined && body.password !== 'test-password') return send(res, 400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
      const id = idFor(email)
      await server.pg.query('insert into auth.users values ($1) on conflict do nothing', [id])
      const exp = Math.floor(Date.now() / 1000) + 10 * 365 * 86400 // browser tests run on made-up dates
      const user = { id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
      return send(res, 200, { access_token: `${b64({ alg: 'none' })}.${b64({ sub: id, exp })}.x`, token_type: 'bearer', expires_in: exp, expires_at: exp, refresh_token: email, user })
    }
    if (url.pathname.startsWith('/auth/v1/')) return send(res, 204)
    const table = url.pathname.replace('/rest/v1/', '')
    const token = req.headers.authorization?.split('.')[1]
    const user: string | null = token ? JSON.parse(Buffer.from(token, 'base64url').toString()).sub : null
    if (req.method === 'POST') {
      if (url.searchParams.get('on_conflict') !== 'user_id,id' || !req.headers.prefer?.includes('merge-duplicates')) return send(res, 400, { message: 'expected an upsert' })
      await server.upsert(user, table, body)
      return send(res, 201)
    }
    const rev = Number(url.searchParams.get('rev')?.replace('gt.', ''))
    return send(res, 200, await server.after(user, table, rev, Number(url.searchParams.get('limit'))))
  } catch (e) { send(res, 400, { message: (e as Error).message }) }
}).listen(54399)
