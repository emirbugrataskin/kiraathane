import { afterEach, describe, expect, it } from 'vitest';
import type { DamaPublic } from '../games/dama/logic';
import { findGame, MASA_GAMES } from '../games/registry';
import { createMemoryStore } from '../lib/storage';
import { startIntervalTicker } from '../lib/ticker';
import { generateKeyPair } from '../net/crypto';
import { MemoryHub } from '../net/MemoryTransport';
import { parseLedger } from '../rewards/rules';
import { ClientSession } from './ClientSession';
import { createHostState, HostEngine } from './HostEngine';
import { HostStorage } from './hostStorage';
import { lafGroups, maySay } from './laflar';
import { MAX_WATCHERS, newMasa, parseMasaState, SEAT_HOLD_MS, WATCHER_COOLDOWN_MS } from './masa';
import { parseWireAction, type RoomView } from './types';

const CODE = 'KXPR';

async function waitFor(check: () => boolean, what: string): Promise<void> {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > 3000) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

const disposers: (() => void)[] = [];
afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose();
});

async function makeMasa(options: { stake?: boolean; launchMs?: number } = {}) {
  const hub = new MemoryHub();
  const storage = new HostStorage(createMemoryStore());
  const clock = { t: 1_000_000 };
  const hostIdentity = { id: 'host', name: 'Emir', ...(await generateKeyPair()) };
  storage.save(createHostState(CODE, hostIdentity, '#ff8a70', 'dama', clock.t, 42, { masa: newMasa('host', 2, { listed: true, stake: options.stake === true }) }));

  const startHost = async () => {
    const state = storage.load(CODE);
    if (!state) throw new Error('no stored table');
    let view: RoomView | null = null;
    const engine = new HostEngine({
      state,
      identity: hostIdentity,
      transport: hub.transport(),
      findGame,
      defaultGameId: 'pasaparola',
      storage,
      content: { load: () => Promise.resolve(null) },
      onView: (v) => (view = v),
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
    await waitFor(() => view?.pub != null, 'host view');
    return { engine, api: engine.api, pub: () => pubOf(view) };
  };
  const join = async (id: string, name: string, sit = false) => {
    let view: RoomView | null = null;
    const session = new ClientSession({
      code: CODE,
      identity: { id, name, ...(await generateKeyPair()) },
      role: 'player',
      transport: hub.transport(),
      onView: (v) => (view = v),
      now: () => clock.t,
      helloRetryMs: 20,
    });
    disposers.push(() => session.dispose());
    await session.start();
    await waitFor(() => view?.status === 'joined', `${name} joined`);
    if (sit) session.api.masa({ k: 'otur' });
    return { session, api: session.api, pub: () => pubOf(view) };
  };
  return { hub, clock, storage, host: await startHost(), startHost, join };
}

function pubOf(view: RoomView | null) {
  if (!view?.pub?.masa) throw new Error('no masa in view');
  return { ...view.pub, masa: view.pub.masa };
}
type Seat = { pub: () => ReturnType<typeof pubOf> };
const dama = (s: Seat) => s.pub().game?.pub as DamaPublic;
const running = (s: Seat) => s.pub().game !== null && s.pub().game?.finished === false;
const over = (s: Seat) => s.pub().game?.finished === true;

describe('sit-down tables', () => {
  it('deals as soon as both chairs are taken, and plays over the wire', async () => {
    const t = await makeMasa();
    expect(t.host.pub().masa.seats).toEqual(['host', null]);
    const ali = await t.join('p1', 'Ali', true);
    await waitFor(() => running(ali), 'the game');
    expect(dama(ali).players).toEqual(['host', 'p1']);
    t.host.api.dispatchGame({ t: 'oyna', path: [40, 32] });
    await waitFor(() => dama(ali).moves === 1, 'first move');
    ali.api.dispatchGame({ t: 'oyna', path: [16, 24] });
    await waitFor(() => dama(t.host).moves === 2, 'second move');
  });

  it('keeps watchers out of the game but lets them comment and treat', async () => {
    const t = await makeMasa();
    const ali = await t.join('p1', 'Ali', true);
    await waitFor(() => running(ali), 'the game');
    const can = await t.join('p2', 'Can', true);
    can.api.dispatchGame({ t: 'pes' });
    can.api.masa({ k: 'laf', id: 'dama-elinle' });
    can.api.masa({ k: 'laf', id: 'vay-be' });
    can.api.masa({ k: 'laf', id: 'ustasin' });
    can.api.ikram('p1', 'cay');
    await waitFor(() => can.pub().masa.chat.some((l) => l.t === 'ikram'), 'the tea');
    const said = can.pub().masa.chat.filter((l) => l.t === 'soz').map((l) => l.laf);
    expect(said).toEqual(['vay-be']);
    t.clock.t += WATCHER_COOLDOWN_MS;
    can.api.masa({ k: 'laf', id: 'ustasin' });
    await waitFor(() => can.pub().masa.chat.filter((l) => l.t === 'soz').length === 2, 'second line');
    expect(can.pub().masa.seats).toEqual(['host', 'p1']);
    expect(running(can)).toBe(true);
    t.host.api.masa({ k: 'laf', id: 'dama-elinle' });
    await waitFor(() => ali.pub().masa.chat.some((l) => l.t === 'soz' && l.laf === 'dama-elinle'), 'player phrase');
  });

  it('pays the tea, asks both for a rematch and swaps who starts', async () => {
    const t = await makeMasa({ stake: true });
    const ali = await t.join('p1', 'Ali', true);
    await waitFor(() => running(ali), 'the game');
    ali.api.dispatchGame({ t: 'pes' });
    await waitFor(() => over(ali), 'the end');
    const ledger = parseLedger(ali.pub().ledger);
    expect(ledger.find((e) => e.t === 'oyun')).toMatchObject({ masa: true, pul: { host: 10, p1: 6 } });
    expect(ledger.find((e) => e.t === 'ikram')).toMatchObject({ from: 'p1', to: 'host', item: 'cay' });
    expect(ali.pub().session.totals).toEqual({ host: 1, p1: 0 });

    ali.api.masa({ k: 'rovans' });
    await waitFor(() => t.host.pub().masa.again.includes('p1'), 'one vote');
    expect(over(t.host)).toBe(true);
    t.host.api.masa({ k: 'rovans' });
    await waitFor(() => running(ali), 'the rematch');
    expect(dama(ali).players).toEqual(['p1', 'host']);
    expect(ali.pub().session.totals).toEqual({ host: 1, p1: 0 });
  });

  it('pays a draw evenly and orders no tea', async () => {
    const t = await makeMasa({ stake: true });
    const ali = await t.join('p1', 'Ali', true);
    await waitFor(() => running(ali), 'the game');
    ali.api.dispatchGame({ t: 'beraberlik', kabul: true });
    await waitFor(() => dama(t.host).offer === 'p1', 'the offer');
    t.host.api.dispatchGame({ t: 'beraberlik', kabul: true });
    await waitFor(() => over(ali), 'the end');
    const ledger = parseLedger(ali.pub().ledger);
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({ pul: { host: 6, p1: 6 } });
  });

  it('counts leaving as giving up and seats the next in line', async () => {
    const t = await makeMasa();
    const ali = await t.join('p1', 'Ali', true);
    await waitFor(() => running(ali), 'the game');
    const can = await t.join('p2', 'Can');
    can.api.masa({ k: 'sira', on: true });
    await waitFor(() => t.host.pub().masa.queue.length === 1, 'the queue');
    ali.api.masa({ k: 'kalk' });
    await waitFor(() => t.host.pub().masa.seats[1] === 'p2' && running(t.host), 'Can playing');
    expect(dama(t.host).players).toEqual(['host', 'p2']);
    expect(t.host.pub().session.totals).toEqual({});
    expect(parseLedger(t.host.pub().ledger).find((e) => e.t === 'oyun')).toMatchObject({ place: { host: 1, p1: 2 } });
  });

  it('holds the game for someone who dropped, then gives the chair away', async () => {
    const t = await makeMasa();
    const ali = await t.join('p1', 'Ali', true);
    await waitFor(() => running(ali), 'the game');
    ali.session.dispose();
    await waitFor(() => t.host.pub().game?.pausedAt != null, 'the hold');
    t.clock.t += SEAT_HOLD_MS - 1;
    await new Promise((r) => setTimeout(r, 30));
    expect(running(t.host)).toBe(true);
    t.clock.t += 1;
    await waitFor(() => over(t.host), 'the chair is free');
    expect(dama(t.host).result).toEqual({ winner: 'host', why: 'kalkti' });
    expect(t.host.pub().masa.seats).toEqual(['host', null]);
    expect(t.host.pub().players.map((p) => p.id)).toEqual(['host']);
  });

  it('goes on after the host refreshes', async () => {
    const t = await makeMasa();
    const ali = await t.join('p1', 'Ali', true);
    await waitFor(() => running(ali), 'the game');
    t.host.api.dispatchGame({ t: 'oyna', path: [40, 32] });
    await waitFor(() => dama(ali).moves === 1, 'a move');
    t.host.engine.dispose();
    const back = await t.startHost();
    await new Promise((r) => setTimeout(r, 100));
    expect(back.pub().game?.pausedAt).toBeNull();
    ali.api.dispatchGame({ t: 'oyna', path: [16, 24] });
    await waitFor(() => dama(back).moves === 2, 'the reply');
  });

  it('ignores the party host controls and never lets the host kick a rival mid-game', async () => {
    const t = await makeMasa();
    const ali = await t.join('p1', 'Ali', true);
    await waitFor(() => running(ali), 'the game');
    const host = t.host.api.host;
    host?.pause();
    host?.endGame();
    host?.selectGame('pasaparola');
    host?.kick('p1');
    t.host.api.vote('pasaparola');
    await t.host.engine.idle();
    await new Promise((r) => setTimeout(r, 20));
    expect(running(t.host)).toBe(true);
    expect(t.host.pub().game?.pausedAt).toBeNull();
    expect(t.host.pub().selectedGameId).toBe('dama');
    expect(t.host.pub().players).toHaveLength(2);
  });

  it('closes for good: a running game goes to the rival', async () => {
    const t = await makeMasa();
    const ali = await t.join('p1', 'Ali', true);
    await waitFor(() => running(ali), 'the game');
    t.host.api.host?.closeTable();
    await waitFor(() => ali.pub().masa.closed === true, 'closed');
    expect(dama(ali).result).toEqual({ winner: 'p1', why: 'kalkti' });
  });

  it('has room for a limited number of watchers, and forgets the ones who left', async () => {
    const t = await makeMasa();
    const ali = await t.join('p0', 'Ali', true);
    await waitFor(() => running(ali), 'the game');
    const watchers = [];
    for (let i = 1; i <= MAX_WATCHERS; i++) watchers.push(await t.join(`w${i}`, `İzleyen ${i}`));
    expect(t.host.pub().players).toHaveLength(2 + MAX_WATCHERS);
    await expect(t.join('w99', 'Geç kalan')).rejects.toThrow();
    watchers[0]?.session.dispose();
    await waitFor(() => t.host.pub().players.some((p) => p.id === 'w99'), 'room for the late one');
  });

  it('checks what comes over the wire', () => {
    expect(parseWireAction({ k: 'laf', id: 'vay-be', text: 'serbest yazı' })).toEqual({ k: 'laf', id: 'vay-be' });
    for (const bad of [{ k: 'sohbet', text: 'serbest yazı' }, { k: 'laf' }, { k: 'laf', id: 'serbest yazı' }, { k: 'laf', id: 'toString' }, { k: 'sira' }, { k: 'yok' }]) {
      expect(parseWireAction(bad)).toBeNull();
    }
  });

  it('shows nobody words of their own, whatever a host sends or a browser stored', () => {
    const line = { n: 1, by: 'p1', name: 'Ali' };
    const good = [
      { ...line, t: 'soz', laf: 'helal' },
      { n: 2, t: 'olay', name: 'Ali', olay: 'oturdu' },
    ];
    const bad = [
      { ...line, t: 'soz', text: 'eski serbest yazı' },
      { ...line, t: 'soz', laf: 'serbest yazı' },
      { n: 3, t: 'olay', text: 'serbest yazı' },
      { n: 4, t: 'olay', name: 'Ali', olay: 'serbest yazı' },
      null,
    ];
    const masa = newMasa('host', 2, { listed: true, stake: false });
    expect(parseMasaState({ ...masa, chat: [...bad, ...good] })?.chat).toEqual(good);
    expect(parseMasaState({ ...masa, chat: 'x' })).toBeNull();
  });

  it('has lines for every game and lets each side say all that it is offered', () => {
    for (const game of MASA_GAMES) {
      expect(lafGroups(true, 'oyun', game)[0]?.id).toBe('oyun');
      for (const phase of ['bekle', 'oyun', 'bitti'] as const) {
        for (const seated of [true, false]) {
          for (const id of lafGroups(seated, phase, game).flatMap((g) => g.laflar)) expect(maySay(id, seated)).toBe(true);
        }
      }
    }
    expect(maySay('dama-elinle', false)).toBe(false);
  });
});
