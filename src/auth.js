// Sign in with Roblox: OAuth 2.0 authorization code flow with PKCE. Roblox handles the password; we only learn who it is.
const enc = new TextEncoder()
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const rand = () => b64(crypto.getRandomValues(new Uint8Array(32)))
const sha = s => crypto.subtle.digest('SHA-256', enc.encode(s))
const base = env => env.ROBLOX_OAUTH_BASE || 'https://apis.roblox.com/oauth/v1'
const DAYS = 30
const secure = url => url.protocol === 'https:'
const cname = (url, n) => (secure(url) ? '__Host-' : '') + n
const cookie = (url, n, v, age) => `${cname(url, n)}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure(url) ? '; Secure' : ''}`
const read = (req, url, n) => (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(cname(url, n) + '='))?.slice(cname(url, n).length + 1) || ''
const go = (to, ...cookies) => { const h = new Headers({ location: to, 'cache-control': 'no-store' }); cookies.forEach(c => h.append('set-cookie', c)); return new Response(null, { status: 302, headers: h }) }
export const configured = env => !!(env.ROBLOX_CLIENT_ID && env.ROBLOX_CLIENT_SECRET)
export const localPath = p => /^\/(?![/\\])[\w\-./?=&%]*$/.test(p || '') ? p : '/'

export async function start(url, env) {
  const state = rand(), nonce = rand(), verifier = rand(), to = new URL(base(env) + '/authorize')
  to.search = new URLSearchParams({ client_id: env.ROBLOX_CLIENT_ID, redirect_uri: url.origin + '/auth/callback', scope: 'openid profile', response_type: 'code', state, nonce, code_challenge: b64(await sha(verifier)), code_challenge_method: 'S256' })
  return go(to.href, cookie(url, 'login', [state, nonce, verifier, encodeURIComponent(localPath(url.searchParams.get('to')))].join('~'), 600))
}
export async function callback(req, url, env) {
  const [state, nonce, verifier, to] = read(req, url, 'login').split('~'), clear = cookie(url, 'login', '', 0)
  const fail = why => go('/login?problem=' + why, clear)
  if (!state || url.searchParams.get('state') !== state) return fail('expired')
  if (url.searchParams.get('error')) return fail('cancelled')
  const code = url.searchParams.get('code'); if (!code) return fail('expired')
  let who
  try {
    const t = await fetch(base(env) + '/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id: env.ROBLOX_CLIENT_ID, client_secret: env.ROBLOX_CLIENT_SECRET }) })
    if (!t.ok) { console.log('roblox token', t.status); return fail('roblox') }
    const tok = await t.json()
    if (tok.id_token) { const c = JSON.parse(atob(tok.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); if (c.nonce !== nonce) return fail('expired') }
    const u = await fetch(base(env) + '/userinfo', { headers: { authorization: 'Bearer ' + tok.access_token } })
    if (!u.ok) { console.log('roblox userinfo', u.status); return fail('roblox') }
    who = await u.json()
  } catch (e) { console.log('roblox sign-in', e.message); return fail('roblox') }
  if (!/^\d+$/.test(who.sub || '')) return fail('roblox')
  const token = rand(), now = Date.now(), pic = /^https:\/\/[\w.-]+\.rbxcdn\.com\//.test(who.picture || '') ? who.picture : ''
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO users(id,username,avatar,seen_at) VALUES(?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET username=?2,avatar=?3,seen_at=?4`).bind(who.sub, String(who.preferred_username || who.sub).slice(0, 40), pic, new Date().toISOString()),
    env.DB.prepare(`INSERT INTO sessions VALUES(?1,?2,?3)`).bind(b64(await sha(token)), who.sub, now + DAYS * 864e5),
    env.DB.prepare(`DELETE FROM sessions WHERE expires<?1`).bind(now)])
  return go(localPath(decodeURIComponent(to || '/')), clear, cookie(url, 'session', token, DAYS * 86400))
}
export async function logout(req, url, env) {
  const t = read(req, url, 'session'); if (t) await env.DB.prepare(`DELETE FROM sessions WHERE hash=?1`).bind(b64(await sha(t))).run()
  return go('/', cookie(url, 'session', '', 0))
}
// Looked up on every request, so removing an editor takes effect straight away.
export async function currentUser(req, url, env) {
  const t = read(req, url, 'session'); if (!t) return null
  const u = await env.DB.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=?1 AND s.expires>?2`).bind(b64(await sha(t)), Date.now()).first()
  if (u && env.OWNER_ID && u.id === String(env.OWNER_ID).trim()) u.role = 'owner'
  return u
}
export const canEdit = u => u?.role === 'owner' || u?.role === 'editor'
export const editors = async env => (await env.DB.prepare(`SELECT id,username,avatar,role,seen_at FROM users ORDER BY role, username COLLATE NOCASE`).all()).results
export const setRole = (env, id, role) => env.DB.prepare(`UPDATE users SET role=?2 WHERE id=?1`).bind(id, role === 'editor' ? 'editor' : 'reader').run()
