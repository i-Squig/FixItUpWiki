import { esc, picture, slugify } from './html.js'
const safeUrl = u => /^(https?:\/\/|\/(?!\/)|#)/.test(u) ? u : ''
function inline(s) {
  const keep = []
  const hold = h => `\u0000${keep.push(h) - 1}\u0000`
  s = s.replace(/\u0000/g, '')
  s = s.replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`))
  s = s.replace(/\[([^\]]*)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)/g, (m, t, u) => {
    const ok = safeUrl(u)
    return ok ? hold(`<a href="${esc(ok)}"${/^http/.test(ok) ? ' rel="nofollow noopener"' : ''}>`) + t + hold('</a>') : t
  })
  s = esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^\w*])\*([^\s*](?:[^*]*[^\s*])?)\*(?!\w)/g, '$1<em>$2</em>')
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i])
}
const IMG = /^!\[(.*?)\]\((.*?)\)$/
export function md(src) {
  const L = String(src ?? '').replace(/\r/g, '').split('\n'), out = []
  for (let i = 0; i < L.length;) {
    const l = L[i].trim(); let m
    if (!l) { i++; continue }
    if ((m = /^(#{1,5}) (.*)/.exec(l))) { const n = Math.min(6, Math.max(2, m[1].length)); out.push(`<h${n} id="${slugify(m[2])}">${inline(m[2])}</h${n}>`); i++; continue }
    if (IMG.test(l)) {
      const pics = []
      while (i < L.length && (m = IMG.exec(L[i].trim()))) { const p = picture(m[2]); if (p) pics.push(`<figure><img src="${esc(p)}" alt="${esc(m[1])}" loading="lazy"><figcaption>${esc(m[1])}</figcaption></figure>`); i++ }
      out.push(`<div class="shots${pics.length > 1 ? ' many' : ''}">${pics.join('')}</div>`); continue
    }
    if (/^[-*] /.test(l) || /^\d+\. /.test(l)) {
      const ol = /^\d/.test(l), rx = ol ? /^\d+\. (.*)/ : /^[-*] (.*)/, li = []
      while (i < L.length && (m = rx.exec(L[i].trim()))) { li.push(`<li>${inline(m[1])}</li>`); i++ }
      out.push(ol ? `<ol>${li.join('')}</ol>` : `<ul>${li.join('')}</ul>`); continue
    }
    if (l.startsWith('|')) {
      const rows = []
      while (i < L.length && L[i].trim().startsWith('|')) { rows.push(L[i].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())); i++ }
      const head = rows[1]?.every(c => /^:?-+:?$/.test(c)) ? rows.splice(0, 2)[0] : null
      out.push(`<div class="scroll"><table>${head ? `<thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue
    }
    const p = [l]; i++
    while (i < L.length && L[i].trim() && !/^(#{1,5} |[-*] |\d+\. |\||!\[)/.test(L[i].trim())) p.push(L[i++].trim())
    out.push(`<p>${p.map(inline).join('<br>')}</p>`)
  }
  return out.join('\n')
}
