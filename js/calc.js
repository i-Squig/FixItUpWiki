// Shared by the server and the browser.
export function parseMoney(s) {
  if (typeof s === 'number') return Number.isFinite(s) ? s : null
  const t = String(s ?? '').trim().toLowerCase().replace(/[€\s,]/g, '')
  const m = /^(\d+(?:\.\d+)?|\.\d+)([km]?)$/.exec(t)
  return m ? Number(m[1]) * ({ k: 1e3, m: 1e6 }[m[2]] || 1) : null
}
export function money(n) {
  if (n == null || !Number.isFinite(n)) return '–'
  return (n < 0 ? '-' : '') + '€' + Math.round(Math.abs(n)).toLocaleString('en-US')
}
export function short(n) {
  if (n == null || !Number.isFinite(n)) return '–'
  const a = Math.abs(n)
  return '€' + (a >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : a >= 1e4 ? +(n / 1e3).toFixed(0) + 'K' : n.toLocaleString('en-US'))
}
// Sale price is the buying price times the car's multiplier, unless a real sale price is given.
export function flip({ buy, parts, multiplier, sell }) {
  const b = parseMoney(buy), p = String(parts ?? '').trim() === '' ? 0 : parseMoney(parts)
  if (b == null || p == null) return null
  const s = String(sell ?? '').trim() === '' ? (multiplier > 0 ? b * multiplier : null) : parseMoney(sell)
  if (s == null) return null
  return { cost: b + p, sale: s, profit: s - b - p }
}
export function rimPrice(factor, diameter, width) {
  const [f, d, w] = [factor, diameter, width].map(Number)
  return f > 0 && d > 0 && w > 0 ? Math.round(f * d * w * 100) / 100 : null
}
export const fold = s => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
