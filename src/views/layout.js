import { html, raw, niceDate, isOld } from '../html.js'
import { canEdit } from '../auth.js'
export const GAME = 'https://www.roblox.com/games/72712036210947'
const NAV = [['/cars', 'Cars'], ['/repair', 'Repair'], ['/guides', 'Guides'], ['/map', 'Map'], ['/flip', 'Flip calculator'], ['/rims', 'Rim prices'], ['/codes', 'Codes'], ['/updates', 'Updates']]
// The look. 'game' matches the game's own menus. 'blue' is the petrol blue look. Change this one word to switch.
const THEME = 'game'
export const json = (id, v) => raw(`<script type="application/json" id="${id}">${JSON.stringify(v).replace(/</g, '\\u003c')}</script>`)
export const stamp = d => isOld(d) ? html`<span class="stamp old" title="Not checked since update 5.0.0">Before 5.0.0, ${niceDate(d)}</span>` : html`<span class="stamp">Updated ${niceDate(d)}</span>`
export const editBar = (user, kind, slug) => html`<p class="editbar">${canEdit(user) && html`<a class="btn small" href="/edit/${kind}/${slug}">Edit</a>`}<a href="/history/${kind}/${slug}">History</a></p>`
export const addNew = (user, kind, label) => canEdit(user) && html`<p class="editbar"><a class="btn small" href="/new/${kind}">${label}</a></p>`
export function layout({ title, body, user, path = '', q = '', scripts = [], desc = '', status = 200, noindex }) {
  const page = html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title ? title + ' | ' : ''}Fix It Up! wiki</title><meta name="description" content="${desc || 'Fan-made wiki for the Roblox game Fix It Up!: car prices, trade values, tunes, fitments, guides and maps.'}">
${noindex && html`<meta name="robots" content="noindex">`}<link rel="icon" href="${THEME === 'game' ? '/img/icon-game.svg' : '/img/icon.svg'}" type="image/svg+xml"><link rel="stylesheet" href="/css/site.css">${THEME === 'game' && html`<link rel="stylesheet" href="/css/theme-game.css">`}
${['menu', ...scripts].map(s => html`<script type="module" src="/js/${s}.js"></script>`)}</head>
<body><a class="skip" href="#main">Skip to the page</a>
<header class="top"><div class="in"><a class="mark" href="/">Fix It Up! <span>wiki</span></a>
<form action="/search" role="search"><input type="search" name="q" value="${q}" placeholder="Search" aria-label="Search the wiki"></form>
<button id="menu" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
<nav id="nav">${NAV.map(([h, t]) => html`<a href="${h}"${path === h || path.startsWith(h + '/') ? raw(' aria-current="page"') : ''}>${t}</a>`)}</nav></div></header>
<main id="main">${body}</main>
<footer class="foot"><div class="in"><p>This is a fan-made wiki. It isn't run by Roblox or by .workspace, who make the game. <a href="${GAME}">Play Fix It Up! on Roblox</a></p>
<p>Much of the text comes from the <a href="https://fix-it-up.fandom.com/wiki/Fix_it_up_Wiki">Fix it up Wiki on Fandom</a> and is shared under <a href="https://www.fandom.com/licensing">CC BY-SA</a>. <a href="/credits">Full credits</a></p>
<p class="who"><a href="/changes">Recent changes</a> ${user ? html`<span>Signed in as ${user.username}</span>${user.role === 'owner' && html`<a href="/editors">Editors</a>`}<form method="post" action="/auth/logout"><button class="link">Sign out</button></form>` : html`<a href="/login?to=${encodeURIComponent(path || '/')}">Editor sign-in</a>`}</p></div></footer></body></html>`
  return new Response(String(page), { status, headers: { 'content-type': 'text/html; charset=utf-8' } })
}
