// Makes a read-only copy of the wiki for GitHub Pages: node tools/preview/build.mjs <output folder> [/FixItUpWiki]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { wiki } from '../../test/helpers.js'
import { fold } from '../../public/js/calc.js'
import { relink } from './links.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), out = path.resolve(process.argv[2] || 'preview'), base = process.argv[3] ?? '/FixItUpWiki'
if (fs.existsSync(out) && fs.readdirSync(out).some(f => f !== '.git')) throw new Error(out + ' is not empty')
const write = (f, t) => { f = path.join(out, f); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t) }
for (const d of ['css', 'js', 'fonts', 'img']) fs.cpSync(path.join(root, 'public', d), path.join(out, d), { recursive: true })
fs.rmSync(path.join(out, 'js/edit.js')); fs.rmSync(path.join(out, 'js/schema.js'))
const swap = (f, a, b) => { const t = fs.readFileSync(path.join(out, f), 'utf8'); if (!t.includes(a)) throw new Error(`${f}: no ${a}`); fs.writeFileSync(path.join(out, f), t.replaceAll(a, b)) }
for (const f of fs.readdirSync(path.join(out, 'css'))) swap('css/' + f, 'url(/', `url(${base}/`)
swap('js/tools.js', "'/cars/' + car", `'${base}/cars/' + car + '/'`)
const W = await wiki(), c = W.client()
const page = async (p, want = 200) => {
  const r = await c.go(p); if (r.status !== want) throw new Error(`${p} gave ${r.status}`)
  let t = await r.text()
  // Editing, history and sign-in need the real site.
  t = t.replace(/<p class="editbar">.*?<\/p>/gs, '').replace(/<p class="who">.*?<\/p>(?=<\/div><\/footer>)/s, '<p>This is a read-only preview. Editing with Roblox sign-in comes with the full site.</p>')
  if (!t.includes('read-only preview')) throw new Error(p + ': footer not found')
  return t.replace('<title>', '<meta name="robots" content="noindex"><title>').replace('<body>', `<body data-base="${base}">`)
}
const todo = ['/'], seen = new Set(todo)
for (const p of todo) {
  let t = await page(p)
  for (const [, u] of t.matchAll(/ href="(\/[^"?#]*)/g)) if (!/^\/(img|css|js|fonts|search)\b/.test(u) && !seen.has(u)) { seen.add(u); todo.push(u) }
  if (p === '/flip') t = t.replace('</head>', `<script type="module" src="/js/pick.js"></script></head>`)
  write(path.join(p, 'index.html'), relink(t, base))
}
// "Work out a flip" on a car's page chooses that car. On the full site the server does this.
write('js/pick.js', `const s = document.getElementById('flip-car'), c = new URLSearchParams(location.search).get('car')\nif (c && [...s.options].some(o => o.value === c)) { s.value = c; s.dispatchEvent(new Event('input', { bubbles: true })) }\n`)
write('404.html', relink(await page('/no-such-page', 404), base))
write('search/index.html', relink((await page('/search')).replace('</head>', '<script type="module" src="/js/search.js"></script></head>'), base))
await build({ entryPoints: [path.join(root, 'tools/preview/search.js')], bundle: true, format: 'esm', outfile: path.join(out, 'js/search.js') })
const { results } = await W.db.prepare(`SELECT kind,slug,title,data FROM entries WHERE deleted=0 AND kind<>'rim' ORDER BY title COLLATE NOCASE`).all(), order = ['car', 'page', 'part', 'code', 'update', 'map']
write('search.json', JSON.stringify(results.map(e => ({ ...e, data: JSON.parse(e.data) })).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || (b.data.date && a.kind === 'update' ? b.data.date.localeCompare(a.data.date) : 0)).map(({ kind, slug, title, data: d }) => ({ kind, slug, title, data: kind === 'car' ? { image: d.image, real: d.real } : {}, text: fold(kind === 'car' ? `${title} ${d.real}` : [title, d.body, d.how, ...(d.markers || []).map(m => m.name)].join(' ')) }))))
write('.nojekyll', ''); write('README.md', '# Preview copy\n\nMade by `npm run preview` on the main branch. Don\'t edit it here.\n')
await W.close(); console.log(todo.length + ' pages'); process.exit(0)
