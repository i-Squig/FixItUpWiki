import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { wiki, fakeRoblox, OWNER } from './helpers.js'
let R, W, C; before(async () => { R = await fakeRoblox(); W = await wiki({ roblox: R }); C = W.client(); await C.login(OWNER) }); after(async () => { R.close(); await W.close() })
const today = new Date().toISOString().slice(0, 10)
test('a price change shows everywhere, dates only what changed, and can be undone', async () => {
  const P = '/edit/car/lokswag-corado-vr6', e = await C.entry(P); e.data.price = '€1-€2'; e.data.priceMin = 1; e.data.real = '<b>x</b>'
  assert.equal((await C.json(P, { title: e.title, rev: e.rev, data: e.data, note: 'New price' })).status, 200)
  assert.match(await C.text('/cars/lokswag-corado-vr6'), /€1-€2/); const list = await C.text('/cars'); assert.match(list, /€1-€2/); assert.ok(!list.includes('<b>x</b>'))
  const n = await C.entry(P); assert.equal(n.data.dates.stats, today); assert.equal(n.data.dates.fits, e.data.dates.fits); assert.equal(n.rev, 2)
  assert.match(await C.text('/changes'), /New price/); await C.form('/restore/car/lokswag-corado-vr6', { rev: 1 }); assert.doesNotMatch(await C.text('/cars'), /€1-€2/); assert.equal((await C.entry(P)).rev, 3); assert.match(await C.text('/history/car/lokswag-corado-vr6'), /Went back to version 1/)
})
test('opening and saving without changes keeps the data and its age', async () => {
  for (const s of ['mata-fx7', 'avyra-v8', 'hennor-peconha-f5']) { const P = '/edit/car/' + s, e = await C.entry(P); await C.json(P, { title: e.title, rev: e.rev, data: e.data }); assert.deepEqual((await C.entry(P)).data, e.data) }
  for (const p of ['page/garages', 'update/5-0-0', 'code/sausage', 'rim/rim33', 'part/battery', 'map/second-city']) { const e = await C.entry('/edit/' + p); await C.json('/edit/' + p, { title: e.title, rev: e.rev, data: e.data }); assert.deepEqual((await C.entry('/edit/' + p)).data, e.data, p) }
})
test('ticking checked in game clears the old label', async () => { const P = '/edit/car/kart', e = await C.entry(P); await C.json(P, { title: e.title, rev: e.rev, data: e.data, checked: ['value'] }); assert.equal((await C.entry(P)).data.dates.value, today) })
test('two people saving at once: the second is told, nothing is lost', async () => {
  const P = '/edit/page/brakes', e = await C.entry(P), send = b => C.json(P, { title: e.title, rev: e.rev, data: { ...e.data, body: b } })
  const rs = await Promise.all([send('first'), send('second')]); assert.deepEqual(rs.map(r => r.status).sort(), [200, 409]); const n = await C.entry(P); assert.equal(n.rev, 2)
  const lost = await rs.find(r => r.status === 409).json(); assert.equal(lost.rev, 2); assert.equal((await W.db.prepare(`SELECT count(*) n FROM revisions WHERE slug='brakes'`).first()).n, 2)
})
test('new, duplicate, delete and bring back', async () => {
  const r = await C.json('/new/code', { title: 'NEWYEAR', data: { reward: '€1', active: true } }); assert.equal(r.status, 200); assert.match(await C.text('/codes'), /NEWYEAR/); assert.equal((await C.json('/new/code', { title: 'newyear', data: {} })).status, 409); assert.equal((await C.json('/new/code', { title: '!!!', data: {} })).status, 409)
  await C.json('/edit/code/newyear', { title: 'NEWYEAR', rev: 1, delete: true }); assert.doesNotMatch(await C.text('/codes'), /NEWYEAR/); await C.form('/restore/code/newyear', { rev: 1 }); assert.match(await C.text('/codes'), /NEWYEAR/)
  assert.equal((await C.json('/new/car', { title: 'Tést Car', data: {} })).status, 200); assert.equal((await C.go('/cars/test-car')).status, 200)
})
test('junk is cleaned out', async () => { await C.json('/new/car', { title: 'Junk', data: { image: 'javascript:x', status: 'lol', priceMin: 'abc', evil: 1, tunes: [{ hp: 'x', engine: 'V8', bad: 1 }, {}] } }); const d = (await C.entry('/edit/car/junk')).data; assert.equal(d.image, ''); assert.equal(d.evil, undefined); assert.equal(d.priceMin, null); assert.equal(d.tunes.length, 1); assert.equal(d.tunes[0].bad, undefined) })
test('readers see an edit straight away, and never an editor\'s copy', async () => {
  const anon = W.client(); for (const p of ['/codes', '/', '/cars']) { await C.text(p); assert.doesNotMatch(await anon.text(p), /OwnerOne|href="\/new/) }
  await C.json('/new/code', { title: 'FRESHONE', data: { reward: '€9', active: true } }); assert.match(await anon.text('/codes'), /FRESHONE/); assert.match(await anon.text('/codes'), /FRESHONE/); assert.match(await C.text('/codes'), /href="\/new\/code"/)
})
test('picture upload', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), up = (b, c = C) => c.go('/upload', { method: 'POST', body: b })
  const { url } = await (await up(png)).json(), r = await C.go(url); assert.equal(r.headers.get('content-type'), 'image/png'); assert.deepEqual(Buffer.from(await r.arrayBuffer()), png)
  assert.equal((await up(Buffer.from('<svg onload=x>'))).status, 415); assert.equal((await up(Buffer.concat([png, Buffer.alloc(1.6 * 1024 * 1024)]))).status, 413); assert.equal((await up(png, W.client())).status, 403)
})
