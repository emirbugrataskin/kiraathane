import { afterEach, describe, expect, it } from 'vitest';
import { findGame, GAMES, MASA_GAMES } from '../games/registry';
import { nameOf } from '../games/shared/kart/karma';
import { kartOf } from '../games/tombala/deste';
import type { TombalaPublic } from '../games/tombala/logic';
import { createMemoryStore } from '../lib/storage';
import { startIntervalTicker } from '../lib/ticker';
import { generateKeyPair } from '../net/crypto';
import { MemoryHub } from '../net/MemoryTransport';
import { parseLedger } from '../rewards/rules';
import { applyChange, changeFor, newKese } from '../rewards/wallet';
import { ClientSession } from './ClientSession';
import { createHostState, HostEngine } from './HostEngine';
import { HostStorage } from './hostStorage';
import type { RoomView } from './types';

/** Tombala over the whole table: engine, players, ledger. The rules themselves are in the game's own test. */
const CODE = 'TMBL';
const disposers: (() => void)[] = [];
afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose();
});

async function waitFor(check: () => boolean, what: string): Promise<void> {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > 3000) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

const sir = (id: string) => nameOf(`sir ${id}`);

async function basla(options: { screen?: boolean } = {}) {
  const hub = new MemoryHub();
  const storage = new HostStorage(createMemoryStore());
  const clock = { t: 1_000_000 };
  const identity = { id: 'host', name: 'Emir', ...(await generateKeyPair()) };
  const views: Record<string, RoomView> = {};
  const state = createHostState(CODE, identity, '#ff8a70', 'tombala', clock.t, 42, options);
  const engine = new HostEngine({
    state,
    identity,
    transport: hub.transport(),
    findGame,
    defaultGameId: 'tombala',
    storage,
    content: { load: () => Promise.resolve(null) },
    onView: (v) => (views.host = v),
    onNotice: () => undefined,
    now: () => clock.t,
    ticker: startIntervalTicker,
    flushMs: 2,
    tickMs: 5,
    heartbeatMs: 40,
    presenceGraceMs: 60,
    launchMs: 0,
  });
  disposers.push(() => engine.dispose());
  await engine.start();
  const join = async (id: string, name: string) => {
    const session = new ClientSession({ code: CODE, identity: { id, name, ...(await generateKeyPair()) }, role: 'player', transport: hub.transport(), onView: (v) => (views[id] = v), now: () => clock.t, helloRetryMs: 20 });
    disposers.push(() => session.dispose());
    await session.start();
    await waitFor(() => views[id]?.status === 'joined', `${name} joined`);
    return session;
  };
  const ali = await join('p1', 'Ali');
  const can = await join('p2', 'Can');
  const pub = () => views.p1?.pub?.game?.pub as TombalaPublic;
  const finished = () => views.p1?.pub?.game?.finished === true;
  const pots = () => parseLedger(views.p1?.pub?.ledger).filter((e) => e.t === 'pot');

  engine.api.host?.startGame();
  await waitFor(() => pub()?.phase === 'sec', 'the sale');
  const oynayan = { ...(options.screen ? {} : { host: engine.api }), p1: ali.api, p2: can.api };
  const kartlar = { host: 1, p1: 2, p2: 3 };
  for (const [id, api] of Object.entries(oynayan)) {
    api.dispatchGame({ t: 'sec', no: kartlar[id as keyof typeof kartlar], al: true });
    api.dispatchGame({ t: 'hazir', muhur: nameOf(sir(id)) });
  }
  await waitFor(() => pub().oyuncular.length === Object.keys(oynayan).length && pub().oyuncular.every((o) => o.muhur !== null), 'buyers');
  const cek = async () => {
    for (const [id, api] of Object.entries(oynayan)) api.dispatchGame({ t: 'sir', sir: sir(id) });
    await engine.idle();
    clock.t += 10_000;
    await waitFor(() => pub().cekilen > 0, 'first tile');
  };
  return { engine, clock, views, join, ali, can, pub, finished, pots, cek };
}

describe('tombala at a party table', () => {
  it('is picked in the lobby, not in the Salon', () => {
    expect(GAMES.some((g) => g.id === 'tombala')).toBe(true);
    expect(MASA_GAMES.some((g) => g.id === 'tombala')).toBe(false);
  });

  it('sells cards, plays on without someone who drops, and pays each stage once', async () => {
    const t = await basla();
    t.engine.api.dispatchGame({ t: 'basla' });
    await waitFor(() => t.pub().phase === 'karma', 'the bag');
    expect(t.pots()).toMatchObject([{ ne: 'kart', pul: { host: -2, p1: -2, p2: -2 } }]);
    await t.cek();

    t.can.dispose();
    await waitFor(() => t.views.p1?.pub?.players.find((p) => p.id === 'p2')?.online === false, 'Can gone');
    await t.join('p3', 'Eda');
    await waitFor(() => t.pub().oyuncular.some((o) => o.id === 'p3'), 'Eda at the table');
    expect(t.pub().oyuncular.at(-1)?.kartlar).toEqual([]);

    for (let i = 0; i < 300 && !t.finished(); i++) {
      const { taslar, tur } = t.pub();
      const n = taslar[0] ?? 0;
      if (kartOf(1)?.sayilar.includes(n)) t.engine.api.dispatchGame({ t: 'koy', no: 1, sayi: n });
      await t.engine.idle();
      t.clock.t += 70_000;
      await waitFor(() => t.finished() || t.pub().tur > tur, 'next tile');
    }
    expect(t.finished()).toBe(true);
    expect(t.pots().map((e) => e.ne)).toEqual(['kart', 'cinko', 'ikinci', 'tombala']);
    // The pot is the only prize, and the kara tahta counts it as points.
    expect(parseLedger(t.views.p1?.pub?.ledger).some((e) => e.t === 'oyun')).toBe(false);
    expect(t.views.p1?.pub?.session.totals.host).toBe(1000);
  });

  it('gives the pot back when the game is ended early', async () => {
    const t = await basla();
    t.engine.api.dispatchGame({ t: 'basla' });
    await waitFor(() => t.pub().phase === 'karma', 'the bag');
    await t.cek();
    t.engine.api.host?.endGame();
    await waitFor(t.finished, 'the end');
    expect(t.pots().at(-1)).toMatchObject({ ne: 'iade', pul: { host: 2, p1: 2, p2: 2 } });
    let kese = newKese();
    for (const e of t.pots()) kese = applyChange(kese, `T#${e.n}`, changeFor(e, 'p1', (id) => id), 0);
    expect(kese.pul).toBe(newKese().pul);
  });

  it('can be started from the TV, whose host has no cards', async () => {
    const t = await basla({ screen: true });
    t.engine.api.host?.skip();
    await waitFor(() => t.pub().phase === 'karma', 'the bag');
    await t.cek();
    expect(t.pub().pot).toBe(4);
  });
});
