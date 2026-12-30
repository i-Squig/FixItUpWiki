import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { wiki, fakeRoblox, OWNER, FRIEND } from './helpers.js'
let R, W; before(async () => { R = await fakeRoblox(); W = await wiki({ roblox: R }) }); after(async () => { R.close(); await W.close() })
test('sign-in link asks Roblox for the right things', async () => {
  const r = await W.client().go('/auth/start?to=//evil.test'), u = new URL(r.headers.get('location')), p = u.searchParams
  assert.equal(p.get('scope'), 'openid profile'); assert.equal(p.get('code_challenge_method'), 'S256'); assert.equal(p.get('redirect_uri'), W.base + '/auth/callback'); assert.ok(p.get('state').length > 40 && p.get('nonce').length > 40)
  assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/); assert.ok(!u.href.includes('s3cret'))
})
test('owner signs in, stays signed in, signs out', async () => {
  const c = W.client(), r = await c.login(OWNER); assert.equal(r.headers.get('location'), '/cars'); assert.match(r.headers.getSetCookie().join(), /session=.*HttpOnly; SameSite=Lax/)
  const t = await c.text('/'); assert.match(t, /Signed in as OwnerOne/); assert.match(t, /href="\/editors"/)
  const s = c.jar.get('session'); await c.go('/auth/logout', { method: 'POST' }); c.jar.set('session', s); assert.doesNotMatch(await c.text('/'), /Signed in as/)
})
test('no Roblox token or raw session is stored', async () => {
  const c = W.client(); await c.login(OWNER)
  const all = JSON.stringify([(await W.db.prepare('SELECT * FROM users').all()).results, (await W.db.prepare('SELECT * FROM sessions').all()).results])
  assert.ok(R.seen.length); for (const t of [...R.seen, 'REFRESH', c.jar.get('session')]) assert.ok(!all.includes(t))
})
test('bad sign-ins are turned away', async () => {
  const c = W.client(), s = await c.go('/auth/start'), ok = R.approve(s.headers.get('location'))
  assert.match((await W.client().go(ok)).headers.get('location'), /problem=expired/)
  assert.match((await c.go(ok.replace(/state=.*/, 'state=wrong'))).headers.get('location'), /problem=expired/)
  const d = W.client(), st = new URL((await d.go('/auth/start')).headers.get('location')).searchParams.get('state')
  const x = await d.go('/auth/callback?error=access_denied&state=' + st); assert.match(x.headers.get('location'), /problem=cancelled/); assert.match(await d.text('/login?problem=cancelled'), /You cancelled on Roblox/)
  R.badNonce = true; const n = W.client(); assert.match((await n.login(OWNER)).headers.get('location'), /problem=expired/); R.badNonce = false; assert.ok(!n.jar.get('session'))
  const e = W.client(), s2 = await e.go('/auth/start'), link = R.approve(s2.headers.get('location')), jar = new Map(e.jar); await e.go(link); for (const [k, v] of jar) e.jar.set(k, v); assert.match((await e.go(link)).headers.get('location'), /problem=roblox/)
})
test('owner adds and removes an editor, and it takes effect at once', async () => {
  const o = W.client(), f = W.client(); await o.login(OWNER); await f.login(FRIEND)
  assert.equal((await f.go('/edit/car/avyra-v7')).status, 403); assert.equal((await f.go('/editors')).status, 404); assert.equal((await f.form('/editors', { id: '222', role: 'editor' })).status, 403)
  assert.match(await o.text('/editors'), /FriendTwo/); await o.form('/editors', { id: '222', role: 'editor' }); assert.equal((await f.go('/edit/car/avyra-v7')).status, 200)
  const e = await f.entry('/edit/car/avyra-v7'); await o.form('/editors', { id: '222', role: 'reader' }); assert.equal((await f.json('/edit/car/avyra-v7', { ...e })).status, 403)
})
test('requests from other sites are refused', async () => {
  const o = W.client(); await o.login(OWNER)
  for (const h of [{ origin: 'https://evil.test' }, { origin: '' }]) assert.equal((await o.go('/editors', { method: 'POST', headers: h, body: new URLSearchParams({ id: '222', role: 'editor' }) })).status, 403)
})
