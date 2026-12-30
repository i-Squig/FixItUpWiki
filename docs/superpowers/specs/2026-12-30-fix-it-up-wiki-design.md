# Fix It Up! wiki: design

Status: approved in conversation, 2026-12-30.

## Why
The owner used to run the Fandom wiki for the Roblox game Fix It Up! and found Fandom too limited.
They want their own custom wiki: better features, no ads, their own look.

## Goals
- Every car has one page with picture, price, spawn rate, trade value, tunes and fitment together.
- Each fact is stored once. Pages, tables and calculators all read it.
- Search, sortable/filterable car table, flip profit calculator, rim price calculator, repair guide,
  shops, codes, updates, map hub.
- Anyone can read without signing in. Sign-in is through Roblox only.
- Owner plus editors the owner picks can edit. Every edit shows who made it and can be undone.
- Works on phones. Garage/workshop look. Labelled as unofficial.

## Non-goals (for now)
- Public suggestions with approval (after Roblox approves the app; private mode allows 10 users).
- Live player count.

## Anti-goals
- Made-up numbers. Missing data says it is missing.
- Passing off pre-5.0.0 data as current. Anything not checked since the 2026-12-24 revamp says so.
- Asking for or storing Roblox passwords, or storing more than Roblox user id, username, avatar URL.
- BloxInformer as a source.

## Source and credit
Content comes from https://fix-it-up.fandom.com (CC BY-SA). Credit the wiki and its editors, tune and
fitment authors, and picture uploaders. Adapted text stays CC BY-SA.

## Approaches
1. **Custom site, facts stored as data (picked).** One change updates everywhere; full control of features.
2. Own MediaWiki: visitor editing from day one, but a paid server and the same template limits.

Hosting: Cloudflare (Workers, D1 database, static assets). Needed because Roblox sign-in requires a
server that can hold a secret and a fixed HTTPS return address.

## Sign-in
Roblox OAuth 2.0, authorization code flow with PKCE, state and nonce, scopes `openid profile`.
Client secret lives only in Cloudflare's secret store. Session is a random token in a
Secure, HttpOnly, SameSite=Lax cookie; only its hash is stored.
Roles: owner (set by Roblox user id in config), editor (added by owner), reader (everyone else).

## Builder's calls
Language, libraries, page layout, visual details, database layout.
