import { createRng, type Rng } from '../lib/rng';
import { cleanLine, normalizeTr } from '../lib/text';
import { isRecord } from '../lib/storage';
import { startTicker, type StartTicker, type StopTicker } from '../lib/ticker';
import { decryptJson, deriveSharedKey, encryptJson, generateSigningKeyPair, importSigningKey, signText } from '../net/crypto';
import type { Envelope, PlayerId, SnapshotBody } from '../net/protocol';
import type { Transport } from '../net/transport';
import type { ContentLoader, GameCtx, PlayerInfo, RegisteredGame } from '../games/types';
import type { GameLookup } from '../games/registry';
import { IKRAM_COOLDOWN_MS, LEDGER_SIZE } from '../rewards/catalog';
import { gameRewards, tournamentRewards, type LedgerEvent } from '../rewards/rules';
import { assignColor } from './colors';
import type { HostStorage } from './hostStorage';
import type { Identity } from './identity';
import {
  CAY_COOLDOWN_MS,
  LAUNCH_MS,
  MAX_NAME_LENGTH,
  MAX_PLAYERS_AT_TABLE,
  parseWireAction,
  type HostCommands,
  type HostGame,
  type HostState,
  type PublicRoomState,
  type RoomApi,
  type RoomStatus,
  type RoomView,
  type WireAction,
} from './types';

export interface HostEngineOptions {
  /** A table previously created with `createHostState` and saved to `storage`. */
  state: HostState;
  identity: Identity;
  transport: Transport;
  findGame: GameLookup;
  defaultGameId: string;
  storage: HostStorage;
  content: ContentLoader;
  onView(view: RoomView): void;
  /** Short Turkish message for the host (e.g. "not enough players"). */
  onNotice?(message: string): void;
  now?: () => number;
  ticker?: StartTicker;
  /** Minimum gap between two snapshots (PLAN 4.9: at most 10 per second). */
  flushMs?: number;
  tickMs?: number;
  /** An unchanged snapshot is re-sent this often, for clock sync and to heal lost messages. */
  heartbeatMs?: number;
  /**
   * After a start that finds a game in progress (the host refreshed the page), how long the game
   * keeps its old idea of who is here. Presence arrives a moment after connecting; without this
   * the game would see an empty table for that moment and close the round on everyone.
   */
  presenceGraceMs?: number;
  /** Length of the 3, 2, 1 countdown before a game; 0 starts games at once. */
  launchMs?: number;
}

export function createHostState(
  code: string,
  host: Identity,
  color: string,
  defaultGameId: string,
  now: number,
  seed: number,
  options: { screen?: boolean } = {},
): HostState {
  const screen = options.screen === true;
  return {
    v: 1,
    code,
    hostId: host.id,
    createdAt: now,
    rngState: seed >>> 0,
    rev: 0,
    // A TV masası host is the screen, not a seat: nobody to deal into games or wait for.
    players: screen ? [] : [{ id: host.id, name: cleanLine(host.name, MAX_NAME_LENGTH) || 'Masa sahibi', color, joinedAt: now }],
    ...(screen ? { screen: true } : {}),
    pubKeys: {},
    kicked: [],
    lastSeq: {},
    selectedGameId: defaultGameId,
    settings: {},
    session: { totals: {}, gamesPlayed: 0, last: null },
    cay: null,
    game: null,
    ledger: [],
  };
}

/**
 * The single source of truth for a table. Runs only in the host's tab.
 *
 * Players send actions; the engine validates them, runs the game's pure `reduce`, and publishes
 * a full public snapshot plus per-player encrypted private views. Every change is also written
 * to localStorage so the host can refresh the page without ending the game.
 *
 * All inputs (network messages, host commands, timer ticks) go through one serial queue,
 * because decryption and content loading are asynchronous and must not interleave.
 */
export class HostEngine {
  private state: HostState;
  private readonly identity: Identity;
  private readonly transport: Transport;
  private readonly findGame: GameLookup;
  private readonly storage: HostStorage;
  private readonly content: ContentLoader;
  private readonly onView: (view: RoomView) => void;
  private readonly onNotice: (message: string) => void;
  private readonly now: () => number;
  private readonly ticker: StartTicker;
  private readonly flushMs: number;
  private readonly tickMs: number;
  private readonly heartbeatMs: number;
  private readonly presenceGraceMs: number;
  private readonly launchMs: number;
  /** False while a resumed game still waits to learn who is really here (see `presenceGraceMs`). */
  private presenceSettled = true;
  private settleTimer: ReturnType<typeof setTimeout> | null = null;

  private status: RoomStatus = 'connecting';
  private error: string | null = null;
  private online = new Set<PlayerId>();
  private starting = false;
  private disposed = false;

  private queue: Promise<void> = Promise.resolve();
  /** Outgoing messages, in order: signing and encrypting are async, but nothing may overtake. */
  private outbox: Promise<void> = Promise.resolve();
  private signer: CryptoKey | null = null;
  private readonly keys = new Map<PlayerId, Promise<CryptoKey | null>>();
  private readonly lastCayAt = new Map<PlayerId, number>();
  private readonly lastIkramAt = new Map<PlayerId, number>();

  private dirty = false;
  private forceSnapshot = true;
  private readonly forcePrivate = new Set<PlayerId>();
  private readonly lastPrivJson = new Map<PlayerId, string>();
  private privRevs: Record<PlayerId, number> = {};
  private lastPubJson = '';
  private lastPub: PublicRoomState | null = null;
  private lastFlushAt = 0;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private storageWarned = false;

  private stopTick: StopTicker | null = null;
  private stopHeartbeat: StopTicker | null = null;
  private unsubscribe: (() => void)[] = [];

  constructor(options: HostEngineOptions) {
    this.identity = options.identity;
    this.transport = options.transport;
    this.findGame = options.findGame;
    this.storage = options.storage;
    this.content = options.content;
    this.onView = options.onView;
    this.onNotice = options.onNotice ?? (() => undefined);
    this.now = options.now ?? Date.now;
    this.ticker = options.ticker ?? startTicker;
    this.flushMs = options.flushMs ?? 100;
    this.tickMs = options.tickMs ?? 250;
    this.heartbeatMs = options.heartbeatMs ?? 5000;
    this.presenceGraceMs = options.presenceGraceMs ?? 3000;
    this.launchMs = options.launchMs ?? LAUNCH_MS;

    // Jump ahead so nothing we publish after a restore can look older than what clients hold.
    const state: HostState = { ...options.state, rev: options.state.rev + 10 };
    if (state.game && !this.findGame(state.game.id)) state.game = null;
    if (!this.findGame(state.selectedGameId)) state.selectedGameId = options.defaultGameId;
    const name = cleanLine(this.identity.name, MAX_NAME_LENGTH);
    state.players = state.players.map((p) => (p.id === state.hostId && name !== '' ? { ...p, name } : p));
    this.state = state;
    this.online.add(state.hostId);
  }

  /** What the host's own UI calls. Mirrors what a player's session offers, plus host commands. */
  readonly api: RoomApi = {
    dispatchGame: (action) => {
      this.enqueue(() => {
        const game = this.state.game;
        if (game) this.applyAction(this.state.hostId, { k: 'game', gameId: game.id, a: action });
      });
    },
    cay: () => this.enqueue(() => this.applyAction(this.state.hostId, { k: 'cay' })),
    ikram: (to, item) => this.enqueue(() => this.applyAction(this.state.hostId, { k: 'ikram', to, item })),
    vote: (gameId) => this.enqueue(() => this.applyAction(this.state.hostId, { k: 'oy', gameId })),
    drink: (drink) => this.enqueue(() => this.applyAction(this.state.hostId, { k: 'icecek', drink })),
    rename: (name) =>
      this.enqueue(() => {
        const clean = cleanLine(name, MAX_NAME_LENGTH);
        const me = this.state.players.find((p) => p.id === this.state.hostId);
        if (!me || clean === '' || me.name === clean) return;
        me.name = this.uniqueName(clean, me.id);
        this.touch();
      }),
    host: this.buildCommands(),
  };

  async start(): Promise<void> {
    this.emitView(null);
    try {
      const saved = this.state.signKey;
      this.signer = saved ? await importSigningKey(saved.privateJwk).catch(() => null) : null;
      if (!this.signer) {
        // New table, or the saved key is unreadable: a new key (players re-pin on their next join).
        const fresh = await generateSigningKeyPair();
        this.state.signKey = fresh;
        this.signer = await importSigningKey(fresh.privateJwk);
        this.persist();
      }
    } catch {
      this.status = 'error';
      this.error = 'Bu tarayıcı imza anahtarı üretemedi (güvenli bağlantı gerekir).';
      this.emitView(null);
      return;
    }
    this.unsubscribe.push(
      this.transport.onMessage((msg) => this.enqueue(() => this.handle(msg))),
      this.transport.onPresence((ids) => this.enqueue(() => this.setPresence(ids))),
    );
    try {
      await this.transport.connect(this.state.code, this.state.hostId);
    } catch (err) {
      if (this.disposed) return;
      this.status = 'error';
      this.error = err instanceof Error ? err.message : 'Bağlantı kurulamadı.';
      this.emitView(null);
      return;
    }
    if (this.disposed) return;

    this.status = 'joined';
    this.stopTick = this.ticker(() => this.enqueue(() => this.tick()), this.tickMs);
    this.stopHeartbeat = this.ticker(() => {
      this.forceSnapshot = true;
      this.scheduleFlush();
    }, this.heartbeatMs);
    const resumed = this.state.game !== null && !this.state.game.finished;
    if (resumed && this.presenceGraceMs > 0) {
      this.presenceSettled = false;
      this.settleTimer = setTimeout(() => {
        this.settleTimer = null;
        this.enqueue(() => {
          this.presenceSettled = true;
          this.applyOnline();
          this.touch();
        });
      }, this.presenceGraceMs);
    }
    this.enqueue(() => {
      this.applyOnline();
      this.touch();
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopTick?.();
    this.stopHeartbeat?.();
    if (this.flushTimer !== null) clearTimeout(this.flushTimer);
    if (this.settleTimer !== null) clearTimeout(this.settleTimer);
    for (const off of this.unsubscribe) off();
    this.persist();
    this.transport.disconnect();
  }

  /** Resolves once everything queued so far has been processed (used by tests). */
  idle(): Promise<void> {
    return this.queue.then(() => this.outbox);
  }

  // ---------------------------------------------------------------------------------------------
  // Input queue
  // ---------------------------------------------------------------------------------------------

  private enqueue(job: () => void | Promise<void>): void {
    this.queue = this.queue.then(async () => {
      if (this.disposed) return;
      try {
        await job();
      } catch (err) {
        // A bug in one game must not take the table down with it.
        console.error('[kiraathane] host engine job failed', err);
      }
    });
  }

  private handle(msg: Envelope): void | Promise<void> {
    if (msg.from === this.state.hostId) return;
    if (msg.t === 'hello') return this.onHello(msg);
    if (msg.t === 'action') return this.onAction(msg);
    // Snapshots and privates only ever come from a host; another host on this code is ignored.
  }

  private async onHello(msg: Extract<Envelope, { t: 'hello' }>): Promise<void> {
    const s = this.state;
    if (msg.role === 'stage' || s.kicked.includes(msg.from)) {
      this.forceSnapshot = true;
      this.scheduleFlush();
      return;
    }

    const name = cleanLine(msg.name, MAX_NAME_LENGTH);
    if (name === '' || !isEcPublicKey(msg.pubKey)) return;

    // The first key we hear for a seat is that seat's key. A hello with another key is someone
    // else claiming the seat: taking it would hand them this player's private view and votes.
    const known = s.pubKeys[msg.from];
    if (known && (known.x !== msg.pubKey.x || known.y !== msg.pubKey.y)) return;

    const existing = s.players.find((p) => p.id === msg.from);
    if (existing) {
      // Anyone can repeat a seat's hello (the key is public). Renaming needs proof of the key.
      if (existing.name !== name && (await this.provesName(msg, name))) existing.name = this.uniqueName(name, msg.from);
    } else {
      if (s.players.length >= MAX_PLAYERS_AT_TABLE) return;
      s.players.push({
        id: msg.from,
        name: this.uniqueName(name, msg.from),
        color: assignColor(
          msg.color,
          s.players.map((p) => p.color),
        ),
        joinedAt: this.now(),
      });
    }

    if (!known) {
      s.pubKeys[msg.from] = { kty: 'EC', crv: 'P-256', x: msg.pubKey.x, y: msg.pubKey.y };
      this.keys.delete(msg.from);
    }

    this.addToRunningGame(msg.from);
    this.forcePrivate.add(msg.from);
    this.forceSnapshot = true;
    this.touch();
  }

  /** The hello carries `{ n: name, c: code }` encrypted with this seat's key. */
  private async provesName(msg: Extract<Envelope, { t: 'hello' }>, name: string): Promise<boolean> {
    if (!msg.proof) return false;
    const key = await this.keyFor(msg.from);
    if (!key) return false;
    try {
      const proof = await decryptJson(key, msg.proof);
      return isRecord(proof) && proof.c === this.state.code && typeof proof.n === 'string' && cleanLine(proof.n, MAX_NAME_LENGTH) === name;
    } catch {
      return false;
    }
  }

  private async onAction(msg: Extract<Envelope, { t: 'action' }>): Promise<void> {
    const from = msg.from;
    if (!this.state.players.some((p) => p.id === from)) return;
    if (msg.seq <= (this.state.lastSeq[from] ?? 0)) return;

    // Every action is encrypted with the sender's key: that is what proves who sent it (the
    // `from` field is just text). The sequence number is inside too, so an old message cannot be
    // replayed under a new number.
    if (!msg.enc) return;
    const key = await this.keyFor(from);
    if (!key) return;
    let body: unknown;
    try {
      body = await decryptJson(key, msg.enc);
    } catch {
      return;
    }
    if (!isRecord(body) || body.s !== msg.seq) return;
    if (msg.seq <= (this.state.lastSeq[from] ?? 0)) return;

    const action = parseWireAction(body.a);
    if (!action) return;

    this.state.lastSeq[from] = msg.seq;
    this.applyAction(from, action);
  }

  private setPresence(ids: string[]): void {
    const next = new Set<PlayerId>(ids);
    next.add(this.state.hostId);
    if (next.size === this.online.size && [...next].every((id) => this.online.has(id))) return;
    this.online = next;
    this.applyOnline();
    this.touch();
  }

  private tick(): void {
    this.launchIfDue();
    const running = this.runningGame();
    if (!running || !running.module.tick) return;
    const { game, module } = running;
    const tick = module.tick;
    if (!tick) return;
    const next = this.withRng((rng) => tick(game.state, this.gameNow(), rng));
    if (next === game.state) return;
    game.state = next;
    this.afterGameChange();
  }

  // ---------------------------------------------------------------------------------------------
  // Actions and host commands
  // ---------------------------------------------------------------------------------------------

  private applyAction(from: PlayerId, action: WireAction): void {
    if (action.k === 'cay') {
      const now = this.now();
      if (now - (this.lastCayAt.get(from) ?? -Infinity) < CAY_COOLDOWN_MS) return;
      this.lastCayAt.set(from, now);
      this.state.cay = { by: from, at: now, n: (this.state.cay?.n ?? 0) + 1 };
      this.touch();
      return;
    }

    if (action.k === 'oy') {
      const s = this.state;
      // Votes are for the lobby: once a game runs they would only be noise.
      if (this.starting || (s.game && !s.game.finished)) return;
      if (!s.players.some((p) => p.id === from)) return;
      if (action.gameId === null) s.votes = without(s.votes ?? {}, from);
      else if (this.findGame(action.gameId)) s.votes = { ...(s.votes ?? {}), [from]: action.gameId };
      else return;
      this.touch();
      return;
    }

    if (action.k === 'icecek') {
      const s = this.state;
      if (!s.players.some((p) => p.id === from) || (s.drinks?.[from] ?? 'cay') === action.drink) return;
      s.drinks = { ...(s.drinks ?? {}), [from]: action.drink };
      this.touch();
      return;
    }

    if (action.k === 'ikram') {
      const now = this.now();
      if (action.to === from || !this.state.players.some((p) => p.id === action.to)) return;
      if (now - (this.lastIkramAt.get(from) ?? -Infinity) < IKRAM_COOLDOWN_MS) return;
      this.lastIkramAt.set(from, now);
      this.record({ t: 'ikram', from, to: action.to, item: action.item });
      this.touch();
      return;
    }

    const running = this.runningGame();
    if (!running || running.game.id !== action.gameId || !running.game.participants.includes(from)) return;
    const { game, module } = running;
    const parsed = module.parseAction(action.a);
    if (parsed === null || typeof parsed !== 'object') return;

    const next = this.withCtx((ctx) => module.reduce(game.state, { ...parsed, playerId: from }, ctx));
    if (next === game.state) return;
    game.state = next;
    this.afterGameChange();
  }

  private buildCommands(): HostCommands {
    const run = (job: () => void | Promise<void>) => this.enqueue(job);
    return {
      selectGame: (gameId) =>
        run(() => {
          if (this.state.game || this.starting || !this.findGame(gameId)) return;
          this.state.selectedGameId = gameId;
          this.touch();
        }),
      setSettings: (gameId, settings) =>
        run(() => {
          const module = this.findGame(gameId);
          if (!module || this.starting) return;
          this.state.settings[gameId] = module.parseSettings(settings);
          this.touch();
        }),
      startGame: () => run(() => this.startGame()),
      pause: () =>
        run(() => {
          const running = this.runningGame();
          if (!running) return;
          running.game.pausedAt = this.now();
          this.touch();
        }),
      resume: () =>
        run(() => {
          const game = this.state.game;
          if (!game || game.finished || game.pausedAt === null) return;
          // Resuming during the start countdown simply starts the game now.
          delete game.launchAt;
          game.pausedTotal += Math.max(0, this.now() - game.pausedAt);
          game.pausedAt = null;
          this.touch();
        }),
      skip: () =>
        run(() => {
          const running = this.runningGame();
          const skip = running?.module.skip;
          if (!running || !skip) return;
          running.game.state = this.withCtx((ctx) => skip(running.game.state, ctx));
          this.afterGameChange();
        }),
      endGame: () =>
        run(() => {
          const game = this.state.game;
          const module = game ? this.findGame(game.id) : undefined;
          if (!game || !module || game.finished) return;
          if (module.stop) game.state = safely(() => module.stop?.(game.state) ?? game.state, game.state);
          this.finish(game, module);
          this.touch();
        }),
      backToLobby: () =>
        run(() => {
          if (!this.state.game?.finished) return;
          this.state.game = null;
          this.touch();
        }),
      playAgain: () =>
        run(() => {
          if (!this.state.game?.finished) return;
          this.state.game = null;
          return this.startGame();
        }),
      kick: (playerId) =>
        run(() => {
          const s = this.state;
          if (playerId === s.hostId || !s.players.some((p) => p.id === playerId)) return;
          s.players = s.players.filter((p) => p.id !== playerId);
          s.kicked.push(playerId);
          s.pubKeys = without(s.pubKeys, playerId);
          s.lastSeq = without(s.lastSeq, playerId);
          s.session.totals = without(s.session.totals, playerId);
          if (s.votes) s.votes = without(s.votes, playerId);
          if (s.drinks) s.drinks = without(s.drinks, playerId);
          this.keys.delete(playerId);
          this.lastPrivJson.delete(playerId);
          // From the running game's point of view a removed player is simply gone for good.
          this.applyOnline();
          this.forceSnapshot = true;
          this.touch();
        }),
      closeTournament: () =>
        run(() => {
          const s = this.state;
          if (this.starting || (s.game && !s.game.finished) || s.session.gamesPlayed < 1) return;
          const seated = new Set(s.players.map((p) => p.id));
          const totals = Object.fromEntries(Object.entries(s.session.totals).filter(([id]) => seated.has(id)));
          const result = tournamentRewards(totals);
          if (!result) {
            this.onNotice('Turnuva için kara tahtada en az iki oyuncu olmalı.');
            return;
          }
          this.record({ t: 'turnuva', games: s.session.gamesPlayed, ...result });
          s.session = { totals: {}, gamesPlayed: 0, last: null };
          s.game = null;
          this.touch();
        }),
    };
  }

  /** Add an entry to the table's ledger; every kese at the table picks up its own part. */
  private record(event: DistributiveOmit<LedgerEvent, 'n'>): void {
    const ledger = this.state.ledger ?? [];
    const n = (ledger.at(-1)?.n ?? 0) + 1;
    this.state.ledger = [...ledger, { ...event, n } as LedgerEvent].slice(-LEDGER_SIZE);
  }

  private async startGame(): Promise<void> {
    const s = this.state;
    if (this.starting || (s.game && !s.game.finished)) return;
    const module = this.findGame(s.selectedGameId);
    if (!module) return;

    const players: PlayerInfo[] = s.players
      .filter((p) => this.online.has(p.id))
      .map((p) => ({ id: p.id, name: p.name, color: p.color }));
    if (players.length < module.minPlayers) {
      this.onNotice(`${module.title} için en az ${module.minPlayers} kişi gerekli (masada ${players.length} kişi var).`);
      return;
    }
    if (players.length > module.maxPlayers) {
      this.onNotice(`${module.title} en fazla ${module.maxPlayers} kişiyle oynanır (masada ${players.length} kişi var).`);
      return;
    }

    this.starting = true;
    s.game = null;
    this.touch();

    const settings = module.parseSettings(s.settings[module.id] ?? module.defaultSettings);
    let initial: unknown;
    try {
      const rng = createRng(s.rngState);
      initial = await module.init({ players, settings, rng, now: this.now(), content: this.content });
      s.rngState = rng.state;
    } catch (err) {
      console.error('[kiraathane] game init failed', err);
      this.starting = false;
      this.onNotice(`${module.title} başlatılamadı: içerik yüklenemedi. Bağlantını kontrol edip tekrar dene.`);
      this.touch();
      return;
    }
    if (this.disposed) return;

    this.starting = false;
    const now = this.now();
    // The game is dealt now but held still for the countdown, so it never opens out of nowhere.
    s.game = {
      id: module.id,
      state: initial,
      participants: players.map((p) => p.id),
      pausedAt: this.launchMs > 0 ? now : null,
      pausedTotal: 0,
      finished: false,
      scores: null,
      ...(this.launchMs > 0 ? { launchAt: now + this.launchMs } : {}),
    };
    s.votes = {};
    this.applyOnline();
    this.afterGameChange();
  }

  // ---------------------------------------------------------------------------------------------
  // Game helpers
  // ---------------------------------------------------------------------------------------------

  /** The start countdown is over: let the game's clock run. */
  private launchIfDue(): void {
    const game = this.state.game;
    if (!game || game.finished || game.launchAt === undefined) return;
    const now = this.now();
    if (now < game.launchAt) return;
    if (game.pausedAt !== null) game.pausedTotal += Math.max(0, now - game.pausedAt);
    game.pausedAt = null;
    delete game.launchAt;
    this.applyOnline();
    this.afterGameChange();
  }

  /** The game and its module, only while it is actually running (not paused, not finished). */
  private runningGame(): { game: HostGame; module: RegisteredGame } | null {
    const game = this.state.game;
    if (!game || game.finished || game.pausedAt !== null) return null;
    const module = this.findGame(game.id);
    return module ? { game, module } : null;
  }

  /** Game time: host wall clock minus all time spent paused; frozen during a pause. */
  private gameNow(): number {
    const game = this.state.game;
    const wall = this.now();
    if (!game) return wall;
    return (game.pausedAt ?? wall) - game.pausedTotal;
  }

  private withRng<T>(fn: (rng: Rng) => T): T {
    const rng = createRng(this.state.rngState);
    try {
      return fn(rng);
    } finally {
      this.state.rngState = rng.state;
    }
  }

  private withCtx<T>(fn: (ctx: GameCtx) => T): T {
    return this.withRng((rng) => fn({ now: this.gameNow(), rng }));
  }

  private addToRunningGame(playerId: PlayerId): void {
    const game = this.state.game;
    const module = game ? this.findGame(game.id) : undefined;
    const player = this.state.players.find((p) => p.id === playerId);
    if (!game || !module || !player || game.finished || game.participants.includes(playerId)) return;
    const addPlayer = module.addPlayer;
    if (!addPlayer) return;
    if (game.participants.length >= module.maxPlayers) return;
    game.state = this.withCtx((ctx) => addPlayer(game.state, { id: player.id, name: player.name, color: player.color }, ctx));
    game.participants.push(playerId);
    this.applyOnline();
    this.afterGameChange();
  }

  /** Tell the game who is actually here, so it never waits for someone who left. */
  private applyOnline(): void {
    if (!this.presenceSettled) return;
    const game = this.state.game;
    const module = game ? this.findGame(game.id) : undefined;
    const setOnline = module?.setOnline;
    if (!game || !module || !setOnline || game.finished) return;
    const atTable = new Set(this.state.players.map((p) => p.id));
    const online = game.participants.filter((id) => atTable.has(id) && this.online.has(id));
    const next = this.withCtx((ctx) => setOnline(game.state, online, ctx));
    if (next === game.state) return;
    game.state = next;
    this.afterGameChange();
  }

  private afterGameChange(): void {
    const game = this.state.game;
    const module = game ? this.findGame(game.id) : undefined;
    if (game && module && !game.finished && module.isFinished(game.state)) this.finish(game, module);
    this.touch();
  }

  /** Close the game and add its scores to the table's running totals, exactly once. */
  private finish(game: HostGame, module: RegisteredGame): void {
    const raw = module.finalScores(game.state);
    const scores: Record<PlayerId, number> = {};
    for (const id of game.participants) {
      const value = raw[id];
      scores[id] = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 0;
    }
    game.finished = true;
    game.pausedAt = null;
    game.scores = scores;

    const session = this.state.session;
    for (const [id, value] of Object.entries(scores)) {
      if (this.state.players.some((p) => p.id === id)) session.totals[id] = (session.totals[id] ?? 0) + value;
    }
    session.gamesPlayed += 1;
    session.last = { gameId: game.id, scores };
    this.record({ t: 'oyun', gameId: game.id, ...gameRewards(scores) });
  }

  private uniqueName(name: string, ownId: PlayerId): string {
    const taken = new Set(this.state.players.filter((p) => p.id !== ownId).map((p) => normalizeTr(p.name)));
    if (!taken.has(normalizeTr(name))) return name;
    for (let n = 2; n < 100; n++) {
      const candidate = `${name.slice(0, MAX_NAME_LENGTH - 3)} ${n}`;
      if (!taken.has(normalizeTr(candidate))) return candidate;
    }
    return name;
  }

  private keyFor(playerId: PlayerId): Promise<CryptoKey | null> {
    const cached = this.keys.get(playerId);
    if (cached) return cached;
    const pubKey = this.state.pubKeys[playerId];
    if (!pubKey) return Promise.resolve(null);
    const derived = deriveSharedKey(this.identity.privateJwk, pubKey).catch(() => null);
    this.keys.set(playerId, derived);
    return derived;
  }

  // ---------------------------------------------------------------------------------------------
  // Publishing
  // ---------------------------------------------------------------------------------------------

  /** Something changed: persist and publish soon. */
  private touch(): void {
    this.dirty = true;
    this.scheduleFlush();
  }

  private scheduleFlush(): void {
    if (this.flushTimer !== null || this.disposed) return;
    const wait = Math.max(0, this.flushMs - (Date.now() - this.lastFlushAt));
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.flush();
    }, wait);
  }

  private flush(): void {
    if (this.disposed || this.status !== 'joined') return;
    this.lastFlushAt = Date.now();

    const s = this.state;
    const game = s.game;
    const module = game ? this.findGame(game.id) : undefined;
    const rev = s.rev + 1;

    // Private views: only re-sent to a player when theirs changed (or they just said hello).
    const outgoing: { id: PlayerId; value: unknown }[] = [];
    let hostPriv: unknown = null;
    for (const p of s.players) {
      const value = game && module ? safely(() => module.privateView(game.state, p.id), null) : null;
      if (p.id === s.hostId) {
        hostPriv = value;
        continue;
      }
      const json = JSON.stringify(value ?? null);
      if (json !== this.lastPrivJson.get(p.id) || this.forcePrivate.has(p.id)) {
        this.lastPrivJson.set(p.id, json);
        this.privRevs[p.id] = rev;
        outgoing.push({ id: p.id, value });
      }
    }
    this.forcePrivate.clear();
    this.privRevs = Object.fromEntries(
      s.players.filter((p) => p.id !== s.hostId).map((p) => [p.id, this.privRevs[p.id] ?? 0]),
    );

    let pub = this.buildPublic(module);
    const pubJson = JSON.stringify(pub);
    const changed = pubJson !== this.lastPubJson;
    if (changed) {
      s.rev = rev;
      this.lastPubJson = pubJson;
      this.lastPub = pub;
    } else if (this.lastPub) {
      // Keep the same object so the UI does not re-render on heartbeats.
      pub = this.lastPub;
    }

    if (this.dirty || changed) this.persist();
    this.dirty = false;

    if (changed || this.forceSnapshot) {
      const snapshot: SnapshotBody = { rev: s.rev, hostNow: this.now(), public: pub };
      this.sendSnapshot(s.hostId, JSON.stringify(snapshot));
    }
    this.forceSnapshot = false;
    for (const out of outgoing) this.sendPrivate(out.id, rev, out.value);

    this.emitView(pub, hostPriv);
  }

  private buildPublic(module: RegisteredGame | undefined): PublicRoomState {
    const s = this.state;
    const game = s.game;
    const selected = this.findGame(s.selectedGameId);
    return {
      code: s.code,
      hostId: s.hostId,
      hostPubKey: this.identity.publicJwk,
      hostSignKey: s.signKey?.publicJwk ?? {},
      players: s.players.map((p) => ({ id: p.id, name: p.name, color: p.color, online: this.online.has(p.id) })),
      kicked: s.kicked,
      ...(s.screen ? { screen: true } : {}),
      selectedGameId: s.selectedGameId,
      settings: selected ? selected.parseSettings(s.settings[selected.id] ?? selected.defaultSettings) : null,
      starting: this.starting,
      session: s.session,
      cay: s.cay,
      votes: Object.fromEntries(Object.entries(s.votes ?? {}).filter(([id]) => s.players.some((p) => p.id === id))),
      drinks: Object.fromEntries(Object.entries(s.drinks ?? {}).filter(([id]) => s.players.some((p) => p.id === id))),
      tableId: `${s.code}-${s.createdAt.toString(36)}`,
      ledger: s.ledger ?? [],
      game:
        game && module
          ? {
              id: game.id,
              pub: safely(() => module.publicView(game.state), null),
              participants: game.participants,
              pausedAt: game.pausedAt,
              pausedTotal: game.pausedTotal,
              finished: game.finished,
              scores: game.scores,
              ...(game.launchAt !== undefined && !game.finished ? { launchAt: game.launchAt } : {}),
            }
          : null,
      privRevs: this.privRevs,
    };
  }

  private send(job: () => Promise<Envelope | null>): void {
    this.outbox = this.outbox
      .then(async () => {
        const msg = await job();
        if (msg && !this.disposed) this.transport.send(msg);
      })
      .catch((err: unknown) => {
        console.error('[kiraathane] could not send', err);
      });
  }

  private sendSnapshot(from: PlayerId, body: string): void {
    const signer = this.signer;
    if (!signer) return;
    this.send(async () => ({ t: 'snapshot', from, body, sig: await signText(signer, body) }));
  }

  private sendPrivate(to: PlayerId, rev: number, value: unknown): void {
    const from = this.state.hostId;
    this.send(async () => {
      const key = await this.keyFor(to);
      if (!key) return null;
      const cipher = await encryptJson(key, { r: rev, v: value ?? null });
      return { t: 'private', from, to, rev, iv: cipher.iv, data: cipher.data };
    });
  }

  private persist(): void {
    if (this.storage.save(this.state) || this.storageWarned) return;
    this.storageWarned = true;
    this.onNotice('Tarayıcı deposu dolu: masa kaydedilemiyor. Sayfayı yenilersen oyun kaybolabilir.');
  }

  private emitView(pub: PublicRoomState | null, priv: unknown = null): void {
    this.onView({
      status: this.status,
      error: this.error,
      code: this.state.code,
      me: this.state.hostId,
      role: 'host',
      transport: this.transport.kind,
      pub,
      priv,
      hostOnline: true,
      clockOffset: 0,
    });
  }
}

function isEcPublicKey(jwk: JsonWebKey): jwk is JsonWebKey & { x: string; y: string } {
  return jwk.kty === 'EC' && jwk.crv === 'P-256' && typeof jwk.x === 'string' && typeof jwk.y === 'string';
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
}

/** Run a view function; a throwing game must not stop the snapshot from going out. */
function safely<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch (err) {
    console.error('[kiraathane] game view failed', err);
    return fallback;
  }
}
