# Fix It Up! Wiki Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A custom, editable Fix It Up! wiki on Cloudflare with Roblox-only sign-in, seeded from the Fandom wiki.

**Architecture:** One Cloudflare Worker renders HTML from entries (JSON documents) in a D1 database; small
browser scripts add table filtering, calculators, editors. A Python importer turns the Fandom export into
`public/seed/*.json` and compressed pictures. The Worker creates its tables and loads the seed on first request,
so the owner never runs database commands.

**Tech Stack:** Plain JavaScript modules, Cloudflare Workers + D1 + static assets, wrangler/miniflare for dev and
tests, node:test, Playwright for browser checks. No runtime dependencies.

**Spec:** docs/superpowers/specs/2026-12-30-fix-it-up-wiki-design.md

## Global Constraints
- Sign-in only through Roblox OAuth 2.0, scopes `openid profile`, PKCE S256 + state + nonce.
- Store only Roblox user id, username, avatar URL. Never store Roblox tokens.
- Secrets only in Cloudflare secrets: `ROBLOX_CLIENT_ID`, `ROBLOX_CLIENT_SECRET`, `OWNER_ID`.
- Revamp date is `2026-12-24`; any section dated earlier shows "Before 5.0.0".
- Missing data is shown as missing. Unofficial label and CC BY-SA credit on every page.
- Works at 360px wide. Free Cloudflare plan: few queries per request, small CPU.

## Review Focus
1. Script or HTML in wiki text or a car name: shown as text, never run. (Task 2, 5)
2. Two editors save the same page: second save is refused with their text kept, nothing overwritten. (Task 3, 6)
3. Someone presses Cancel on Roblox, or reuses an old login link: friendly message, not signed in. (Task 4)
4. An editor is removed while signed in: their next save is refused. (Task 4)
5. Names with accents or odd characters (Peçonha, 100/26p) and blank numbers: page opens, calculators show no NaN. (Task 1, 2)

## Data
Entry: `{kind, slug, title, data, summary, rev, updated_at, updated_by}`; kinds `car page update code rim part map`.
Car data: `{name, real, image, topKmh, topMph, spawn, spawnOdds, spawnWas, status, price, priceMin, priceMax, was,
profit, isNew, value:{amount,change,trend,method}, tunes:[{engine,power,boost,ignition,fuel,valve,speed,hp,torque,author}],
fits:[{style,image,rim,fw,fd,ft,rw,rd,rt}], mods:[{name,price}], about, dates:{stats,value,tunes,fits,mods,about}}`.
status: `junkyard | auction | gold | spin | event | staff | offsale | unknown`.

### Task 1: Importer and seed
**Files:** `tools/import.py`, `public/seed/{car,page,update,code,rim,part,map}.json`, `public/img/**`, `test/seed.test.js`
- [ ] Test: 218 cars with unique slugs, each image file exists; 102 values, 85 tunes, fits total matches source count
      minus reported unmatched; no `[[`, `{{`, `'''` left in any text; `Hennor Peçonha F5` slug is `hennor-peconha-f5`.
- [ ] Importer writes seed + `public/seed/credits.json` (picture -> uploader) and prints anything it could not match.

### Task 2: Shared logic
**Files:** `public/js/calc.js`, `src/md.js`, `src/html.js`, `test/logic.test.js`
**Produces:** `flip({buy,parts,multiplier,sell}) -> {cost,sale,profit}|null`, `rimPrice(factor,diameter,width) -> number|null`,
`money(n)`, `parseMoney(s)`, `oddsText`, `md(src) -> safe html`, `esc(s)`, `slugify(s)`.
- [ ] Tests: `flip({buy:10000,parts:2000,multiplier:1.5}).profit === 3000`; blank or negative input -> null;
      `rimPrice(0.075,18,260) === 351`; `md('<script>')` and `[x](javascript:..)` come out inert.

### Task 3: Store
**Files:** `src/store.js`, `test/store.test.js`
**Produces:** `ready(env)`, `get(env,kind,slug)`, `list(env,kind)`, `save(env,{kind,slug,title,data,baseRev,user,note}) -> {ok}|{conflict}`,
`history`, `restore`, `remove`, `search`.
- [ ] Tests: seed loads once; save bumps rev and records author; stale `baseRev` -> conflict and no change; restore brings
      old data back as a new revision; removed entry can be restored.

### Task 4: Roblox sign-in
**Files:** `src/auth.js`, `test/auth.test.js` (local stand-in for Roblox)
**Produces:** `start`, `callback`, `logout`, `currentUser(req,env)`, `canEdit(user)`.
- [ ] Tests: full login sets HttpOnly cookie and role; wrong state, cancelled consent, bad nonce -> not signed in; OWNER_ID is
      owner; demoted editor refused on next save; cross-site POST refused; stored rows contain no Roblox token.

### Task 5: Public pages
**Files:** `src/index.js`, `src/views/*.js`, `test/pages.test.js`
Routes: `/ /cars /cars/:slug /flip /rims /repair /guides /guides/:slug /map /map/:slug /codes /updates /search /changes /credits /login`.
- [ ] Tests: every route 200, every car page 200, unknown 404, hostile title escaped, old data labelled.

### Task 6: Editing
**Files:** `src/views/edit.js`, `public/js/edit.js`, `public/js/mapedit.js`
Routes: `/edit/:kind/:slug /new/:kind /history/:kind/:slug /editors /upload`.
- [ ] Tests: reader gets 403; editor saves a price and it shows on car page and table; undo; owner promotes/demotes;
      upload rejects non-images and files over 1.5 MB; conflict page keeps the typed text.

### Task 7: Look and browser check
- [ ] Playwright at 1280 and 375 wide: no sideways scroll, no console errors, filter/sort/calculators/map/edit work.

### Task 8: Setup guide and delivery
- [ ] `SETUP.md` in plain words: Cloudflare, Roblox registration, secrets, first owner sign-in, adding editors, review video.
