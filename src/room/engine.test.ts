import { afterEach, describe, expect, it } from 'vitest';
import { findGame } from '../games/registry';
import type { PingPrivate, PingPublic, PingState } from '../games/ping/logic';
import type { ContentLoader } from '../games/types';
import { createMemoryStore } from '../lib/storage';
import { startIntervalTicker } from '../lib/ticker';
import { generateKeyPair, generateSigningKeyPair, importSigningKey, KEY_HINT_LENGTH, keyHint, signText } from '../net/crypto';
import { MemoryHub, type MemoryTransport } from '../net/MemoryTransport';
import { ClientSession } from './ClientSession';
import { createHostState, HostEngine } from './HostEngine';
import { HostStorage } from './hostStorage';
import type { Identity } from './identity';
import type { RoomView } from './types';

const CODE = 'KXPR';
const content: ContentLoader = { load: () => Promise.resolve(null) };

async function waitFor(check: () => boolean, what = 'condition', timeoutMs = 3000): Promise<void> {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

async function makeIdentity(id: string, name: string): Promise<Identity> {
  return { id, name, ...(await generateKeyPair()) };
}

interface Table {
  hub: MemoryHub;
  store: ReturnType<typeof createMemoryStore>;
  storage: HostStorage;
  clock: { t: number };
  hostIdentity: Identity;
  notices: string[];
  host: { engine: HostEngine; view: () => RoomView };
  startHost(): Promise<{ engine: HostEngine; view: () => RoomView }>;
  join(id: string, name: string, role?: 'player' | 'stage', hostKeyHint?: string): Promise<{ session: ClientSession; view: () => RoomView; transport: MemoryTransport }>;
}

const disposers: (() => void)[] = [];
afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose();
});

async function makeTable(options: { screen?: boolean; launchMs?: number } = {}): Promise<Table> {
  const hub = new MemoryHub();
  const store = createMemoryStore();
  const storage = new HostStorage(store);
  const clock = { t: 1_000_000 };
  const hostIdentity = await makeIdentity('host', 'Emir');
  const notices: string[] = [];
  storage.save(createHostState(CODE, hostIdentity, '#ff8a70', 'ping', clock.t, 42, options));

  const startHost = async () => {
    const state = storage.load(CODE);
    if (!state) throw new Error('no stored table');
    let view: RoomView | null = null;
    const engine = new HostEngine({
      state,
      identity: hostIdentity,
      transport: hub.transport(),
      findGame,
      defaultGameId: 'ping',
      storage,
      content,
      onView: (v) => (view = v),
      onNotice: (m) => notices.push(m),
      now: () => clock.t,
      ticker: startIntervalTicker,
      flushMs: 2,
      tickMs: 5,
      heartbeatMs: 40,
      presenceGraceMs: 60,
      launchMs: options.launchMs ?? 0,
    });
    disposers.push(() => engine.dispose());
    await engine.start();
    await waitFor(() => view?.pub != null, 'host first view');
    return {
      engine,
      view: () => {
        if (!view) throw new Error('no host view');
        return view;
      },
    };
  };

  const join: Table['join'] = async (id, name, role = 'player', hostKeyHint) => {
    let view: RoomView | null = null;
    const transport = hub.transport();
    const session = new ClientSession({
      code: CODE,
      identity: await makeIdentity(id, name),
      role,
      transport,
      onView: (v) => (view = v),
      now: () => clock.t,
      helloRetryMs: 20,
      hostKeyHint,
    });
    disposers.push(() => session.dispose());
    await session.start();
    await waitFor(() => view?.status === 'joined', `${name} joined`);
    return {
      session,
      transport,
      view: () => {
        if (!view) throw new Error('no client view');
        return view;
      },
    };
  };

  const table: Table = { hub, store, storage, clock, hostIdentity, notices, host: await startHost(), startHost, join };
  return table;
}

const pingPub = (view: RoomView): PingPublic => view.pub?.game?.pub as PingPublic;

describe('host engine + client sessions', () => {
  it('seats players, gives them distinct colours and de-duplicates names', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    const ali2 = await t.join('p2', 'ali');
    await waitFor(() => ali.view().pub?.players.length === 3, 'three players');

    const players = ali2.view().pub?.players ?? [];
    expect(players.map((p) => p.name)).toEqual(['Emir', 'Ali', 'ali 2']);
    expect(new Set(players.map((p) => p.color)).size).toBe(3);
    await waitFor(() => t.host.view().pub?.players.every((p) => p.online) === true, 'all online');
    expect(ali.view().hostOnline).toBe(true);
  });

  it('plays a whole game with encrypted actions and private views, then updates the scoreboard', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    const ece = await t.join('p2', 'Ece');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 3, 'presence');

    t.host.engine.api.host?.setSettings('ping', { rounds: 2, secondsPerRound: 10 });
    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().pub?.game != null && ali.view().priv != null && ece.view().priv != null, 'game start');

    // Everyone got their own secret, and it matches what the host holds.
    const hostState = t.storage.load(CODE)?.game?.state as PingState;
    expect((ali.view().priv as PingPrivate).lucky).toBe(hostState.lucky.p1);
    expect((ece.view().priv as PingPrivate).lucky).toBe(hostState.lucky.p2);
    expect((t.host.view().priv as PingPrivate).lucky).toBe(hostState.lucky.host);

    for (let round = 1; round <= 2; round++) {
      await waitFor(() => pingPub(ali.view()).round === round, `round ${round}`);
      t.clock.t += 1000;
      ali.session.api.dispatchGame({ type: 'ping' });
      ece.session.api.dispatchGame({ type: 'ping' });
      await waitFor(() => t.host.view().pub?.game?.finished === true || pingPub(t.host.view()).pressed.length === 2, 'two pings');
      t.host.engine.api.dispatchGame({ type: 'ping' });
      await waitFor(
        () => t.host.view().pub?.game?.finished === true || pingPub(t.host.view()).round === round + 1,
        `round ${round} over`,
      );
    }

    await waitFor(() => ece.view().pub?.game?.finished === true, 'finished for players');
    const pub = ece.view().pub;
    expect(pub?.game?.scores).toEqual({ host: 180, p1: 180, p2: 180 });
    expect(pub?.session.totals).toEqual({ host: 180, p1: 180, p2: 180 });
    expect(pub?.session.gamesPlayed).toBe(1);

    // Nothing an eavesdropper could use: game actions are ciphertext, privates are ciphertext.
    const actions = t.hub.log.filter((m) => m.t === 'action');
    expect(actions.length).toBeGreaterThanOrEqual(4);
    for (const a of actions) expect(a.t === 'action' && a.enc !== undefined && a.action === undefined).toBe(true);
    const wire = JSON.stringify(t.hub.log);
    expect(wire).not.toContain('"lucky"');

    // Back to the table: the secret of the finished game goes away with it.
    t.host.engine.api.host?.backToLobby();
    await waitFor(() => ali.view().pub?.game === null, 'lobby');
    expect(ali.view().priv).toBeNull();
  });

  it('drops the private view with the game, even when private messages are slow or late', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 2, 'presence');
    t.host.engine.api.host?.setSettings('ping', { rounds: 3, secondsPerRound: 10 });
    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().pub?.game != null && ali.view().priv != null, 'game start');

    // From here on the snapshots arrive but the private messages are stuck on the wire.
    t.hub.hold = (m) => m.t === 'private';
    t.clock.t += 1000;
    ali.session.api.dispatchGame({ type: 'ping' });
    await waitFor(() => pingPub(ali.view()).pressed.includes('p1'), 'ping seen');
    t.host.engine.api.host?.endGame();
    await waitFor(() => ali.view().pub?.game?.finished === true, 'game over');
    t.host.engine.api.host?.backToLobby();
    await waitFor(() => ali.view().pub?.game === null, 'lobby');
    expect(ali.view().priv).toBeNull();

    // The stuck ones (some still from inside the game) arrive now and change nothing.
    const stuck = t.hub.log.filter((m) => m.t === 'private').length;
    t.hub.release();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(stuck).toBeGreaterThan(0);
    expect(ali.view().priv).toBeNull();
  });

  it('ignores game actions sent in clear text', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 2, 'presence');
    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().pub?.game != null, 'game start');

    ali.transport.send({ t: 'action', from: 'p1', seq: t.clock.t + 5, action: { k: 'game', gameId: 'ping', a: { type: 'ping' } } });
    await new Promise((resolve) => setTimeout(resolve, 40));
    await t.host.engine.idle();
    expect(pingPub(t.host.view()).pressed).toEqual([]);

    // A forged action in someone else's name fails too: it cannot be encrypted with their key.
    const mallory = await t.join('p9', 'Mallory');
    mallory.transport.send({ t: 'action', from: 'p1', seq: t.clock.t + 9, enc: { iv: 'AAAAAAAAAAAAAAAA', data: 'AAAA' } });
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(pingPub(t.host.view()).pressed).toEqual([]);
  });

  it('drops snapshots that claim to be the host but are not signed by it', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    const genuine = t.hub.log.filter((m) => m.t === 'snapshot').pop();
    if (!genuine || genuine.t !== 'snapshot') throw new Error('no snapshot');
    const body = JSON.parse(genuine.body) as { rev: number; hostNow: number; public: Record<string, unknown> };

    // Mallory copies the host's id and key, bumps the revision and empties the table.
    const forged = JSON.stringify({ ...body, rev: body.rev + 1000, public: { ...body.public, players: [] } });
    const mallory = t.hub.transport();
    await mallory.connect(CODE, 'p9');
    mallory.send({ t: 'snapshot', from: 'host', body: forged, sig: genuine.sig });
    // ...and with her own signing key, published as if it were the host's.
    const own = await generateSigningKeyPair();
    const withOwnKey = JSON.stringify({ ...body, rev: body.rev + 1000, public: { ...body.public, players: [], hostSignKey: own.publicJwk } });
    mallory.send({ t: 'snapshot', from: 'host', body: withOwnKey, sig: await signText(await importSigningKey(own.privateJwk), withOwnKey) });
    await new Promise((resolve) => setTimeout(resolve, 40));
    await ali.session.idle();
    expect(ali.view().pub?.players.length).toBe(2);

    // The real host still gets through.
    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().pub?.game != null, 'game start after forgery');
  });

  it('trusts only the host named by the join link hint', async () => {
    const t = await makeTable();
    const hostKey = t.host.view().pub?.hostSignKey;
    expect(keyHint(hostKey)).toHaveLength(KEY_HINT_LENGTH);

    // A link that names another key (Mallory's table on the same code): the real host is ignored too.
    const other = await generateSigningKeyPair();
    let view: RoomView | null = null;
    const session = new ClientSession({
      code: CODE,
      identity: await makeIdentity('p7', 'Can'),
      role: 'player',
      transport: t.hub.transport(),
      onView: (v) => (view = v),
      now: () => t.clock.t,
      helloRetryMs: 20,
      hostKeyHint: keyHint(other.publicJwk),
    });
    disposers.push(() => session.dispose());
    await session.start();
    await new Promise((resolve) => setTimeout(resolve, 80));
    await session.idle();
    expect((view as RoomView | null)?.status).not.toBe('joined');

    // The genuine link joins as usual.
    await t.join('p1', 'Ali', 'player', keyHint(hostKey));
  });

  it('keeps a seat with the key that first took it', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.length === 2, 'ali seated');

    // Same id, another key: would hand Mallory Ali's private view. Ignored.
    const mallory = t.hub.transport();
    await mallory.connect(CODE, 'p1');
    const keys = await generateKeyPair();
    mallory.send({ t: 'hello', from: 'p1', name: 'Mallory', color: '#fff', pubKey: keys.publicJwk, role: 'player' });
    // Same id and Ali's (public) key, but no proof: may not rename the seat either.
    mallory.send({ t: 'hello', from: 'p1', name: 'Mallory', color: '#fff', pubKey: ali.view().pub ? (t.storage.load(CODE)?.pubKeys.p1 ?? {}) : {}, role: 'player' });
    await new Promise((resolve) => setTimeout(resolve, 40));
    await t.host.engine.idle();
    expect(t.host.view().pub?.players.map((p) => p.name)).toEqual(['Emir', 'Ali']);
    expect(t.storage.load(CODE)?.pubKeys.p1?.x).not.toBe(keys.publicJwk.x);
  });

  it('ignores clear-text and replayed actions', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 2, 'presence');

    // Çay in someone else's name, in clear text.
    const mallory = t.hub.transport();
    await mallory.connect(CODE, 'p9');
    mallory.send({ t: 'action', from: 'p1', seq: t.clock.t + 50, action: { k: 'cay' } });
    await new Promise((resolve) => setTimeout(resolve, 30));
    await t.host.engine.idle();
    expect(t.host.view().pub?.cay).toBeNull();

    // Ali's real çay, then the same ciphertext replayed under a higher number.
    ali.session.api.cay();
    await waitFor(() => t.host.view().pub?.cay?.by === 'p1', 'ali çay');
    const sent = t.hub.log.filter((m) => m.t === 'action' && m.from === 'p1').pop();
    if (!sent || sent.t !== 'action' || !sent.enc) throw new Error('no encrypted action');
    const before = t.host.view().pub?.cay?.n;
    t.clock.t += 60_000; // past the çay cooldown
    mallory.send({ ...sent, seq: sent.seq + 1_000_000 });
    await new Promise((resolve) => setTimeout(resolve, 30));
    await t.host.engine.idle();
    expect(t.host.view().pub?.cay?.n).toBe(before);
    // ...and it did not push Ali's numbering out of reach.
    ali.session.api.cay();
    await waitFor(() => t.host.view().pub?.cay?.n === (before ?? 0) + 1, 'ali çay again');
  });

  it('renames a seat when the hello proves the key', async () => {
    const t = await makeTable();
    const identity = await makeIdentity('p1', 'Ali');
    const open = async (name: string) => {
      let view: RoomView | null = null;
      const session = new ClientSession({
        code: CODE,
        identity: { ...identity, name },
        role: 'player',
        transport: t.hub.transport(),
        onView: (v) => (view = v),
        now: () => t.clock.t,
        helloRetryMs: 20,
      });
      disposers.push(() => session.dispose());
      await session.start();
      await waitFor(() => view?.status === 'joined', `${name} joined`);
      return session;
    };
    const first = await open('Ali');
    first.dispose();
    await open('Ali Can');
    await waitFor(() => t.host.view().pub?.players.some((p) => p.name === 'Ali Can') === true, 'renamed with proof');
  });

  it('advances on deadlines, and a pause stops the clock', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 2, 'presence');
    t.host.engine.api.host?.setSettings('ping', { rounds: 3, secondsPerRound: 10 });
    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().pub?.game != null, 'game start');

    t.clock.t += 10_500;
    await waitFor(() => pingPub(ali.view()).round === 2, 'round 2 by timeout');

    t.host.engine.api.host?.pause();
    await waitFor(() => ali.view().pub?.game?.pausedAt != null, 'paused');
    t.clock.t += 60_000;
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(pingPub(ali.view()).round).toBe(2);
    ali.session.api.dispatchGame({ type: 'ping' });
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(pingPub(t.host.view()).pressed).toEqual([]);

    t.host.engine.api.host?.resume();
    await waitFor(() => ali.view().pub?.game?.pausedAt === null, 'resumed');
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(pingPub(ali.view()).round).toBe(2);
    expect(ali.view().pub?.game?.pausedTotal).toBe(60_000);

    t.host.engine.api.host?.skip();
    await waitFor(() => pingPub(ali.view()).round === 3, 'skipped to round 3');
    t.host.engine.api.host?.endGame();
    await waitFor(() => ali.view().pub?.game?.finished === true, 'ended by host');
    expect(ali.view().pub?.session.gamesPlayed).toBe(1);
  });

  it('does not wait for a player who dropped, and lets a latecomer into the running game', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    const ece = await t.join('p2', 'Ece');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 3, 'presence');
    t.host.engine.api.host?.setSettings('ping', { rounds: 3, secondsPerRound: 10 });
    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().pub?.game != null, 'game start');

    t.host.engine.api.dispatchGame({ type: 'ping' });
    ali.session.api.dispatchGame({ type: 'ping' });
    await waitFor(() => pingPub(t.host.view()).pressed.length === 2, 'two pressed');
    expect(pingPub(t.host.view()).round).toBe(1);

    ece.session.dispose();
    await waitFor(() => pingPub(t.host.view()).round === 2, 'round advanced without Ece');
    expect(t.host.view().pub?.players.find((p) => p.id === 'p2')?.online).toBe(false);

    const can = await t.join('p3', 'Can');
    await waitFor(() => can.view().pub?.game?.participants.includes('p3') === true && can.view().priv != null, 'latecomer dealt in');
    can.session.api.dispatchGame({ type: 'ping' });
    await waitFor(() => pingPub(t.host.view()).pressed.includes('p3'), 'latecomer can play');
  });

  it('survives a host refresh: the table and the running game continue', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 2, 'presence');
    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().priv != null, 'game start');
    ali.session.api.dispatchGame({ type: 'ping' });
    await waitFor(() => pingPub(t.host.view()).pressed.includes('p1'), 'ping registered');
    const lucky = (ali.view().priv as PingPrivate).lucky;
    const revBefore = t.storage.load(CODE)?.rev ?? 0;

    t.host.engine.dispose();
    await waitFor(() => !ali.view().hostOnline, 'host seen offline');

    const host2 = await t.startHost();
    await waitFor(() => ali.view().hostOnline, 'host back');
    expect(pingPub(host2.view()).pressed).toEqual(['p1']);
    expect((t.storage.load(CODE)?.rev ?? 0) > revBefore).toBe(true);

    host2.engine.api.dispatchGame({ type: 'ping' });
    await waitFor(() => pingPub(ali.view()).round === 2, 'game continues after refresh');
    expect((ali.view().priv as PingPrivate).lucky).toBe(lucky);
  });

  it('does not mistake a host refresh for everyone else leaving', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 2, 'presence');
    t.host.engine.api.host?.setSettings('ping', { rounds: 3, secondsPerRound: 10 });
    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().priv != null, 'game start');
    // The host has pressed and waits for Ali: the round closes when everyone here has pressed.
    t.host.engine.api.dispatchGame({ type: 'ping' });
    await waitFor(() => pingPub(ali.view()).pressed.includes('host'), 'host ping');

    t.host.engine.dispose();
    t.hub.slowPresence = true;
    const host2 = await t.startHost();
    // For a moment the new host hears only of itself. Ali is still at the table: same round.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(pingPub(host2.view()).round).toBe(1);
    expect(host2.view().pub?.players.find((p) => p.id === 'p1')?.online).toBe(true);

    // Once things have settled, someone who really leaves is no longer waited for.
    ali.session.dispose();
    await waitFor(() => pingPub(host2.view()).round === 2, 'round closes without Ali');
  });

  it('collects lobby votes from seated players and clears them when a game starts', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    const can = await t.join('p2', 'Can');
    await waitFor(() => t.host.view().pub?.players.length === 3, 'seated');
    ali.session.api.vote('ping');
    can.session.api.vote('fibbage');
    can.session.api.vote('no-such-game');
    await waitFor(() => Object.keys(ali.view().pub?.votes ?? {}).length === 2, 'two votes');
    expect(ali.view().pub?.votes).toEqual({ p1: 'ping', p2: 'fibbage' });

    can.session.api.vote(null);
    await waitFor(() => Object.keys(t.host.view().pub?.votes ?? {}).length === 1, 'vote taken back');
    // The host decides: the vote never changes the selected game by itself.
    expect(t.host.view().pub?.selectedGameId).toBe('ping');

    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().pub?.game != null, 'game start');
    expect(ali.view().pub?.votes).toEqual({});
    ali.session.api.vote('ping');
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(t.host.view().pub?.votes).toEqual({});
  });

  it('keeps what each seated player drinks, for the TV', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    const can = await t.join('p2', 'Can');
    await waitFor(() => t.host.view().pub?.players.length === 3, 'seated');
    ali.session.api.drink('kahve');
    can.session.api.drink('filtre');
    await waitFor(() => Object.keys(can.view().pub?.drinks ?? {}).length === 2, 'two drinks');
    expect(can.view().pub?.drinks).toEqual({ p1: 'kahve', p2: 'filtre' });

    t.host.engine.api.drink('kahve');
    await waitFor(() => Object.keys(ali.view().pub?.drinks ?? {}).length === 3, 'host drinks too');
    t.host.engine.api.host?.kick('p2');
    await waitFor(() => t.host.view().pub?.drinks?.p2 === undefined, 'kicked player forgotten');
    expect(t.host.view().pub?.drinks?.p1).toBe('kahve');
  });

  it('holds a new game still for the start countdown, then lets its clock run', async () => {
    const t = await makeTable({ launchMs: 4_000 });
    const ali = await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 2, 'presence');
    t.host.engine.api.host?.setSettings('ping', { rounds: 3, secondsPerRound: 10 });
    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().pub?.game != null, 'game dealt');
    const started = t.clock.t;
    expect(ali.view().pub?.game?.launchAt).toBe(started + 4_000);
    expect(ali.view().pub?.game?.pausedAt).toBe(started);

    // Nothing counts during the countdown.
    ali.session.api.dispatchGame({ type: 'ping' });
    t.clock.t += 3_000;
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(pingPub(t.host.view()).pressed).toEqual([]);

    t.clock.t += 1_500;
    await waitFor(() => ali.view().pub?.game?.pausedAt === null, 'launched');
    expect(ali.view().pub?.game?.launchAt).toBeUndefined();
    expect(ali.view().pub?.game?.pausedTotal).toBe(4_500);
    // The round's full time is still ahead.
    t.clock.t += 9_000;
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(pingPub(ali.view()).round).toBe(1);
  });

  it('removes a kicked player for good', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.length === 2, 'seated');
    t.host.engine.api.host?.kick('p1');
    await waitFor(() => ali.view().status === 'kicked', 'kicked');
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(t.host.view().pub?.players.map((p) => p.id)).toEqual(['host']);
  });

  it('limits "Çaycııı!" to one call per player per cooldown', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    ali.session.api.cay();
    await waitFor(() => t.host.view().pub?.cay?.n === 1, 'first call');
    ali.session.api.cay();
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(t.host.view().pub?.cay?.n).toBe(1);
    t.host.engine.api.cay();
    await waitFor(() => t.host.view().pub?.cay?.n === 2, 'another player may call');
    t.clock.t += 10_001;
    ali.session.api.cay();
    await waitFor(() => t.host.view().pub?.cay?.n === 3, 'after cooldown');
    expect(t.host.view().pub?.cay?.by).toBe('p1');
  });

  it('records treats in the ledger, one per player per cooldown, only to someone seated', async () => {
    const t = await makeTable();
    const ali = await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.length === 2, 'seated');
    ali.session.api.ikram('host', 'simit');
    await waitFor(() => t.host.view().pub?.ledger?.length === 1, 'first treat');
    ali.session.api.ikram('host', 'cay');
    ali.session.api.ikram('nobody', 'cay');
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(t.host.view().pub?.ledger).toEqual([{ n: 1, t: 'ikram', from: 'p1', to: 'host', item: 'simit' }]);
    t.host.engine.api.ikram('host', 'cay');
    t.clock.t += 3_000;
    t.host.engine.api.ikram('p1', 'lokum');
    await waitFor(() => ali.view().pub?.ledger?.length === 2, 'player sees the host treat');
    expect(ali.view().pub?.ledger?.[1]).toMatchObject({ from: 'host', to: 'p1', item: 'lokum' });
  });

  it('pays pul when a game ends and hands out trophies when the tournament closes', async () => {
    const t = await makeTable();
    await t.join('p1', 'Ali');
    await waitFor(() => t.host.view().pub?.players.length === 2, 'seated');
    const host = t.host.engine.api.host;
    host?.startGame();
    await waitFor(() => t.host.view().pub?.game != null, 'started');
    host?.endGame();
    await waitFor(() => t.host.view().pub?.game?.finished === true, 'finished');
    const game = t.host.view().pub?.ledger?.at(-1);
    expect(game?.t).toBe('oyun');
    host?.closeTournament();
    await waitFor(() => t.host.view().pub?.ledger?.at(-1)?.t === 'turnuva', 'tournament');
    const pub = t.host.view().pub;
    expect(pub?.session.gamesPlayed).toBe(0);
    expect(pub?.game).toBeNull();
    const last = pub?.ledger?.at(-1);
    expect(last?.t === 'turnuva' ? Object.values(last.kupa) : []).toContain('tabak');
  });

  it('shows the TV everything public and nothing private', async () => {
    const t = await makeTable();
    await t.join('p1', 'Ali');
    const tv = await t.join('tv-1', 'Kıraathane TV', 'stage');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 2, 'presence');
    t.host.engine.api.host?.startGame();
    await waitFor(() => tv.view().pub?.game != null, 'tv sees game');
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(tv.view().priv).toBeNull();
    expect(tv.view().pub?.players.map((p) => p.id)).toEqual(['host', 'p1']);
  });

  it('runs a TV masası without seating the host, so games never wait for it', async () => {
    const t = await makeTable({ screen: true });
    const ali = await t.join('p1', 'Ali');
    await t.join('p2', 'Ayşe');
    await waitFor(() => t.host.view().pub?.players.filter((p) => p.online).length === 2, 'presence');
    expect(ali.view().pub?.screen).toBe(true);
    expect(ali.view().pub?.players.map((p) => p.id)).toEqual(['p1', 'p2']);

    t.host.engine.api.host?.startGame();
    await waitFor(() => ali.view().pub?.game != null, 'game started');
    expect(ali.view().pub?.game?.participants).toEqual(['p1', 'p2']);
    expect(t.host.view().priv).toBeNull();
  });

  it('refuses to start without enough players and tells the host why', async () => {
    const t = await makeTable();
    const strict = { ...(findGame('ping') ?? {}), id: 'ping', minPlayers: 3 };
    // Same engine, but a registry where Ping needs three people.
    t.host.engine.dispose();
    let view: RoomView | null = null;
    const state = t.storage.load(CODE);
    if (!state) throw new Error('no state');
    const engine = new HostEngine({
      state,
      identity: t.hostIdentity,
      transport: t.hub.transport(),
      findGame: (id) => (id === 'ping' ? (strict as ReturnType<typeof findGame>) : undefined),
      defaultGameId: 'ping',
      storage: t.storage,
      content,
      onView: (v) => (view = v),
      onNotice: (m) => t.notices.push(m),
      ticker: startIntervalTicker,
      flushMs: 2,
    });
    disposers.push(() => engine.dispose());
    await engine.start();
    engine.api.host?.startGame();
    await waitFor(() => t.notices.length === 1, 'notice');
    expect(t.notices[0]).toContain('en az 3 kişi');
    expect((view as RoomView | null)?.pub?.game ?? null).toBeNull();
  });
});
