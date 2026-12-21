---
name: Kıraathane
description: Party games for a team's tea break, in the Soytarı look: a çay ocağı tile wall, cream ground, sticker cards, okey tiles and the drink mascots (Demli, Telve, Stajyer).
colors:
  bg: "#fff8ef"
  surface: "#ffffff"
  ink: "#2b2240"
  muted: "#6b6180"
  accent: "#ff8c78"
  accent-ink: "#2b2240"
  lemon: "#ffc94d"
  mint: "#5ccfa8"
  cobalt: "#5b3fc4"
  lavender: "#9f86f5"
  line: "#efe4d6"
  dark-bg: "#1d1829"
  dark-surface: "#2a2438"
  dark-ink: "#f5efff"
  dark-muted: "#b3a9c9"
  dark-line: "#3b3350"
  edge-dark: "#0e0a16"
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

The çay ocağı of a kıraathane drawn like a sticker book: a warm cream wall, a red-and-cream awning under the top bar, white cards with a thick ink outline and a hard offset shadow, and one yellow action per view. The game pieces are real table objects: Pasaparola letters and Yalancı answers are ivory **okey taşları** with embossed numbers and the heart dimple, and a round ends with a mascot moment: Demli's tea brews to a deep "TAVŞAN KANI!" and it jumps when you win; it tips off its saucer with a "HAY AKSİ!" when you lose. **Demli**, a talking tea glass on its saucer, greets players on the home page, ponders the lobby vote and counts down before every game. (The tavla Düşeş/Mars moment was retired on 2026-12-19: tavla felt out of place.)

The app is still used at a desk during a ten-minute break, often next to a Zoom window, so it must read at a glance. Mode: operate, not browse.

## Colors

**Renk paleti ve tema (Ayarlar).** The top bar has an Ayarlar button. Its sheet lets each player pick one of the four Soft Neşe accents (Şeftali Mercan `#ff8c78`, the default; Limon Şerbeti `#ffc94d`; Nane Likörü `#5ccfa8`; Lavanta Erik `#9f86f5`) and Açık or Koyu. The choice lives in the player's localStorage (`kiraathane:prefs`), defaults to the device's colour scheme, and is set on `<html>` as `data-palette` and `data-theme` before the first paint (inline script in `index.html`). The accent becomes the action colour and the awning stripe. The light ground is tinted from the accent's 50 tone. The dark ground is the palette's Gece (`#1d1829`, tinted per accent) with ay ışığı ink `#f5efff`, lila-gri muted `#b3a9c9` and `#3b3350` lines. Sticker outlines and hard shadows use `--color-edge`, which stays near-black in dark so cards read as cut paper. Okey tiles, dice and the saucer keep their printed colours in both themes. Source palette: https://claude.ai/artifact/WMLSQiAkvbWYVCuWz5GBGa.

The values below are the default Şeftali, açık.

- **Krem** (`bg #fff8ef`) is the page, **white** (`surface`) is the card. Text is the deep purple **mürekkep** (`#2b2240`), secondary text **sis moru** (`#6b6180`), hairlines `#efe4d6`.
- **Şeftali** (`accent #ff8c78`, or the player's palette) is the action: the primary button and the awning. Text on it is mürekkep.
- **Limon** outlines the current or picked okey tile. **Nane** fills the çaycı time bar and marks a right answer, **danger** a wrong one or an error, **tea** a pass. **Lavanta 700** (`#5b3fc4`; `#c4b2fa` in dark) is the focus ring.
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

- `.btn--primary` (one per view), `.btn--secondary` (underlined text), `.card`, `.rows`, `.pill`, `.field` + `.input`, `.sheet`, `.bubble` (the mascot's speech).
- `.nav` and `.awning`: the top bar with the striped awning; the TV header uses `.awning`.
- `OkeyTile` (`src/ui/okey.tsx`): states `current` (yellow outline, lifts), `done`, `blank`; `--okey-dimple` colours the heart for a result.
- `VotePhase layout="okey"` (`src/games/shared/phases.tsx`): answer choices as big okey tiles on a rack.
- `CayMoment` (`src/ui/CayMoment.tsx`): a round's reveal. Win: tea brews to tavşan kanı (`#a3121f`), Demli jumps, yellow "TAVŞAN KANI!" stamp. Lose: it panics, tips over, tea spreads, red "HAY AKSİ!" stamp.
- `Demli` (`src/ui/Demli.tsx`): çay's mascot (owner's pick, 2026-12-21; it replaced Bıyıklı Bardak Bey): a gold-rimmed ince belli glass with a tea spoon sticking out like a cowlick, big eyes, rosy cheeks, white-gloved noodle arms, on the red-and-white saucer. The three mascots carry no gender cues: no moustache, lipstick, earrings, "Bey" or "Diva". Draw them as cartoons, never plain icons, and keep them cheerful. `mood` = `selam` (waves), `tebrikler` (cheers, tavşan kanı), `hayaksi` (panics), `sayiyor` (counts down), `dusunuyor` (ponders). Each mood has its own motion in `index.css` (`.bb--*`); the spoon bounces for joy and rattles in panic.
- `LaunchCountdown` (`src/app/room/LaunchCountdown.tsx`): 4 seconds before every game, on phones and the TV. Tile-wall backdrop, the game's name on a sticker card, the mascot counting with a speech bubble, an okey tile slamming down 3 (red), 2 (blue), 1 (black), three small glasses filling one per beat, then a "BAŞLA!" stamp. The host engine holds the game paused until `launchAt`, so no timer runs during it.
- Lobby vote (`src/app/room/GameVote.tsx`): players tap a sticker tile for the game they want; voters' faces pop in, the leader gets a wiggling "Masanın gözdesi" ribbon. The host sees the tally in the game list plus a "Gözdeyi seç" shortcut; the TV shows a bar chart. The host still decides.
- `TimeBar` (`src/ui/Countdown.tsx`): the çaycı timer, run by the player's mascot. It walks the bar with a tray of three drinks over its head as time runs out: knees bend, the body squashes on each step and the drink inside sloshes, the spoon (Demli) bounces, the tray follows a beat late, it blinks. With a third of the time left (`cayciPace`) it leans in, frowns, pants and runs; the bar turns coral, sweat, dust and spilled drops fly. At zero it hops onto its saucer and says "Buyrun!". Motion is CSS (`.bbr-*` in `index.css`). The other options (a çırak with an askılı tepsi, a rail-hung tray) are in `docs/design/cayci-kosusu/`.
- **İçeceğine göre tema** (owner's pick, 2026-12-20; canvas in `docs/design/icecek-temasi/`): each player drinks çay, Türk kahvesi or filtre kahve (`usePrefs().drink`, stored with the palette, `data-drink` on `<html>`). Games, rules, palette and dark mode stay; the drink only changes the props:
  - mascot `Mascot` (`src/ui/Mascot.tsx`): çay = **Demli**, Türk kahvesi = **Telve** (a Türk kahvesi fincanı on its tabak: a thin crema level with the rim, never a pile of foam; çini band, gold rim, nazar on the saucer, a lokum in hand), filtre = **Stajyer** (a plain straight karton bardak with a kasket lid; the player's own name on its kraft sleeve, written wrong when it loses: "Kerem" → "Kerim?"). All three share the five moods and are happy types. Telve and Stajyer are generated SVG in `src/ui/drinkArt.ts`.
  - letter tiles `OkeyTile` draws per drink (`src/ui/drinkTiles.tsx`): okey, **lokum** (a 3/4 cube dusted with powdered sugar; gül, limon, nane, fıstıklı; toothpick when right, a bite when wrong) or **latte art** (cup from above, letter in the foam; foam heart when right, spilled when wrong). Answer choices on the rack restyle in CSS (`[data-drink] .okey-choice`).
  - `TimeBar` runner: Demli with tea, Telve with fincans, Stajyer with orders; same `.bbr-*` rig and 1/3 rule.
  - `CayMoment` stamps: TAVŞAN KANI! / HAY AKSİ!, FALIN AÇILDI! / KAHVEN TAŞTI!, TEBRİKLER AD! / misspelled AD?!.
  - Picked under the name when joining a table (`NameGate`), changed any time from the mascot badge in the top bar (`DrinkButton`) or Ayarlar. A change applies at once: a view transition pours the new world out of the badge as a growing circle, tiles flip one by one and the mascot hops in (`.drink-swap`), under a second; the game never waits.
  - TV (karışık masa): the screen wears the drink most players drink (`tableDrink`, ties go çay > kahve > filtre); every seat on the round table keeps its own cup. Players report their drink with the `icecek` action (`PublicRoomState.drinks`); it is decoration only.
- Rewards, avatars, countdowns, Notices, CayRain, TabakLoader: unchanged in role.

### Game scenes

A game may bring its own scene (Vampir Köylü's sky). Styles stay next to the game under one prefix, motion tells the story, and the scene never carries information that is not also written as text.

## Motion

Eye-catching but caused by the player: cards enter, the current okey tile bobs, the mascot cheers or tips over and the stamp slams on a reveal, the 3-2-1 tile slams before a game, votes pop in, treats fly, the tournament podium rises. Nothing animates on scroll. `prefers-reduced-motion` turns all of it off.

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
