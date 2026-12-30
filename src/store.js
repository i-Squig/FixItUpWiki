// Everything the wiki knows lives in `entries` as one JSON document per page. Every save also lands in `revisions`.
import { slugify } from './html.js'
import { fold } from '../public/js/calc.js'
export const KINDS = ['car', 'page', 'update', 'code', 'rim', 'part', 'map']
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS entries(kind TEXT, slug TEXT, title TEXT, data TEXT, rev INTEGER DEFAULT 1, updated_at TEXT, updated_by TEXT, deleted INTEGER DEFAULT 0, PRIMARY KEY(kind,slug))`,
  `CREATE TABLE IF NOT EXISTS revisions(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, slug TEXT, rev INTEGER, title TEXT, data TEXT, deleted INTEGER DEFAULT 0, at TEXT, by_id TEXT, by_name TEXT, note TEXT, UNIQUE(kind,slug,rev))`,
  `CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, username TEXT, avatar TEXT, role TEXT DEFAULT 'reader', seen_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id TEXT, expires INTEGER)`,
  `CREATE TABLE IF NOT EXISTS images(name TEXT PRIMARY KEY, bytes BLOB, by_name TEXT, at TEXT)`,
  `CREATE TABLE IF NOT EXISTS pages(path TEXT PRIMARY KEY, stamp TEXT, html TEXT)`,
  `CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v INTEGER)`,
]
let isReady = null, cache = { v: -1, lists: {} }
// First visit ever: make the tables and load the starting content. Safe to run twice.
export function ready(env) {
  return isReady ||= (async () => {
    const seeded = await env.DB.prepare(`SELECT v FROM meta WHERE k='version'`).first().catch(() => null)
    if (seeded) return
    await env.DB.batch(SCHEMA.map(s => env.DB.prepare(s)))
    const seeds = await Promise.all(KINDS.map(async k => { const r = await env.ASSETS.fetch(`https://assets.local/seed/${k}.json`); if (!r.ok) throw new Error('missing seed ' + k); return r.text() }))
    await env.DB.batch([
      ...seeds.map(t => env.DB.prepare(`INSERT OR IGNORE INTO entries(kind,slug,title,data,updated_at,updated_by) SELECT value->>'kind', value->>'slug', value->>'title', value->'data', '', 'Fix it up Wiki on Fandom' FROM json_each(?1)`).bind(t)),
      env.DB.prepare(`INSERT OR IGNORE INTO meta VALUES('version',1)`),
    ])
  })().catch(e => { isReady = null; throw e })
}
// Finished copies of the big pages, so they are only built once after each edit. `stamp` changes with every edit and every new release.
export async function keptPage(env, path, extra) {
  const r = await env.DB.prepare(`SELECT m.v, p.stamp, p.html FROM meta m LEFT JOIN pages p ON p.path=?1 WHERE m.k='version'`).bind(path).first(), stamp = `${r?.v}/${extra}`
  return { stamp, html: r?.stamp === stamp ? r.html : null }
}
export const keepPage = (env, path, stamp, html) => env.DB.prepare(`INSERT OR REPLACE INTO pages VALUES(?1,?2,?3)`).bind(path, stamp, html).run()
const row = r => r && { ...r, data: JSON.parse(r.data) }
export const get = async (env, kind, slug) => row(await env.DB.prepare(`SELECT * FROM entries WHERE kind=?1 AND slug=?2`).bind(kind, slug).first())
const ORDER = { update: `data->>'date' DESC, data->>'order' DESC`, map: `data->>'order'`, rim: `length(title), title` }
export async function list(env, kind) {
  const v = (await env.DB.prepare(`SELECT v FROM meta WHERE k='version'`).first())?.v ?? 0
  if (v !== cache.v) cache = { v, lists: {} }
  if (cache.lists[kind]) return cache.lists[kind]
  // The car list leaves out the long parts, which only a car's own page needs.
  const col = kind === 'car' ? `json_set(json_remove(data,'$.about','$.tunes','$.fits','$.gallery','$.mods'),'$.nTunes',json_array_length(data,'$.tunes'),'$.nFits',json_array_length(data,'$.fits'),'$.nMods',json_array_length(data,'$.mods'))` : 'data'
  const { results } = await env.DB.prepare(`SELECT kind,slug,title,rev,updated_at,updated_by,${col} data FROM entries WHERE kind=?1 AND deleted=0 ORDER BY ${ORDER[kind] || 'title COLLATE NOCASE'}`).bind(kind).all()
  return cache.lists[kind] = results.map(row)
}
export const freeSlug = async (env, kind, title) => {
  const s = slugify(title)
  return !s || await env.DB.prepare(`SELECT 1 FROM entries WHERE kind=?1 AND slug=?2`).bind(kind, s).first() ? null : s
}
// Saves only if nobody saved since `baseRev`. All statements run as one transaction.
export async function save(env, { kind, slug, title, data, baseRev, user, note = '', deleted = 0 }) {
  const at = new Date().toISOString(), json = JSON.stringify(data), q = s => env.DB.prepare(s)
  const bump = q(`UPDATE meta SET v=v+1 WHERE k='version'`)
  if (!baseRev) {
    const r = await env.DB.batch([
      q(`INSERT OR IGNORE INTO entries(kind,slug,title,data,rev,updated_at,updated_by) VALUES(?1,?2,?3,?4,1,?5,?6)`).bind(kind, slug, title, json, at, user.username),
      q(`INSERT OR IGNORE INTO revisions(kind,slug,rev,title,data,at,by_id,by_name,note) SELECT kind,slug,1,title,data,?3,?4,?5,?6 FROM entries WHERE kind=?1 AND slug=?2 AND updated_at=?3`).bind(kind, slug, at, user.id, user.username, note || 'New page'), bump])
    return r[0].meta.changes ? { ok: true } : { conflict: true }
  }
  const r = await env.DB.batch([
    q(`INSERT OR IGNORE INTO revisions(kind,slug,rev,title,data,deleted,at,by_name,note) SELECT kind,slug,rev,title,data,deleted,updated_at,updated_by,'Starting version' FROM entries WHERE kind=?1 AND slug=?2 AND rev=?3`).bind(kind, slug, baseRev),
    q(`INSERT INTO revisions(kind,slug,rev,title,data,deleted,at,by_id,by_name,note) SELECT kind,slug,rev+1,?4,?5,?6,?7,?8,?9,?10 FROM entries WHERE kind=?1 AND slug=?2 AND rev=?3`).bind(kind, slug, baseRev, title, json, deleted, at, user.id, user.username, note),
    q(`UPDATE entries SET title=?4,data=?5,deleted=?6,updated_at=?7,updated_by=?8,rev=rev+1 WHERE kind=?1 AND slug=?2 AND rev=?3`).bind(kind, slug, baseRev, title, json, deleted, at, user.username), bump])
  return r[2].meta.changes ? { ok: true } : { conflict: true }
}
export const history = async (env, kind, slug) => (await env.DB.prepare(`SELECT id,rev,title,data,deleted,at,by_name,note FROM revisions WHERE kind=?1 AND slug=?2 ORDER BY rev DESC LIMIT 60`).bind(kind, slug).all()).results.map(row)
export async function restore(env, kind, slug, rev, user) {
  const [old, now] = [row(await env.DB.prepare(`SELECT * FROM revisions WHERE kind=?1 AND slug=?2 AND rev=?3`).bind(kind, slug, rev).first()), await get(env, kind, slug)]
  if (!old || !now) return { missing: true }
  return save(env, { kind, slug, title: old.title, data: old.data, baseRev: now.rev, user, note: `Went back to version ${rev}` })
}
export const changes = async env => (await env.DB.prepare(`SELECT kind,slug,rev,title,deleted,at,by_name,note FROM revisions WHERE at<>'' AND by_id IS NOT NULL ORDER BY id DESC LIMIT 100`).all()).results
export async function search(env, q) {
  const words = fold(q).split(/\s+/).filter(Boolean); if (!words.length) return []
  const has = t => { t = fold(t); return words.every(w => t.includes(w)) }
  const cars = (await list(env, 'car')).filter(c => has(c.title + ' ' + c.data.real))
  const rest = (await Promise.all(['page', 'part', 'code', 'update', 'map'].map(k => list(env, k)))).flat().filter(e => has(e.title + ' ' + (e.data.body || '') + ' ' + (e.data.how || '') + ' ' + (e.data.markers || []).map(m => m.name).join(' ')))
  return [...cars, ...rest].slice(0, 80)
}
