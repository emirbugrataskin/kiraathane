---
name: Kıraathane
description: Party games for a team's tea break, played at a dark green table with one lime accent.
colors:
  felt: "#0f1f10"
  felt-raised: "#162a17"
  ink: "#ffffff"
  ink-muted: "#9aa39a"
  lime: "#c6f19d"
  lime-ink: "#0f1f10"
  paper: "#ffffff"
  paper-raised: "#ecedec"
  paper-ink: "#0f1f10"
  paper-muted: "#606c60"
  danger: "#ff9b87"
  danger-on-paper: "#a3271a"
  tea: "#c4541c"
typography:
  h1:
    fontFamily: "Sora Variable, system-ui, sans-serif"
    fontSize: "clamp(38px, 3.24vw + 25.4px, 72px)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  h2:
    fontFamily: "Sora Variable, system-ui, sans-serif"
    fontSize: "clamp(30px, 1.72vw + 23.3px, 48px)"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  h3:
    fontFamily: "Sora Variable, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  lead:
    fontFamily: "Figtree Variable, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Figtree Variable, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  small:
    fontFamily: "Figtree Variable, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Figtree Variable, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.01em"
  num:
    fontFamily: "Martian Mono Variable, ui-monospace, monospace"
    fontWeight: 400
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  tv:
    fontFamily: "Sora Variable, system-ui, sans-serif"
    fontSize: "clamp(48px, 5vw, 96px)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.035em"
rounded:
  btn: "2px"
  sm: "8px"
  md: "12px"
  lg: "20px"
  full: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
  "16": "64px"
  "24": "96px"
  "32": "128px"
components:
  button-primary:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.lime-ink}"
    rounded: "{rounded.btn}"
    height: "48px"
    padding: "0 24px"
  button-primary-on-paper:
    backgroundColor: "{colors.paper-ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.btn}"
    height: "48px"
    padding: "0 24px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    height: "48px"
    padding: "0 8px"
  card:
    backgroundColor: "{colors.felt-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "24px"
  card-focal:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    rounded: "{rounded.lg}"
    padding: "24px"
  input:
    backgroundColor: "{colors.felt}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "48px"
    padding: "0 16px"
  pill:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: "32px"
    padding: "0 12px"
---

# Kıraathane design system

The source of truth is `src/index.css` (`@theme` tokens and the component classes). This file explains it. If the two disagree, fix this file.

## Overview

A table in a kıraathane, seen from a seat: a dark green ground like card-table felt, and one white card on it holding whatever the player has to act on right now. One lime accent marks the single main action of each view. Everything else is quiet.

The system was dealt by the [taste-skill](https://github.com/leonxlnx/taste-skill) dealers for a game site and then applied to an app rather than a landing page: palette `forest-pale-lime`, type pairing `sora`, radius family `soft`, button style `block`, mark `wordmark`. The owner chose this over the tea-red and cream palette in PLAN.md. The kıraathane theme lives in the words (Masa, Masa sahibi, Kara tahta, Kıraathane TV, Çaycııı!) and in one drawn object, the tulip tea glass.

What was not taken from taste-skill, because it is written for marketing pages: hero recipes, section templates, imagery rules and its page gate script.

The app is used at a desk during a ten-minute break, mostly on a work laptop, often next to a Zoom window. It has to be readable at a glance and never make a player hunt for what to do next. Mode: operate, not browse.

## Colors

Two grounds, one accent.

- **Felt** (`#0f1f10`) is the page. **Felt raised** (`#162a17`) is the one card surface on it. Text is white; secondary text is `ink-muted`.
- **Paper** (`#ffffff`) is the inverse ground, applied with `.ground-inverse`. It is used for exactly one object per screen: the thing in play (the question card, the reveal, the final ranking). Inside it the action colour becomes the dark ink, so a primary button on paper is dark green with white text.
- **Lime** (`#c6f19d`) is the action colour on felt: the primary button, the focus ring, the time bar, the current letter, "solved" ticks, the answer on Kıraathane TV. It is never a decoration, a background wash or a text highlight.
- **Danger** means something was lost or went wrong (a wrong answer, a penalty, a form error): `#ff9b87` on felt, `#a3271a` on paper. Never red for emphasis.
- **Tea** (`#c4541c`) appears only inside the tea glass drawing.
- **The illustration palette** (`--color-saucer-*`, `gold`, `crust`, `sesame`, `cheese`, `lokum`, `silver`, `copper`, `stamp` in `:root`) belongs to the drawings in `src/rewards/art.tsx` and nowhere else: the classic kıraathane saucer (white, ten red panels, gold sprigs, a black flower in the middle), çay pulu, simit, kaşar, lokum and the three trophies. The owner asked for the real tea saucer in the brand, so these colours exist; they are never used for text, buttons or surfaces.
- **Player colours** are a separate set of twelve (`src/room/colors.ts`), handed out by the host in an order that keeps neighbours apart. They appear only in avatars. There is no violet in the set or anywhere else.

Components read CSS variables (`--bg`, `--card`, `--ink`, `--muted`, `--action`, `--action-ink`, `--line`, `--bad`), not the raw colours, so the same markup works on both grounds. Lines are the ink at 11% (hairline) and 20% (strong).

Contrast (WCAG ratio): white on felt 17.2, muted on felt 6.6 (5.9 on a card), lime on felt 13.5, dark ink on lime 13.5, paper-muted on paper 5.5, danger on felt 8.4, danger on paper 7.3.

## Typography

- **Sora** at weight 400 with tight tracking (−0.035em) for headings, the wordmark and the letters in discs. Never bold.
- **Figtree** for everything read as text and for controls. 500 for labels and buttons.
- **Martian Mono** (`.num`) for anything that is a figure: scores, seconds, table codes, guesses. Always tabular, so numbers do not jump as they change.

The scale in the frontmatter is the whole scale. Text is never smaller than 13px, and 13px is only for labels and pills; body copy is 16px. Sentence case everywhere, in Turkish with correct dotted and dotless i (`toLocaleUpperCase('tr')` when code upper-cases). No all-caps labels, no letter-spaced eyebrows above headings.

`tv` is for Kıraathane TV only, where the answer has to be read through a Zoom share.

**Anton** is not part of the interface. It exists only to paint meme captions onto a canvas in Meme Quiplash (white, black outline, upper case): that look is the genre, and the picture is content, not chrome. Never use it for headings, labels or buttons.

## Layout

- One content column: `.wrap`, 1280px wide with 80px gutters (24px on a phone). The header and every screen share its edges.
- The player's seat: `.seat`, 720px, centred. A running game is one column in the seat: the focal card, then who has answered, then the host's row.
- The lobby and the TV use the 12-column grid inside `.wrap` (5 + 7, 8 + 4).
- A fixed, opaque 72px header (56px on a phone) with a hairline under it: wordmark left, table and game status in the middle, at most two quiet actions right.
- Spacing comes only from the scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Desktop first. Everything must still work at 390px wide: rows wrap, the header drops its text labels, the grid becomes one column.

## Elevation & Depth

There are no shadows. Depth is the two grounds: felt, the slightly lighter card on it, and the white card that sits brightest. Lists inside a card are separated by hairlines (`.rows`), not by boxes. A card never contains another card.

Motion is short and means something: a card enters when the question changes (`enter`, 420ms), a pill pops when a player sits down (`pop`), the input shakes on a wrong answer (`shake`), the last five seconds of a countdown pulse, tea glasses fall on "Çaycııı!", a treat flies to the middle of every screen, earned pul fly into the kese, and a closed tournament raises a podium with trophies dropping onto it under a shower of pul, simit and tea. Reward moments are the one place where the app is allowed to be loud, because the player caused them and they are rare. Buttons step up 1px on hover and sink on press. Nothing animates on scroll. `prefers-reduced-motion` turns all of it off.

## Shapes

- Buttons are blocks: 2px corners, 48px tall (36px small).
- Inputs: 8px. Cards: 20px. Pills and avatars: fully round.
- Icons are drawn for this app in `src/ui/icons.tsx`: 1.5px strokes, round caps, 20px box. No emoji as icons, anywhere.
- The illustrations are the tea glass on its saucer (`TeaGlass`, also the wordmark) and the tea-table drawings in `src/rewards/art.tsx`. The saucer is drawn once, top-down (`TabakG`), and squashed into perspective under the glass. Waiting screens use `TabakLoader`: a steaming glass on a slowly turning saucer that rocks now and then as if stirred.

## Components

All in `src/index.css` under `@layer components`, used by class name.

- **`.btn.btn--primary`**: the filled block. **One per view.** It is the thing the person most likely wants to do next: Masa aç, oyunu başlat, Cevapla, Tahmini kilitle.
- **`.btn.btn--secondary`**: every other action, as an underlined text button. There is no third button style. `.btn--sm` for dense rows, `.btn--wide` for full width.
- **`.card`**: the one container. Add `.ground-inverse` for the focal card of the screen.
- **`.rows`**: a list whose items are a line each with a hairline between them: players, scores, results, choices.
- **`.pill`**: a small rounded label for a status or a person in a crowd ("Masa ABCD", who has answered).
- **`.field` + `.input`**: a visible label above a 48px field; help or error text (`.field__error`) below it. Selects use `.input` too (`ui/SelectField`).
- **`.label`**: the 13px muted line above a heading inside a card ("Soru 3/15 · K ile başlar"). It carries real information, never a decorative kicker.
- **`.num`**, **`.stat`**: figures.
- **Rewards** (`src/rewards/`): `KeseButton` in the header (pul count, bumps when it changes), `KeseSheet` (a `<dialog class="sheet">`: pul, trophy shelf, treats received, latest lines), `IkramBar` (pick a person, then a `.ikram-tile`), and `RewardsLayer`, which plays the treat flight, the pul burst into the kese and the tournament ceremony on every screen including the TV.
- React pieces in `src/ui/`: `Avatar`, `Countdown`, `TimeBar`, `Scoreboard`, `SelectField`, `Notices`, `Waiting`, `CayRain`, `AppHeader`.

A game screen is built from these and nothing else. See `docs/ADDING_A_GAME.md`.

### Game scenes

A game may bring its own scene when the fiction needs one. Vampir Köylü does: a sky that turns from night to day, a moon, a sun, bats, and one house per player on the TV. The rules for such a scene:

- Only existing tokens. Night is the dark ground, day is the paper ground, the sun is `tea`, lit windows are `accent`, boarded windows are `danger`. No new colours, no image files.
- Scene styles live next to the game (`src/games/vampir-koylu/vampir.css`) under one prefix (`vk-`), not in the global sheet.
- Motion tells the story (night falls, a house shudders when its owner dies, votes turn over one at a time) and all of it stops under `prefers-reduced-motion`.
- The scene never carries information on its own: every death, vote and role is also written out in text.

## Do's and Don'ts

Do:

- Put the one thing to act on in the white card, and the one main action in a primary button.
- Say what happened in a sentence the player would say: "Bildin: +850 puan", "En uzak tahmin seninkiydi".
- Use the table's own words: masa, masa sahibi, masadan kaldır, Kara tahta, çay almaya gitti.
- Show numbers in `.num` and format them for Turkish (`1.500`, `2,5`).
- Keep the focus ring. Every control is reachable by keyboard and has a visible label.

Don't:

- Add a colour, a font size, a radius or a button style that is not in the tokens.
- Use lime for decoration, or red for anything but loss and error.
- Use violet, gradients, glows, glass blur or drop shadows.
- Use emoji as icons or bullets.
- Nest cards, or mark a card with a coloured bar on one side.
- Write all-caps labels or eyebrow text above headings.
- Fade things in on scroll, or animate anything that the player did not cause and does not need to notice.
- Show the host anything a player cannot see. The host's row changes the flow only.
