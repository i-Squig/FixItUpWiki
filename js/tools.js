import { flip, rimPrice, money } from './calc.js'
const $ = id => document.getElementById(id), el = (t, c, ...k) => { const e = document.createElement(t); if (c) e.className = c; e.append(...k); return e }
const list = rows => { const d = el('dl'); for (const [k, v] of rows) d.append(el('dt', '', k), el('dd', '', v)); return d }
if ($('flip')) {
  const draw = () => {
    const o = $('flip-car').selectedOptions[0], out = $('flip-out'), car = o?.value, m = Number(o?.dataset.m)
    if (!car && !$('flip-sell').value) return out.replaceChildren(el('p', '', 'Choose a car to start.'))
    if (!$('flip-buy').value.trim()) return out.replaceChildren(el('p', '', 'Now enter what you pay for it.' + (o.dataset.min ? ` It usually costs ${money(+o.dataset.min)} to ${money(+o.dataset.max)}.` : '')))
    let r = flip({ buy: $('flip-buy').value, parts: $('flip-parts').value, multiplier: m, sell: $('flip-sell').value })
    if (!r) return out.replaceChildren(el('p', '', 'Use plain amounts, such as 12000, 12k or 1.5m.'))
    if ($('flip-vip').checked) r = { ...r, sale: r.sale * 1.1, profit: r.sale * 1.1 - r.cost }
    const link = el('a', '', 'See this car'); link.href = '/FixItUpWiki/cars/' + car + '/'
    out.replaceChildren(el('p', '', r.profit >= 0 ? 'You make about' : 'You lose about'), el('p', 'sum', money(Math.abs(r.profit))), list([['You spend', money(r.cost)], ['You sell for', money(r.sale)], ...(o?.dataset.v ? [['Players trade it for', money(+o.dataset.v)]] : [])]), ...(car ? [el('p', '', link)] : []))
  }
  $('flip').addEventListener('input', draw); $('flip').addEventListener('submit', e => e.preventDefault()); draw()
}
if ($('rims')) {
  const draw = () => { const one = rimPrice($('rim-pick').value, $('rim-d').value, $('rim-w').value), n = Math.floor(Number($('rim-n').value)); $('rim-out').replaceChildren(...(one && n > 0 ? [el('p', '', n === 1 ? 'One rim costs' : `${n} rims cost`), el('p', 'sum', money(one * n)), el('p', '', `${money(one)} each`)] : [el('p', '', 'Fill in the size and how many you need.')])) }
  $('rims').addEventListener('input', draw); $('rims').addEventListener('submit', e => e.preventDefault()); draw()
}
for (const b of document.querySelectorAll('.copy')) b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied' } catch { b.textContent = 'Couldn\'t copy' } setTimeout(() => { b.textContent = 'Copy' }, 1600) })
