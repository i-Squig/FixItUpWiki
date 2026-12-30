import { SCHEMA, sections } from './schema.js'
const E = JSON.parse(document.getElementById('entry').textContent), form = document.getElementById('editor'), data = structuredClone(E.data)
let rev = E.rev, dirty = false, uid = 0
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k.filter(x => x != null)); return e }
const touch = () => { dirty = true }
const say = (t, ...x) => msg.replaceChildren(t, ...x)
addEventListener('beforeunload', e => { if (dirty) e.preventDefault() })

// Shrinks a picture in the browser so uploads stay small. Keeps see-through backgrounds.
async function shrink(file, max) {
  const bmp = await createImageBitmap(file), s = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = el('canvas', { width: Math.round(bmp.width * s), height: Math.round(bmp.height * s) }); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  const as = (t, q) => new Promise(r => c.toBlob(r, t, q))
  for (const [t, q] of [['image/webp', .82], ['image/webp', .6], ['image/jpeg', .8], ['image/jpeg', .6]]) { const b = await as(t, q); if (b && b.type === t && b.size < 1.4 * 1024 * 1024) return { blob: b, w: c.width, h: c.height } }
  throw new Error('That picture is too big, even after shrinking it.')
}
function image(f, o, redraw) {
  const url = el('input', { value: o[f.key] || '', id: 'e' + ++uid, placeholder: '/img/…' }), prev = el('img', { alt: '' }), pick = el('input', { type: 'file', accept: 'image/*', hidden: true }), btn = el('button', { type: 'button', className: 'small plainbtn', textContent: 'Upload a picture' })
  const show = () => { prev.hidden = !o[f.key]; if (o[f.key]) prev.src = o[f.key] }; show()
  url.oninput = () => { o[f.key] = url.value.trim(); touch(); show() }; btn.onclick = () => pick.click()
  pick.onchange = async () => {
    if (!pick.files[0]) return; btn.disabled = true; btn.textContent = 'Uploading…'
    try { const { blob, w, h } = await shrink(pick.files[0], f.size ? 2400 : 1280), r = await fetch('/upload', { method: 'POST', body: blob }), j = await r.json(); if (!r.ok) throw new Error(j.error); o[f.key] = url.value = j.url; if (f.size) { o[f.size[0]] = w; o[f.size[1]] = h } touch(); show(); redraw?.() } catch (e) { say(e.message || 'That picture couldn\'t be uploaded.') }
    btn.disabled = false; btn.textContent = 'Upload a picture'; pick.value = ''
  }
  return el('div', { className: 'imgf' }, el('label', { htmlFor: url.id, textContent: f.label }), prev, url, btn, pick)
}
function field(f, o, redraw) {
  if (f.type === 'list') return listField(f, o)
  if (f.type === 'image') return image(f, o, redraw)
  const id = 'e' + ++uid
  if (f.type === 'bool') { const c = el('input', { type: 'checkbox', checked: !!o[f.key], id }); c.onchange = () => { o[f.key] = c.checked; touch() }; return el('label', { className: 'chk' }, c, f.label) }
  let c
  if (f.type === 'select') { c = el('select', { id }); for (const [v, t] of Object.entries(f.options)) c.append(el('option', { value: v, textContent: t })); c.value = o[f.key] ?? Object.keys(f.options)[0] } else if (f.type === 'long') c = el('textarea', { id, value: o[f.key] || '' })
  else { c = el('input', { id, value: o[f.key] ?? '', type: f.input || 'text' }); if (f.type === 'num') c.inputMode = 'decimal'; if (E.lists?.[f.key]) { const l = el('datalist', { id: id + 'l' }, ...E.lists[f.key].map(v => el('option', { value: v }))); c.setAttribute('list', l.id); c.append(l); form.append(l) } }
  c.oninput = () => { touch(); if (f.type !== 'num') { o[f.key] = c.value; return } const t = c.value.replace(/[€\s,]/g, ''), bad = t !== '' && !Number.isFinite(Number(t)); c.setCustomValidity(bad ? 'Use a plain number here.' : ''); o[f.key] = t === '' || bad ? null : Number(t) }
  const w = el('label', { htmlFor: id, className: f.type === 'long' ? 'wide' : '' }, f.label, f.hint ? el('span', { className: 'hint', textContent: f.hint }) : null, f.type === 'long' ? el('span', { className: 'hint', textContent: '## Heading, **bold**, *italic*, - list, [link](/cars/kart), ![caption](/img/…)' }) : null, c)
  return w
}
function listField(f, o) {
  o[f.key] ||= []; const box = el('div', { className: 'wide' })
  const draw = () => {
    const items = o[f.key].map((it, i) => el('div', { className: 'item' }, el('div', { className: 'grid' }, ...f.fields.map(x => field(x, it))), el('div', { className: 'bar' }, el('button', { type: 'button', className: 'small plainbtn', textContent: `Remove this ${f.one}`, onclick: () => { o[f.key].splice(i, 1); touch(); draw() } }))))
    const map = f.key === 'markers' && data.image ? mapEdit(draw, box) : null
    box.replaceChildren(...[map, ...items, el('button', { type: 'button', className: 'plainbtn', textContent: `Add a ${f.one}`, onclick: () => { o[f.key].push({}); touch(); draw(); box.querySelector('.item:last-of-type input')?.focus() } })].filter(Boolean))
  }
  draw(); if (f.key === 'markers') redrawPins = draw
  return box
}
let redrawPins
function mapEdit(draw, box) {
  const m = el('div', { className: 'mapedit' }, el('img', { src: data.image, alt: 'Click to add a pin' }))
  data.markers.forEach((p, i) => { if (p.x == null || p.y == null) return; const b = el('button', { type: 'button', className: 'pin c1', title: p.name || 'New pin' }); b.style.left = p.x + '%'; b.style.top = p.y + '%'; b.onclick = e => { e.stopPropagation(); const it = box.querySelectorAll('.item')[i]; it.scrollIntoView({ block: 'center' }); it.querySelector('input').focus({ preventScroll: true }) }; m.append(b) })
  m.onclick = e => { const r = m.getBoundingClientRect(), at = v => Math.round(v * 1e4) / 100; data.markers.push({ x: at((e.clientX - r.left) / r.width), y: at((e.clientY - r.top) / r.height) }); touch(); draw(); const it = [...box.querySelectorAll('.item')].pop(); it.scrollIntoView({ block: 'center' }); it.querySelector('input').focus({ preventScroll: true }) }
  return el('div', {}, el('p', { textContent: 'Click the map to add a pin. Click a pin to edit it.' }), m)
}

const title = el('input', { id: 'e-title', value: E.title, required: true, maxLength: 120 }); title.oninput = touch
form.append(el('label', { htmlFor: 'e-title' }, 'Name', title))
const checks = []
sections(E.kind).forEach((s, i) => {
  let o = data; if (s.object) o = data[s.object] ||= {}
  const grid = el('div', { className: 'grid' }, ...s.fields.map(f => field(f, o, () => redrawPins?.())))
  const ck = el('input', { type: 'checkbox', value: s.id }); ck.onchange = touch; checks.push(ck)
  const tick = SCHEMA[E.kind].ownDate ? null : el('label', { className: 'chk' }, ck, 'I checked this in the game today')
  form.append(s.label ? el('details', { open: i === 0 }, el('summary', { textContent: s.label }), grid, tick) : el('div', { className: 'sec' }, grid, tick))
})
const note = el('input', { placeholder: 'What did you change? (optional)', maxLength: 200 }); note.setAttribute('aria-label', 'What did you change?')
const msg = el('p', { className: 'msg' }); msg.setAttribute('role', 'status')
const save = el('button', { textContent: 'Save' }), cancel = el('a', { href: E.back, textContent: 'Cancel' })
const bar = el('div', { className: 'savebar' }, msg, note, save, cancel)
if (E.rev) bar.append(el('button', { type: 'button', className: 'plainbtn', textContent: 'Delete page', onclick: () => { if (confirm(`Delete ${E.title}? You can bring it back from its history.`)) send({ delete: true }) } }))
form.append(bar)
async function send(extra = {}) {
  save.disabled = true; say('Saving…')
  try {
    const r = await fetch(E.rev ? `/edit/${E.kind}/${E.slug}` : `/new/${E.kind}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: title.value, data, rev, note: note.value, checked: checks.filter(c => c.checked).map(c => c.value), ...extra }) }), j = await r.json()
    if (r.ok) { dirty = false; location.href = j.url; return }
    if (j.conflict) { const a = el('a', { href: E.back, target: '_blank', textContent: 'Open their version' }); say(`${j.by} saved this page while you were editing. Your changes are still here, but not saved. `, a, ' in a new tab, add anything you want to keep to this form, then press Save again to replace it.'); rev = j.rev } else say(j.error || 'That didn\'t save. Try again.')
  } catch { say('That didn\'t save. Check your connection and try again. Your changes are still here.') }
  save.disabled = false
}
form.addEventListener('submit', e => { e.preventDefault(); send() })
form.addEventListener('invalid', e => { const d = e.target.closest('details'); if (d) d.open = true }, true)
