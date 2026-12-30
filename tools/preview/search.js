// Search for the GitHub Pages copy. It runs in the browser, because Pages has no server to ask.
import { fold } from '../../public/js/calc.js'
import { searchPage } from '../../src/views/public.js'
import { relink } from './links.js'
const base = document.body.dataset.base, q = (new URLSearchParams(location.search).get('q') || '').slice(0, 80), words = fold(q).split(/\s+/).filter(Boolean)
document.querySelector('.top input').value = q
if (words.length) {
  const all = await (await fetch(base + '/search.json')).json()
  document.getElementById('main').innerHTML = relink(String(searchPage({ q, hits: all.filter(e => words.every(w => e.text.includes(w))).slice(0, 80) })), base)
}
