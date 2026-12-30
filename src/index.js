import * as S from './store.js'
import * as A from './auth.js'
import * as V from './views/public.js'
import * as E from './views/edit.js'
import { layout } from './views/layout.js'
import { html, slugify, today } from './html.js'
import { SCHEMA, clean } from '../public/js/schema.js'
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; img-src 'self' blob: https://*.rbxcdn.com; form-action 'self' https://*.roblox.com; base-uri 'none'; frame-ancestors 'none'"
const MAX_PIC = 1.5 * 1024 * 1024
const reply = (o, status = 200) => Response.json(o, { status })
const to = p => new Response(null, { status: 303, headers: { location: p } })
const picType = b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? 'png' : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg' : String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP' ? 'webp' : ''
const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }

const KEEP = new Set(['/', '/cars', '/updates', '/credits', '/guides', '/rims', '/repair', '/codes'])
async function handle(req, env) {
  const url = new URL(req.url), path = decodeURIComponent(url.pathname).replace(/(.)\/$/, '$1'), [, a, b, c] = path.split('/')
  if (req.method === 'POST' && req.headers.get('origin') !== url.origin) return new Response('Refused', { status: 403 })
  if (!['GET', 'HEAD', 'POST'].includes(req.method)) return new Response('Not allowed', { status: 405 })
  await S.ready(env)
  if (a === 'img' && b === 'up' && c) {
    const r = await env.DB.prepare(`SELECT bytes FROM images WHERE name=?1`).bind(c).first()
    return r ? new Response(new Uint8Array(r.bytes), { headers: { 'content-type': MIME[c.split('.').pop()] || 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable' } }) : new Response('Not found', { status: 404 })
  }
  if (a === 'auth') {
    if (b === 'logout' && req.method === 'POST') return A.logout(req, url, env)
    if (!A.configured(env) || req.method === 'POST') return to('/login')
    if (b === 'start') return A.start(url, env)
    if (b === 'callback') return A.callback(req, url, env)
  }
  const user = await A.currentUser(req, url, env)
  if (!user && req.method !== 'POST' && KEEP.has(path)) {
    const kept = await S.keptPage(env, path, `${env.VERSION?.id || ''}/${path === '/' ? today() : ''}`)
    if (!kept.html) { const r = await show(req, env, url, path, null); if (r.status !== 200) return r; kept.html = await r.text(); await S.keepPage(env, path, kept.stamp, kept.html) }
    return new Response(kept.html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
  }
  return req.method === 'POST' ? post(req, env, user, a, b, c) : show(req, env, url, path, user)
}

async function show(req, env, url, path, user) {
  const [, a, b, c] = path.split('/'), q = url.searchParams
  const page = (title, body, x = {}) => layout({ title, body, user, path, ...x })
  const missing = () => page('Not found', V.notFound, { status: 404 })
  const L = k => S.list(env, k), one = async (k, s) => { const e = await S.get(env, k, s); return e && !e.deleted ? e : null }

  if (path === '/') { const [cars, updates, codes] = await Promise.all(['car', 'update', 'code'].map(L)); return page('', V.home({ cars, updates, codes, day: Math.floor(Date.now() / 864e5) })) }
  if (a === 'cars' && !b) return page('Cars', V.carList({ cars: await L('car'), user }), { scripts: ['cars'] })
  if (a === 'cars' && !c) { const e = await one('car', b); return e ? page(e.title, V.carPage({ e, user }), { desc: `${e.title} in Fix It Up!: price, trade value, tunes and fitment.` }) : missing() }
  if (path === '/flip') return page('Flip calculator', V.flipPage({ cars: await L('car'), pick: q.get('car') }), { scripts: ['tools'] })
  if (path === '/rims') return page('Rim prices', V.rimsPage({ rims: await L('rim'), user }), { scripts: ['tools'] })
  if (path === '/repair') return page('Repair', V.repairPage({ parts: await L('part'), guide: await one('page', 'repair'), user }))
  if (a === 'guides' && !b) return page('Guides', V.guideList({ pages: await L('page'), user }))
  if (a === 'guides' && !c) { const e = await one('page', b); return e ? page(e.title, V.guidePage({ e, user })) : missing() }
  if (a === 'map' && !c) { const maps = await L('map'), e = b ? maps.find(m => m.slug === b) : maps[0]; return e ? page(e.title, V.mapPage({ maps, e, user }), { scripts: ['map'] }) : missing() }
  if (path === '/codes') return page('Codes', V.codesPage({ codes: await L('code'), user }), { scripts: ['tools'] })
  if (path === '/updates') return page('Updates', V.updatesPage({ updates: await L('update'), user }))
  if (path === '/search') { const s = (q.get('q') || '').slice(0, 80); return page('Search', V.searchPage({ q: s, hits: await S.search(env, s) }), { q: s, noindex: true }) }
  if (path === '/changes') return page('Recent changes', V.changesPage({ rows: await S.changes(env) }), { noindex: true })
  if (path === '/credits') {
    const t = await env.DB.prepare(`SELECT DISTINCT t.value->>'author' a FROM entries, json_each(data,'$.tunes') t WHERE kind='car' AND deleted=0 ORDER BY a COLLATE NOCASE`).all()
    const pictures = await (await env.ASSETS.fetch('https://assets.local/seed/credits.json')).json()
    return page('Credits', V.creditsPage({ tuners: t.results.map(r => r.a).filter(Boolean), pictures }))
  }
  if (path === '/login') return page('Editor sign-in', V.loginPage({ problem: q.get('problem'), to: A.localPath(q.get('to')), on: A.configured(env), user }), { noindex: true })
  if (path === '/editors') return user?.role === 'owner' ? page('Editors', E.editorsPage({ people: (await A.editors(env)).map(p => p.id === user.id ? { ...p, role: 'owner' } : p) }), { noindex: true }) : missing()
  if (a === 'history' && S.KINDS.includes(b) && c) { const e = await S.get(env, b, c); return e ? page('History', E.historyPage({ kind: b, e, rows: await S.history(env, b, c), user }), { noindex: true }) : missing() }
  if ((a === 'edit' && c || a === 'new') && S.KINDS.includes(b)) {
    if (!A.canEdit(user)) return user ? page('Not an editor', html`<section class="band head"><div class="in"><h1>You're not an editor yet</h1><p>Ask the wiki's owner to add ${user.username}.</p></div></section>`, { status: 403 }) : to('/login?to=' + encodeURIComponent(path))
    const e = a === 'edit' ? await S.get(env, b, c) : null; if (a === 'edit' && !e) return missing()
    const lists = b === 'car' ? { rim: (await L('rim')).map(r => r.title) } : b === 'page' ? { group: [...new Set((await L('page')).map(p => p.data.group))] } : {}
    return page('Edit', E.editPage({ kind: b, e, lists }), { scripts: ['edit'], noindex: true })
  }
  return missing()
}

async function post(req, env, user, a, b, c) {
  if (!A.canEdit(user)) return reply({ error: 'You need to be an editor to do that. Sign in again in another tab, then come back.' }, 403)
  if (a === 'upload') {
    if (Number(req.headers.get('content-length')) > MAX_PIC) return reply({ error: 'That picture is too big.' }, 413)
    const buf = new Uint8Array(await req.arrayBuffer()), t = picType(buf)
    if (buf.length > MAX_PIC) return reply({ error: 'That picture is too big.' }, 413)
    if (!t) return reply({ error: 'That file isn\'t a picture this wiki can use.' }, 415)
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('')
    await env.DB.prepare(`INSERT OR IGNORE INTO images VALUES(?1,?2,?3,?4)`).bind(`${h}.${t}`, buf, user.username, new Date().toISOString()).run()
    return reply({ url: `/img/up/${h}.${t}` })
  }
  if (a === 'editors') {
    if (user.role !== 'owner') return reply({ error: 'Only the owner can do that.' }, 403)
    const f = await req.formData(); await A.setRole(env, String(f.get('id')), f.get('role')); return to('/editors')
  }
  if (!S.KINDS.includes(b)) return reply({ error: 'Unknown page.' }, 404)
  if (a === 'restore') { const f = await req.formData(), r = await S.restore(env, b, c, Number(f.get('rev')), user); return r.missing ? reply({ error: 'That version is gone.' }, 404) : to(`/history/${b}/${c}`) }
  let m; try { m = await req.json() } catch { return reply({ error: 'That didn\'t arrive properly. Try again.' }, 400) }
  const title = String(m.title || '').trim().slice(0, 120); if (!title) return reply({ error: 'Give it a name first.' }, 400)
  const note = String(m.note || '').trim().slice(0, 200)
  if (a === 'new') {
    const slug = await S.freeSlug(env, b, title); if (!slug) return reply({ error: slugify(title) ? `There's already a ${SCHEMA[b].name} with that name.` : 'The name needs a letter or number in it.' }, 409)
    const r = await S.save(env, { kind: b, slug, title, data: { ...(b === 'car' && { name: title }), ...clean(b, m.data, null, m.checked, today()) }, user, note })
    return r.ok ? reply({ url: V.URLS[b]({ slug }) }) : reply({ error: 'Someone just made a page with that name.' }, 409)
  }
  if (a === 'edit') {
    const now = await S.get(env, b, c); if (!now) return reply({ error: 'That page is gone.' }, 404)
    const conflict = async () => { const n = await S.get(env, b, c); return reply({ conflict: true, rev: n.rev, by: n.updated_by }, 409) }
    if (now.rev !== m.rev) return conflict()
    const data = m.delete ? now.data : { ...(b === 'car' && { name: title }), ...clean(b, m.data, now.data, m.checked, today()) }
    const r = await S.save(env, { kind: b, slug: c, title, data, baseRev: m.rev, user, note: m.delete ? 'Deleted' : note, deleted: m.delete ? 1 : 0 })
    return r.ok ? reply({ url: m.delete ? `/history/${b}/${c}` : V.URLS[b]({ slug: c }) }) : conflict()
  }
  return reply({ error: 'Unknown page.' }, 404)
}
export default {
  async fetch(req, env) {
    let res
    try { res = await handle(req, env) } catch (e) {
      console.error(e.stack || e)
      res = e instanceof URIError ? new Response('Bad address', { status: 400 }) : new Response('Something went wrong. Try again in a minute.', { status: 500 })
    }
    res = new Response(res.body, res)
    const h = res.headers
    h.set('content-security-policy', CSP); h.set('x-content-type-options', 'nosniff'); h.set('referrer-policy', 'same-origin')
    if (!h.has('cache-control')) h.set('cache-control', 'private, no-cache')
    return res
  },
}
