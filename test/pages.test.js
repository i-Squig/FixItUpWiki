import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { wiki } from './helpers.js'
let W, C; before(async () => { W = await wiki({ vars: { ROBLOX_CLIENT_ID: '' } }); C = W.client() }); after(() => W.close())
const slugs = k => JSON.parse(fs.readFileSync(new URL(`../public/seed/${k}.json`, import.meta.url))).map(x => x.slug)
test('every page opens and has no broken values', async () => {
  const all = ['/', '/cars', '/cars/', '/flip', '/flip?car=avyra-v7', '/rims', '/repair', '/guides', '/map', '/codes', '/updates', '/search', '/search?q=audi', '/changes', '/credits', '/login', '/history/car/avyra-v7', ...slugs('car').map(s => '/cars/' + s), ...slugs('page').map(s => '/guides/' + s), ...slugs('map').map(s => '/map/' + s)]
  const links = new Set()
  await Promise.all(all.map(async p => { const r = await C.go(p), t = await r.text(); assert.equal(r.status, 200, p); const body = t.replace(/<script type="application.*?<\/script>/gs, '').replaceAll('&quot;NaN&quot; fuel', ''); assert.ok(!/undefined|NaN|\[object|>null</.test(body), p + ' ' + /.{40}(undefined|NaN|\[object|>null<).{20}/.exec(body)?.[0]); for (const m of t.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) links.add(m[1]) }))
  const dead = (await Promise.all([...links].map(async l => (await C.go(l.replace(/&amp;/g, '&'))).status >= 400 ? l : ''))).filter(Boolean); assert.deepEqual(dead, [])
})
test('unknown addresses give a friendly 404', async () => { for (const p of ['/nope', '/cars/nope', '/cars/a/b', '/map/zz', '/history/x/y', '/img/up/none.webp', '/edit/car/zz/']) assert.ok([404, 302, 303].includes((await C.go(p)).status), p); assert.equal((await C.go('/%zz')).status, 400) })
test('old data is labelled', async () => { const t = await C.text('/cars/mata-fx7'); assert.match(t, /Before 5\.0\.0, Dec 11, 2026/); assert.match(t, /Updated Dec 29, 2026/) })
test('search ignores accents and finds real names', async () => { assert.match(await C.text('/search?q=peconha'), /Hennor Peçonha F5/); assert.match(await C.text('/search?q=nissan+silvia'), /Missah Silva/); const t = await C.text('/search?q=' + encodeURIComponent('"><script>x')); assert.ok(!t.includes('<script>x')) })
test('hostile names are shown as text', async () => {
  await W.db.prepare(`UPDATE entries SET title='<img src=x onerror=1>' WHERE slug='kart'`).run(); await W.db.prepare(`UPDATE meta SET v=v+1`).run()
  for (const p of ['/cars', '/cars/kart', '/search?q=onerror', '/flip']) { const t = await C.text(p); assert.ok(!t.includes('<img src=x')); assert.match(t, /&lt;img src=x/) }
})
test('safety headers', async () => { const r = await C.go('/'); assert.match(r.headers.get('content-security-policy'), /script-src 'self';/); assert.equal(r.headers.get('x-content-type-options'), 'nosniff') })
test('sign-in explains itself when it is not set up', async () => { assert.match(await C.text('/login'), /isn&#39;t set up yet|isn't set up yet/); assert.equal((await C.go('/auth/start')).headers.get('location'), '/login') })
