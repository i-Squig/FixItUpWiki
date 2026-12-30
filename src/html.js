export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
export const slugify = s => String(s ?? '').normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
class Safe { constructor(s) { this.s = s } toString() { return this.s } }
export const raw = s => new Safe(s)
const put = v => v == null || v === false ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(put).join('') : esc(v)
// html`...` escapes every value unless it is itself html`...` or raw().
export const html = (t, ...v) => new Safe(t.reduce((a, s, i) => a + s + (i < v.length ? put(v[i]) : ''), ''))
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
export const niceDate = d => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); return m ? `${MONTHS[m[2] - 1]} ${+m[3]}, ${m[1]}` : 'unknown date' }
export const REVAMP = '2026-12-24'
export const isOld = d => !d || d < REVAMP
export const today = () => new Date().toISOString().slice(0, 10)
export const picture = u => /^\/img\/[\w./-]+$/.test(u || '') && !u.includes('..') ? u : ''
