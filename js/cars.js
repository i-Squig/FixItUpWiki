import { fold } from './calc.js'
const f = document.getElementById('filters'), body = document.querySelector('#cars tbody'), rows = [...body.rows], heads = [...document.querySelectorAll('#cars th')]
const text = new Map(rows.map(r => [r, fold(r.dataset.name + ' ' + r.dataset.real)]))
// Text and odds read best smallest first. Money, profit and speed read best biggest first.
const DOWN = { value: 1, profit: 1, speed: 1 }
let dir = null
const q = new URLSearchParams(location.search)
for (const el of f.elements) if (el.name && q.has(el.name)) el.type === 'checkbox' ? el.checked = q.get(el.name) === '1' : el.value = q.get(el.name)
if (f.sort.selectedIndex < 0) f.sort.value = 'name'; if (f.brand.selectedIndex < 0) f.brand.value = ''; if (f.status.selectedIndex < 0) f.status.value = ''
if (q.get('dir')) dir = q.get('dir') === 'down' ? -1 : 1
function draw() {
  const w = fold(f.q.value).split(/\s+/).filter(Boolean), k = f.sort.value, d = dir ?? (DOWN[k] ? -1 : 1); let n = 0
  for (const r of rows) { const s = r.dataset, ok = w.every(x => text.get(r).includes(x)) && (!f.brand.value || s.brand === f.brand.value) && (!f.status.value || s.status === f.status.value) && ['tunes', 'fits', 'mods', 'new'].every(c => !f[c].checked || +s[c] > 0); r.hidden = !ok; n += ok }
  const val = r => r.dataset[k]
  body.append(...rows.sort((a, b) => k === 'name' ? d * val(a).localeCompare(val(b)) : !val(a) || !val(b) ? (val(b) ? 1 : 0) - (val(a) ? 1 : 0) || a.dataset.name.localeCompare(b.dataset.name) : d * (val(a) - val(b)) || a.dataset.name.localeCompare(b.dataset.name)))
  for (const h of heads) h.dataset.k === k ? h.setAttribute('aria-sort', d < 0 ? 'descending' : 'ascending') : h.removeAttribute('aria-sort')
  document.getElementById('count').textContent = n === 1 ? '1 car' : n + ' cars'; document.getElementById('none').hidden = n > 0
  const p = new URLSearchParams(); for (const [a, b] of new FormData(f)) if (b && !(a === 'sort' && b === 'name')) p.set(a, b)
  if (dir != null) p.set('dir', dir < 0 ? 'down' : 'up')
  history.replaceState(null, '', p.size ? '?' + p : location.pathname)
}
f.addEventListener('input', e => { if (e.target.name === 'sort') dir = null; draw() }); f.addEventListener('submit', e => e.preventDefault())
for (const h of heads) h.firstElementChild.addEventListener('click', () => { const k = h.dataset.k; dir = f.sort.value === k ? -(dir ?? (DOWN[k] ? -1 : 1)) : null; f.sort.value = k; draw() })
draw()
