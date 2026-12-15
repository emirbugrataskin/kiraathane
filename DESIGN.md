---
name: Kıraathane
description: Party games for a team's tea break, in the Soytarı look: a çay ocağı tile wall, cream ground, sticker cards, okey tiles and Bardak Bey.
colors:
  bg: "#fff3d6"
  surface: "#ffffff"
  ink: "#1b1430"
  muted: "#5a4f6b"
  accent: "#ffc531"
  accent-ink: "#1b1430"
  tomato: "#ff4b3e"
  mint: "#39c59a"
  cobalt: "#2747d6"
  ivory: "#fbf7ea"
  danger: "#c8322b"
  tea: "#c4541c"
  okey-orange: "#e07a1c"
  okey-red: "#d1352b"
  okey-blue: "#2563c9"
  okey-black: "#1f1a17"
  vk-night: "#241a3d"
typography:
  display:
    fontFamily: "Baloo 2 Variable, system-ui, sans-serif"
    fontWeight: 800
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Figtree Variable, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  num:
    fontFamily: "Martian Mono Variable, ui-monospace, monospace"
    fontFeature: "tnum"
rounded:
  btn: "14px"
  sm: "10px"
  md: "14px"
  lg: "22px"
  full: "999px"
edges:
  edge: "3px solid ink"
  pop-shadow: "5px 5px 0 ink"
  pop-shadow-sm: "3px 3px 0 ink"
---

# Kıraathane design system

The source of truth is `src/index.css` (`@theme` tokens and the component classes). This file explains it. If the two disagree, fix this file.

The look is **Soytarı · Karagözsüz**, chosen by the owner on 2026-12-15 from the options kept in `docs/design/tasarim-secenekleri/` (the canvas files `WebT*` and `MobT*`). The earlier felt-green and lime system is retired; its rules below were rewritten for the new look. The other directions (Kaşif, Büyücü, Karagöz perdesi, the first palettes) are kept there so we can come back to them.

## Overview

The çay ocağı of a kıraathane drawn like a sticker book: a warm cream wall, a red-and-cream awning under the top bar, white cards with a thick ink outline and a hard offset shadow, and one yellow action per view. The game pieces are real table objects: Pasaparola letters and Yalancı answers are ivory **okey taşları** with embossed numbers and the heart dimple, and a round ends with a **tavla** moment: two sixes and a "DÜŞEŞ!" stamp when you win, "MARS OLDUN!" when you lose. **Bardak Bey**, a talking tea glass on its saucer, greets players on the home page.

The app is still used at a desk during a ten-minute break, often next to a Zoom window, so it must read at a glance. Mode: operate, not browse.

## Colors

- **Cream** (`bg #fff3d6`) is the page, **white** (`surface`) is the card. Text is the deep **ink** (`#1b1430`), secondary text `muted`.
- **Yellow** (`accent #ffc531`) is the action: the primary button, the time bar, the current okey tile outline. Text on it is ink.
- **Tomato** is the awning stripe. **Mint** marks a right answer, **danger** (`#c8322b`) a wrong one or an error, **tea** a pass. **Cobalt** is the focus ring.
- **Okey colours** (orange, red, blue, black) are only the numbers and hearts on okey tiles, cycled by position (`src/ui/okeyTone.ts`).
- **Vampir Köylü night** (`--vk-night`) is the one dark place: inside a night frame the ink tokens turn cream (`vampir.css`).
- The saucer and treat palette in `:root` still belongs only to the drawings in `src/rewards/art.tsx`.

Components read CSS variables (`--bg`, `--card`, `--ink`, `--muted`, `--action`, `--action-ink`, `--line`), so `.ground-inverse` and scenes can swap them.

## Typography

- **Baloo 2** at 800 for headings, the wordmark, buttons, okey numbers and stamps: round and friendly.
- **Figtree** for text and controls. **Martian Mono** (`.num`) for every figure.
- Sentence case, correct Turkish i/İ. Okey answer text is upper-cased with `toLocaleUpperCase('tr')`.

## Shapes, edges and depth

- Every card, input, sheet, pill and button has an ink outline (`--edge`, 3px; pills 2px). Focal cards and the primary button carry a hard offset shadow (`--pop-shadow`), never a blur.
- The primary button lifts on hover and sinks into its shadow on press.
- Radii: buttons and inputs 14px, cards 22px, pills round.
- Okey tiles (`.okey`, `OkeyTile`) are ivory with a soft bevel; that bevel and the wood rack (`.okey-rack`) are the only gradients, because they draw a physical object.

## Components

- `.btn--primary` (one per view), `.btn--secondary` (underlined text), `.card`, `.rows`, `.pill`, `.field` + `.input`, `.sheet`, `.bubble` (Bardak Bey's speech).
- `.nav` and `.awning`: the top bar with the striped awning; the TV header uses `.awning`.
- `OkeyTile` (`src/ui/okey.tsx`): states `current` (yellow outline, lifts), `done`, `blank`; `--okey-dimple` colours the heart for a result.
- `VotePhase layout="okey"` (`src/games/shared/phases.tsx`): answer choices as big okey tiles on a rack.
- `TavlaMoment` (`src/ui/Tavla.tsx`): dice roll plus DÜŞEŞ / MARS stamp on a round's reveal.
- `BardakBey` (`src/ui/BardakBey.tsx`): the mascot, sways and steams.
- `TimeBar` (`src/ui/Countdown.tsx`): the çaycı timer. The tea boy walks the bar with two glasses on his tray as time runs out, hurries (and the tray wobbles) for the last five seconds, and stops at zero.
- Rewards, avatars, countdowns, Notices, CayRain, TabakLoader: unchanged in role.

### Game scenes

A game may bring its own scene (Vampir Köylü's sky). Styles stay next to the game under one prefix, motion tells the story, and the scene never carries information that is not also written as text.

## Motion

Eye-catching but caused by the player: cards enter, the current okey tile bobs, dice roll and the stamp slams on a reveal, Bardak Bey sways, treats fly, the tournament podium rises. Nothing animates on scroll. `prefers-reduced-motion` turns all of it off.

## Do's and Don'ts

Do:

- Keep one yellow primary action per view, and the thing in play in the white sticker card.
- Use table objects (okey taşı, tavla zarı, çay bardağı) for game pieces instead of abstract chips.
- Say what happened in a sentence the player would say, and use the table's own words.
- Keep the focus ring and visible labels; okey tiles are `aria-hidden` and the real text sits beside them.

Don't:

- Bring back Karagöz or Hacivat figures in the app (the owner chose the Karagöz-free version).
- Use blurred shadows, glass blur or decorative gradients.
- Use emoji as icons, or yellow for anything but the action.
- Nest cards, or show the host anything a player cannot see.
