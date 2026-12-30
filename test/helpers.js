import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { build } from 'esbuild'
import http from 'node:http'; import crypto from 'node:crypto'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
export const OWNER = { sub: '111', preferred_username: 'OwnerOne', picture: 'https://tr.rbxcdn.com/a/150/150/AvatarHeadshot/Png' }
export const FRIEND = { sub: '222', preferred_username: 'FriendTwo', picture: null }
// A stand-in for Roblox that checks the same things the real one does: PKCE, one-use codes and the client secret.
export async function fakeRoblox() {
  const codes = new Map(), st = { who: OWNER, badNonce: false, seen: [] }
  const srv = http.createServer(async (q, r) => {
    let body = ''; for await (const c of q) body += c
    const send = (s, o) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)) }
    if (q.url.startsWith('/token')) {
      const p = new URLSearchParams(body), k = codes.get(p.get('code')); codes.delete(p.get('code'))
      if (!k || p.get('client_secret') !== 's3cret' || crypto.createHash('sha256').update(p.get('code_verifier')).digest('base64url') !== k.challenge) return send(400, { error: 'invalid_grant' })
      const at = 'ACCESS-' + crypto.randomUUID(); st.seen.push(at); codes.set(at, k)
      return send(200, { access_token: at, refresh_token: 'REFRESH-x', id_token: ['e', Buffer.from(JSON.stringify({ nonce: st.badNonce ? 'nope' : k.nonce })).toString('base64url'), 's'].join('.') })
    }
    if (q.url.startsWith('/userinfo')) { const k = codes.get((q.headers.authorization || '').slice(7)); return k ? send(200, k.who) : send(401, {}) }
    send(404, {})
  })
  await new Promise(r => srv.listen(0, '127.0.0.1', r))
  return Object.assign(st, { url: `http://127.0.0.1:${srv.address().port}`, approve(loc) { const u = new URL(loc), c = crypto.randomUUID(); codes.set(c, { challenge: u.searchParams.get('code_challenge'), nonce: u.searchParams.get('nonce'), who: st.who }); return `/auth/callback?code=${c}&state=${encodeURIComponent(u.searchParams.get('state'))}` }, close: () => srv.close() })
}
export async function wiki({ roblox, port, vars = {} } = {}) {
  const out = await build({ entryPoints: [root + '/src/index.js'], bundle: true, format: 'esm', write: false })
  const mf = new Miniflare(convertV4MiniflareOptions({ name: 'wiki', port, modules: true, script: out.outputFiles[0].text, compatibilityDate: '2026-12-01', d1Databases: { DB: 'db' }, assets: { directory: root + '/public', binding: 'ASSETS', routerConfig: { has_user_worker: true } },
    bindings: { OWNER_ID: '111', ROBLOX_CLIENT_ID: 'cid', ROBLOX_CLIENT_SECRET: 's3cret', ROBLOX_OAUTH_BASE: roblox?.url || 'http://127.0.0.1:1', ...vars } }))
  const base = (await mf.ready).origin
  const client = () => {
    const jar = new Map()
    const go = async (p, o = {}) => {
      const h = { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...(o.method === 'POST' && { origin: base }), ...o.headers }
      const r = await fetch(base + p, { redirect: 'manual', ...o, headers: h })
      for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(';')[0].split('='); /Max-Age=0/.test(c) ? jar.delete(k) : jar.set(k, v.join('=')) }
      return r
    }
    return { jar, go, text: async p => (await go(p)).text(), form: (p, f) => go(p, { method: 'POST', body: new URLSearchParams(f) }), json: (p, b) => go(p, { method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } }),
      async login(who) { roblox.who = who; const s = await go('/auth/start?to=/cars'); return go(roblox.approve(s.headers.get('location'))) },
      async entry(p) { return JSON.parse(/<script type="application\/json" id="entry">(.*?)<\/script>/s.exec(await this.text(p))[1]) } }
  }
  return { mf, base, client, db: await mf.getD1Database('DB'), close: () => mf.dispose() }
}
