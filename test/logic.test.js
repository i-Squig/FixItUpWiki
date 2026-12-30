import test from 'node:test'; import assert from 'node:assert/strict'
import { flip, rimPrice, parseMoney, money, short, fold } from '../public/js/calc.js'
import { md } from '../src/md.js'; import { slugify, html, picture } from '../src/html.js'
test('flip profit', () => {
  assert.equal(flip({ buy: 10000, parts: 2000, multiplier: 1.5 }).profit, 3000)
  assert.equal(flip({ buy: '€10,000', parts: '', multiplier: 1.5 }).profit, 5000)
  assert.equal(flip({ buy: '1.5m', parts: '100k', multiplier: 2, sell: '2m' }).profit, 400000)
  for (const bad of [{ buy: '', multiplier: 1.5 }, { buy: -5, parts: 'x', multiplier: 1 }, { buy: 100, multiplier: null }, { buy: '-5', multiplier: 2 }]) assert.equal(flip(bad), null)
})
test('rim price', () => { assert.equal(rimPrice(0.075, 18, 260), 351); assert.equal(rimPrice(0.075, '', 260), null); assert.equal(rimPrice('x', 1, 2), null) })
test('money text', () => { assert.equal(money(null), '–'); assert.equal(money(1234567), '€1,234,567'); assert.equal(short(247500000), '€247.5M'); assert.equal(parseMoney('abc'), null); assert.equal(money(-5), '-€5') })
test('accents', () => { assert.equal(slugify('Hennor Peçonha F5'), 'hennor-peconha-f5'); assert.equal(fold('Peçonha'), 'peconha') })
test('markdown cannot carry code', () => {
  const nasty = ['<script>alert(1)</script>', '[x](javascript:alert(1))', '![a](javascript:1)', '![" onerror="x](/img/a.webp)', '[x](https://a.b/"onclick="y)', '## <img src=x onerror=1>', '| <b>a</b> |', '[x](//evil.test)', '`<i>`', '![x](/img/../secret)']
  for (const n of nasty) { const h = md(n); assert.ok(!/<script|<img src=x|javascript:|<b>|<i>|"onclick|" onerror|href="\/\/|\.\./.test(h), n + ' -> ' + h) }
  assert.equal(String(html`<p>${'<b>'}${html`<i>${'&'}</i>`}</p>`), '<p>&lt;b&gt;<i>&amp;</i></p>'); assert.equal(picture('/img/a"b'), '')
})
test('markdown basics', () => {
  assert.equal(md('**Engine**: a *b* c'), '<p><strong>Engine</strong>: a <em>b</em> c</p>'); assert.match(md('- a\n- b'), /<ul><li>a<\/li><li>b<\/li><\/ul>/)
  assert.match(md('[Jane](/cars/x)'), /<a href="\/cars\/x">Jane<\/a>/); assert.match(md('| A | B |\n| --- | --- |\n| 1 | 2 |'), /<th>A<\/th>.*<td>2<\/td>/)
  assert.match(md('[v](https://en.wikipedia.org/wiki/A_(b))'), /A_\(b\)"/)
})
