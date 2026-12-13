# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** the owner's own software development team. They play together during the tea break
  while on a Zoom call. About 90% join from a work computer in a desktop browser.
- **Secondary (confirmed):** other teams in the same company, who will open their own tables once
  the first team uses it. Some of them are not developers, so nothing in the product may assume
  technical knowledge to open a table, sit at one, or play.
- One person at each table is the **host** ("masa sahibi"): they open the table, pick the game and
  start it, and are also a player. Everyone else joins with a four-letter code.
- An optional shared screen ("Kıraathane TV") is shown to the whole call through Zoom screen share.

## Product Purpose

A place for a team to play short multiplayer party games together in a break: quiz, estimation,
bluffing, hidden-role and drawing games. Success is a team that opens a table in under a minute,
plays a round or two in a ten to fifteen minute break, and comes back the next day.

## Positioning

It runs with no server of its own and no accounts: a static site on GitHub Pages, with one
player's browser acting as the authority for the game. A team can fork it, add its own questions
through a pull request, and host its own copy for free. Private information (roles, answers) is
encrypted per player even though every message travels over a shared broadcast channel.

## Operating Context

- Played during a live Zoom call; talking happens on the call, not in the product.
- Work computers on a corporate network: external font or script hosts may be blocked.
- A session is several short games in a row at one table, with a running score across games.
- The host may share the TV tab on Zoom, so the host's own player tab is often in the background.
- Development and testing happen in several tabs of one browser, with no account at all.

## Capabilities and Constraints

- **Confirmed constraint: no server, no accounts.** GitHub Pages plus Supabase Realtime
  (broadcast and presence only). No sign-in screen, no player accounts, no database tables.
- **Confirmed constraint: desktop first.** The player screen is a centred column of about 720px;
  the TV screen must read at 1080p through a Zoom screen share. Mobile only has to work.
- Eight games are planned (PLAN.md section 2). Pasaparola and Tahmin Pokeri ship first.
- Tables are identified by a four-letter code without the letters O and I.
- Without Supabase settings the site runs in local mode: tabs of one browser only.
- From PLAN.md, not confirmed as durable constraints: the interface is in Turkish and uses
  coffee-house terms (masa, masa sahibi, Kıraathane TV, kara tahta, "Çaycııı!"); content is
  workplace-safe; the host cannot be changed during a session.

## Brand Commitments

- Name: **Kıraathane** (repository and URL slug `kiraathane`).
- The coffee-house theme lives in the words and in small touches (the tea glass, the chalk
  scoreboard, the "Çaycııı!" button), not in a fixed palette: the owner chose to take the palette
  and the type pairing from the taste-skill dealer rather than from PLAN.md.
- Tone: fun and lively, but not childish.

## Evidence on Hand

- `PLAN.md`: the full product and technical plan, including the rules of all eight games.
- `public/content/pasaparola.json` (211 questions) and `public/content/tahmin-pokeri.json`
  (114 questions), written for this product.
- No user research, usage data, testimonials or screenshots exist yet. Do not invent any.

## Product Principles

1. **A table in under a minute.** A name and a code are the only things anyone types to start.
2. **The game is playable without the TV.** The shared screen adds atmosphere, never information
   a player needs.
3. **Nobody can peek.** What belongs to one player never appears in clear text on the wire.
4. **A dropped player never blocks the table.** Every phase ends on its deadline regardless.
5. **Adding content is a pull request.** Questions are plain JSON that a teammate can edit.

## Accessibility & Inclusion

- Keyboard first: the answer field takes focus on its own and Enter submits.
- Sound is optional and off by default.
- Respect `prefers-reduced-motion`. No required standard has been set beyond that.
