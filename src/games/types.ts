import type { FC } from 'react';
import type { Rng } from '../lib/rng';
import type { PlayerId } from '../net/protocol';

export type { PlayerId };

export interface PlayerInfo {
  id: PlayerId;
  name: string;
  color: string;
}

/**
 * Game time in host-epoch milliseconds. It stands still while the host has paused the game,
 * so deadlines stored in game state never need adjusting.
 */
export interface Clock {
  now(): number;
}

/** Loads static JSON from `public/content/`. Callers validate what they get. */
export interface ContentLoader {
  load(path: string): Promise<unknown>;
}

export interface GameCtx {
  /** Game time (see `Clock`). */
  now: number;
  /** Seeded randomness: the only source of randomness game logic may use. */
  rng: Rng;
}

export interface InitCtx<Settings> extends GameCtx {
  players: PlayerInfo[];
  settings: Settings;
  content: ContentLoader;
}

/** What the shell shows in the top bar for any game. */
export interface GameStatus {
  /** Deadline of the current phase in game time, if a countdown is running. */
  deadline?: number | null;
  /** Running scores of this game. */
  scores?: Record<PlayerId, number>;
  /** Short progress text, e.g. "Soru 3/15". */
  label?: string;
}

export interface PlayerScreenProps<A, Pub, Priv> {
  pub: Pub;
  /** Null for spectators and until the first private message arrives. May lag `pub` briefly. */
  priv: Priv | null;
  me: PlayerId;
  players: PlayerInfo[];
  dispatch(action: A): void;
  clock: Clock;
}

export interface StageScreenProps<Pub> {
  pub: Pub;
  players: PlayerInfo[];
  clock: Clock;
}

/** How well the people at the table know each other. */
export type Familiarity = 'az' | 'orta' | 'cok';

export interface PlayTime {
  min: number;
  max: number;
}

/** Catalogue text for a game: everything needed to pick it without opening a table. */
export interface GameGuide {
  /** One line, shown under the title in lists. */
  tagline: string;
  /** How a game goes, in order, one sentence each. */
  steps: readonly string[];
  /** A few words for what kind of game it is: "Bilgi", "Blöf", "Yaratıcı". */
  tags: readonly string[];
  /** The player count where the game is at its best (inside min/maxPlayers). */
  bestPlayers: readonly [number, number];
  /** How well it works at each level of acquaintance: 0 poorly, 1 fine, 2 well, 3 at its best. */
  familiarity: Readonly<Record<Familiarity, 0 | 1 | 2 | 3>>;
  /** One sentence for why to pick it, shown by the recommender. */
  pitch: string;
}

/** Pul changing hands inside a game: minus is paid in, plus is won. */
export interface PulHareketi {
  ne: HareketTuru;
  pul: Record<PlayerId, number>;
}
export const HAREKETLER = ['kart', 'cinko', 'ikinci', 'tombala', 'iade'] as const;
export type HareketTuru = (typeof HAREKETLER)[number];

/** What the Salon and the table's own screen need to know about a sit-down game. */
export interface MasaSpec<Pub> {
  /** Chairs; with `acik`, the most who can sit down. */
  seats: number;
  /**
   * An open table: no chairs to fill, the game starts with whoever is there and people come and go
   * (`addPlayer`, `leave`). The table's owner sets up every new game and nobody's absence stops it.
   */
  acik?: true;
  /** Open tables: who to show first of the many at the table. */
  yakin?(pub: Pub): PlayerId[];
  /** Open tables: can someone who sits down now still get into this game? */
  kapida?(pub: Pub): boolean;
  /** Open tables: does this player lose something by leaving now? */
  oynuyor?(pub: Pub, id: PlayerId): boolean;
  /** Open tables: about to win; their strip lights up. */
  sicak?(pub: Pub, id: PlayerId): boolean;
  /** The numbers a player may want to ask the table about ("52 çekildi mi?"). */
  sorulacak?(pub: Pub, id: PlayerId): number[];
  /** One line about the picked settings ("Hamle başı 60 sn"). */
  settingsLabel(settings: unknown): string;
  /** The position as a short text, for the small board in the Salon. */
  board(pub: Pub): string;
  /** That small board; without a position it shows the start. */
  Mini: FC<{ board?: string | undefined }>;
  /** What a player's strip says under the name ("Sıra sende"). */
  line(pub: Pub, id: PlayerId, me: PlayerId): string;
  /** Whose turn it is, or null. */
  turn(pub: Pub): PlayerId | null;
  /** For a game with a clock per player: what each has left (ms) while it is not running. */
  left?(pub: Pub, id: PlayerId): number | null;
  /** How the game ended, as one sentence without names, and the word to stamp over it. */
  ending(pub: Pub): { stamp: string; text: string } | null;
}

/**
 * A game is a folder under `src/games/<id>/` exporting one of these, plus a line in `registry.ts`.
 *
 * The host's browser owns the state `S`. Players send actions `A`; the host runs them through
 * `reduce` and publishes `publicView` to everyone and `privateView` (encrypted) to each player.
 * `init`, `reduce`, `tick` and the hooks below must be pure: no Date.now(), no Math.random(),
 * and "nothing changed" is signalled by returning the very same state object.
 */
export interface GameModule<S, A, Settings, Pub, Priv> {
  id: string;
  /** Turkish display name. */
  title: string;
  description: string;
  /** Debug-only module: hidden from the lobby in production once real games exist. */
  debug?: boolean;
  minPlayers: number;
  maxPlayers: number;
  defaultSettings: Settings;
  SettingsForm?: FC<{ value: Settings; onChange(v: Settings): void }>;

  init(ctx: InitCtx<Settings>): S | Promise<S>;
  reduce(state: S, action: A & { playerId: PlayerId }, ctx: GameCtx): S;
  /** Called by the host about every 250 ms while the game runs; advances on deadlines. */
  tick?(state: S, now: number, rng: Rng): S;
  publicView(state: S): Pub;
  privateView(state: S, playerId: PlayerId): Priv | null;
  isFinished(state: S): boolean;
  finalScores(state: S): Record<PlayerId, number>;

  // --- Additions to the interface in PLAN.md (see docs/DECISIONS.md) ---

  /** Validate an action received from the network. Return null to drop it silently. */
  parseAction(raw: unknown): A | null;
  /** Validate/clamp settings coming from the settings form or from storage. */
  parseSettings(raw: unknown): Settings;
  /**
   * The set of connected players changed. Games keep it in state so "has everyone answered?"
   * only waits for people who are actually here.
   */
  setOnline?(state: S, online: PlayerId[], ctx: GameCtx): S;
  /** A player sat down mid-game. Omit to make late joiners spectators. */
  addPlayer?(state: S, player: PlayerInfo, ctx: GameCtx): S;
  /** Host pressed "turu atla": end the current phase now. */
  skip?(state: S, ctx: GameCtx): S;
  /** Generic header info derived from the public view. */
  status?(pub: Pub): GameStatus;
  /**
   * Host pressed "oyunu bitir" before the game was over. A game with secrets can use this to
   * turn its cards over (the result of this is what `finalScores` and the last view are taken from).
   */
  stop?(state: S): S;
  /**
   * How a finished game ended, for games that are not won on points ("köy kazandı").
   * Lower case, no full stop; null falls back to "the top scorer won".
   */
  resultTitle?(pub: Pub): string | null;

  /** What the game catalogue and the recommender show before anyone opens a table. */
  guide?: GameGuide;
  /**
   * How long one game takes with these settings and this many players, in whole minutes.
   * `max` is every timer running out; `min` is a table that answers briskly. Pure.
   */
  estimateMinutes?(settings: Settings, players: number): PlayTime;

  /**
   * Set for a sit-down game: played on a masa with this many chairs, not picked in the lobby.
   * The first chair of a game starts it; the engine rotates who that is on every rematch.
   */
  masa?: MasaSpec<Pub>;
  /** A seated player left the table for good: end the game in the others' favour. */
  leave?(state: S, playerId: PlayerId): S;
  /** Open tables: this player has something at stake, so their chair is kept while the game runs. */
  keepsSeat?(state: S, playerId: PlayerId): boolean;
  /**
   * For a game played for pul: everything paid in and out so far, oldest first, only ever growing.
   * The engine writes each one into the table's ledger once. Such a game gives no other reward.
   */
  hareketler?(state: S): readonly PulHareketi[];

  PlayerScreen: FC<PlayerScreenProps<A, Pub, Priv>>;
  StageScreen: FC<StageScreenProps<Pub>>;
  /**
   * Something to keep from a finished game, shown with the final scores (e.g. the winning memes).
   * `stage` is true on the TV, where nothing can be clicked.
   */
  Summary?: FC<{ pub: Pub; players: PlayerInfo[]; stage: boolean }>;
}

/**
 * A module with its type parameters erased, as stored in the registry. The shell only ever
 * passes a game's own data back to it, so the erasure is sound; `defineGame` is the single
 * place where the cast happens.
 */
export type RegisteredGame = GameModule<unknown, unknown, unknown, unknown, unknown>;

export function defineGame<S, A, Settings, Pub, Priv>(module: GameModule<S, A, Settings, Pub, Priv>): RegisteredGame {
  return module as unknown as RegisteredGame;
}
