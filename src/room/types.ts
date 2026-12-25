import { isRecord } from '../lib/storage';
import { IKRAM_IDS, type IkramId } from '../rewards/catalog';
import type { LedgerEvent } from '../rewards/rules';
import type { PlayerId, PlayerInfo } from '../games/types';
import type { TransportKind } from '../net/transport';
import { parseMasaState, parseMasaAction, type MasaAction, type MasaState } from './masa';


/** What a player drinks: it decides their mascot, their tiles and their moments (see `ui/drink.tsx`). */
export const DRINK_IDS = ['cay', 'kahve', 'filtre'] as const;
export type Drink = (typeof DRINK_IDS)[number];
export const isDrink = (v: unknown): v is Drink => DRINK_IDS.includes(v as Drink);

export interface RoomPlayer extends PlayerInfo {
  joinedAt: number;
}

export interface SessionScores {
  /** Running totals across all games played at this table (the "kara tahta"). */
  totals: Record<PlayerId, number>;
  gamesPlayed: number;
  last: { gameId: string; scores: Record<PlayerId, number> } | null;
}

export interface CayEvent {
  by: PlayerId;
  /** Host time of the call. */
  at: number;
  /** Increases with every call, so clients can tell a new one from a re-sent snapshot. */
  n: number;
}

/** Everything the host knows. Lives in the host's tab and in its localStorage. */
export interface HostState {
  v: 1;
  code: string;
  hostId: PlayerId;
  createdAt: number;
  rngState: number;
  rev: number;
  players: RoomPlayer[];
  pubKeys: Record<PlayerId, JsonWebKey>;
  kicked: PlayerId[];
  lastSeq: Record<PlayerId, number>;
  selectedGameId: string;
  settings: Record<string, unknown>;
  session: SessionScores;
  cay: CayEvent | null;
  game: HostGame | null;
  /** Rewards and treats, newest last (see `src/rewards`). Missing in tables saved before rewards. */
  ledger?: LedgerEvent[];
  /**
   * A "TV masası": the host's tab is only the shared screen and the remote for the game flow. The
   * host takes no seat, so games never deal it in or wait for its answer.
   */
  screen?: boolean;
  /** Which game each player would like to play next (lobby only; cleared when a game starts). */
  votes?: Record<PlayerId, string>;
  /** What each player drinks; a player who never said drinks çay. Only decoration, never game state. */
  drinks?: Record<PlayerId, Drink>;
  /** Set when this is a table for a sit-down game (see `masa.ts`); party tables have none. */
  masa?: MasaState;
  /** The host's snapshot signing key for this table; made on first start, kept across refreshes. */
  signKey?: { publicJwk: JsonWebKey; privateJwk: JsonWebKey };
}

export interface HostGame {
  id: string;
  state: unknown;
  /** Players dealt into this game; everyone else at the table is a spectator. */
  participants: PlayerId[];
  /** Host wall-clock time when the pause started, or null while running. */
  pausedAt: number | null;
  /** Total milliseconds spent paused so far. */
  pausedTotal: number;
  finished: boolean;
  scores: Record<PlayerId, number> | null;
  /**
   * Host wall-clock time when the start countdown ends. Until then the game is held paused
   * (`pausedAt` is set), so no timer runs while everyone watches 3, 2, 1.
   */
  launchAt?: number;
  /** How many of the game's pul movements are in the ledger already (see `GameModule.hareketler`). */
  odenen?: number;
}

/** What everybody at the table (and the TV) sees. Sent as a full snapshot on every change. */
export interface PublicRoomState {
  code: string;
  hostId: PlayerId;
  hostPubKey: JsonWebKey;
  /** Verifies the host's snapshot signatures. Players pin the first one they see. */
  hostSignKey: JsonWebKey;
  players: PublicPlayer[];
  kicked: PlayerId[];
  /** True when the host runs the table from the TV screen and has no seat (see `HostState.screen`). */
  screen?: boolean;
  selectedGameId: string;
  /** Settings of the selected game. */
  settings: unknown;
  /** True while the host is loading content for a game that is about to start. */
  starting: boolean;
  session: SessionScores;
  cay: CayEvent | null;
  /** Lobby votes: player id to the game they would like to play next. Only seated players. */
  votes?: Record<PlayerId, string>;
  /** What each seated player drinks (missing = çay). The TV dresses itself in the most common one. */
  drinks?: Record<PlayerId, Drink>;
  /** Identifies this table across code reuse, so a kese never applies an entry twice. */
  tableId?: string;
  /** The last few rewards and treats; each kese applies the ones meant for it. */
  ledger?: LedgerEvent[];
  /** Chairs, chat and queue of a sit-down table (see `masa.ts`). */
  masa?: MasaState;
  game: PublicGame | null;
  /** Revision of the last private message sent to each player, so a lost one can be re-requested. */
  privRevs: Record<PlayerId, number>;
}

export interface PublicPlayer extends PlayerInfo {
  online: boolean;
}

export interface PublicGame {
  id: string;
  pub: unknown;
  participants: PlayerId[];
  pausedAt: number | null;
  pausedTotal: number;
  finished: boolean;
  scores: Record<PlayerId, number> | null;
  /** See `HostGame.launchAt`: while set, clients show the start countdown. */
  launchAt?: number;
}

/** Payload of an `action` envelope. Game actions are always sent encrypted. */
export type WireAction =
  | { k: 'game'; gameId: string; a: unknown }
  | { k: 'cay' }
  | { k: 'ikram'; to: PlayerId; item: IkramId }
  /** A lobby vote for the next game; `null` takes the vote back. */
  | { k: 'oy'; gameId: string | null }
  /** The player's drink, so the TV can seat everyone with their own cup. */
  | { k: 'icecek'; drink: Drink }
  /** Chairs, chat and rematch at a sit-down table. */
  | MasaAction;

export function parseWireAction(raw: unknown): WireAction | null {
  if (!isRecord(raw)) return null;
  if (raw.k === 'cay') return { k: 'cay' };
  if (raw.k === 'oy' && (raw.gameId === null || (typeof raw.gameId === 'string' && raw.gameId.length <= 40))) return { k: 'oy', gameId: raw.gameId };
  if (raw.k === 'icecek' && isDrink(raw.drink)) return { k: 'icecek', drink: raw.drink };
  if (raw.k === 'ikram' && typeof raw.to === 'string' && IKRAM_IDS.includes(raw.item as IkramId)) return { k: 'ikram', to: raw.to, item: raw.item as IkramId };
  if (raw.k === 'game' && typeof raw.gameId === 'string') return { k: 'game', gameId: raw.gameId, a: raw.a };
  return parseMasaAction(raw);
}

export type RoomStatus =
  /** Opening the channel. */
  | 'connecting'
  /** Connected, but no snapshot from a host yet: wrong code, or the host is away. */
  | 'searching'
  | 'joined'
  | 'kicked'
  | 'error';

export type RoomRole = 'host' | 'player' | 'stage';

/** What the React UI renders from: identical shape for host, player and TV. */
export interface RoomView {
  status: RoomStatus;
  error: string | null;
  code: string;
  me: PlayerId;
  role: RoomRole;
  transport: TransportKind;
  pub: PublicRoomState | null;
  /** This player's private view of the running game. */
  priv: unknown;
  hostOnline: boolean;
  /** Add to Date.now() to estimate the host's wall clock. */
  clockOffset: number;
}

export interface HostCommands {
  selectGame(gameId: string): void;
  setSettings(gameId: string, settings: unknown): void;
  startGame(): void;
  pause(): void;
  resume(): void;
  skip(): void;
  endGame(): void;
  backToLobby(): void;
  playAgain(): void;
  kick(playerId: PlayerId): void;
  /** Close the kara tahta as a tournament: trophies to the top three, then a fresh board. */
  closeTournament(): void;
  /** Close a sit-down table for good; a game still running counts as given up. */
  closeTable(): void;
}

export interface RoomApi {
  dispatchGame(action: unknown): void;
  cay(): void;
  /** Send someone at the table a treat, paid from this player's kese. */
  ikram(to: PlayerId, item: IkramId): void;
  /** Vote for the game this player would like to play next; `null` takes the vote back. */
  vote(gameId: string | null): void;
  /** Tell the table what this player drinks. */
  drink(drink: Drink): void;
  /** Change this player's name at the table (the identity in storage is the caller's job). */
  rename(name: string): void;
  /** Chairs, chat and rematch at a sit-down table. */
  masa(action: MasaAction): void;
  /** Present only in the host's tab. */
  host: HostCommands | null;
}

/** Minimum gap between two "Çaycııı!" calls by the same player. */
export const CAY_COOLDOWN_MS = 10_000;
export const MAX_NAME_LENGTH = 20;
export const MAX_PLAYERS_AT_TABLE = 30;
/** How long the 3, 2, 1 countdown before a game lasts. */
export const LAUNCH_MS = 4_000;

/** Shallow structural check of a snapshot's public state: enough to render without crashing. */
export function parsePublicRoomState(raw: unknown): PublicRoomState | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.code !== 'string' || typeof raw.hostId !== 'string' || !isRecord(raw.hostPubKey)) return null;
  if (!isRecord(raw.hostSignKey)) return null;
  if (!Array.isArray(raw.players) || !Array.isArray(raw.kicked) || !isRecord(raw.session) || !isRecord(raw.privRevs)) return null;
  if (typeof raw.selectedGameId !== 'string') return null;
  for (const p of raw.players) {
    if (!isRecord(p) || typeof p.id !== 'string' || typeof p.name !== 'string' || typeof p.color !== 'string') return null;
  }
  if (raw.game !== null) {
    if (!isRecord(raw.game) || typeof raw.game.id !== 'string' || !Array.isArray(raw.game.participants)) return null;
  }
  if (raw.masa === undefined) return raw as unknown as PublicRoomState;
  const masa = parseMasaState(raw.masa);
  return masa && ({ ...raw, masa } as unknown as PublicRoomState);
}
