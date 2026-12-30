import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'
const load = k => JSON.parse(fs.readFileSync(new URL(`../public/seed/${k}.json`, import.meta.url)))
const cars = load('car')
test('cars came across whole', () => {
  assert.equal(cars.length, 218); assert.equal(new Set(cars.map(c => c.slug)).size, 218)
  const sum = f => cars.reduce((a, c) => a + f(c.data), 0)
  assert.equal(sum(c => +!!c.value), 102); assert.equal(sum(c => c.tunes.length), 85); assert.equal(sum(c => c.fits.length), 296); assert.equal(sum(c => +!!c.mods.length), 75)
  assert.ok(cars.find(c => c.slug === 'hennor-peconha-f5'))
})
test('every picture exists and has a credit', () => {
  const credits = load('credits'), all = JSON.stringify(['car', 'page', 'map'].map(load)).match(/\/img\/w\/[\w.-]+/g)
  for (const p of new Set(all)) { assert.ok(fs.existsSync(new URL('../public' + p, import.meta.url)), p); assert.ok(credits[p.slice(7)], 'credit ' + p) }
})
test('no wiki code left over', () => {
  for (const k of ['car', 'page', 'update', 'map', 'rim', 'code', 'part']) { const t = JSON.stringify(load(k)); for (const bad of ['[[', '{{', "'''", '</', 'style=', 'bloxinformer', '⏣']) assert.ok(!t.includes(bad), k + ' has ' + bad) }
})
test('updates are dated and unique', () => { const u = load('update'); assert.ok(u.length > 100); assert.equal(new Set(u.map(x => x.slug)).size, u.length); for (const x of u) assert.match(x.data.date, /^\d{4}-\d\d-\d\d$/) })
