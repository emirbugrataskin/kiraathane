import { afterEach, describe, expect, it } from 'vitest';
import type { DamaPublic } from '../games/dama/logic';
import { nameOf } from '../games/shared/kart/karma';
import { kartOf } from '../games/tombala/deste';
import type { TombalaPublic } from '../games/tombala/logic';
import { findGame, MASA_GAMES } from '../games/registry';
import { createMemoryStore } from '../lib/storage';
import { startIntervalTicker } from '../lib/ticker';
import { generateKeyPair } from '../net/crypto';
import { MemoryHub } from '../net/MemoryTransport';
import { parseLedger } from '../rewards/rules';
import { applyChange, changeFor, newKese } from '../rewards/wallet';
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

async function makeMasa(options: { stake?: boolean; launchMs?: number; tombala?: boolean } = {}) {
  const hub = new MemoryHub();
  const storage = new HostStorage(createMemoryStore());
  const clock = { t: 1_000_000 };
  const hostIdentity = { id: 'host', name: 'Emir', ...(await generateKeyPair()) };
  storage.save(createHostState(CODE, hostIdentity, '#ff8a70', options.tombala ? 'tombala' : 'dama', clock.t, 42, { masa: options.tombala ? newMasa('host', 20, { listed: true, stake: false, acik: true }) : newMasa('host', 2, { listed: true, stake: options.stake === true }) }));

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

describe('open tables (tombala)', () => {
  const tombala = (s: Seat) => s.pub().game?.pub as TombalaPublic;
  const sir = (id: string) => nameOf(`sir ${id}`);
  type Oyuncu = Seat & { api: { dispatchGame(a: unknown): void; masa(a: { k: 'otur' | 'kalk' | 'rovans' }): void } };
  const al = (p: Oyuncu, id: string, no: number) => {
    p.api.dispatchGame({ t: 'sec', no, al: true });
    p.api.dispatchGame({ t: 'hazir', muhur: nameOf(sir(id)) });
  };

  async function basla() {
    const t = await makeMasa({ tombala: true });
    await waitFor(() => tombala(t.host)?.phase === 'sec', 'the sale');
    const ali = await t.join('p1', 'Ali', true);
    const can = await t.join('p2', 'Can', true);
    await waitFor(() => tombala(can).oyuncular.length === 3, 'three players');
    al(t.host, 'host', 1);
    al(ali, 'p1', 2);
    al(can, 'p2', 3);
    await waitFor(() => tombala(t.host).oyuncular.every((o) => o.muhur !== null), 'three buyers');
    t.host.api.dispatchGame({ t: 'basla' });
    await waitFor(() => tombala(can).phase === 'karma', 'the bag');
    for (const [p, id] of [[t.host, 'host'], [ali, 'p1'], [can, 'p2']] as const) p.api.dispatchGame({ t: 'sir', sir: sir(id) });
    return { ...t, ali, can };
  }

  it('sells cards at once, takes the pul when the bag is shaken, and plays without waiting for anyone', async () => {
    const t = await basla();
    const pots = () => parseLedger(t.host.pub().ledger).filter((e) => e.t === 'pot');
    expect(pots()).toMatchObject([{ ne: 'kart', pul: { host: -2, p1: -2, p2: -2 } }]);
    expect(t.host.pub().masa.seats).toEqual(['host', 'p1', 'p2']);

    // A cut connection neither stops the bag nor costs the chair while the cards are in play.
    t.can.session.dispose();
    await waitFor(() => t.host.pub().players.find((p) => p.id === 'p2')?.online === false, 'Can gone');
    t.clock.t += 10_000;
    await waitFor(() => tombala(t.host).cekilen > 0, 'first tile');
    expect(t.host.pub().game?.pausedAt).toBeNull();
    t.clock.t += SEAT_HOLD_MS;
    await waitFor(() => tombala(t.host).cekilen > 1, 'second tile');
    expect(t.host.pub().masa.seats).toContain('p2');

    // Someone new sits down and waits for the next game; a watcher is not dealt in.
    const eda = await t.join('p3', 'Eda', true);
    await waitFor(() => tombala(eda).oyuncular.some((o) => o.id === 'p3'), 'Eda at the table');
    await t.join('p4', 'Naz');
    expect(tombala(t.host).oyuncular.map((o) => o.id)).toEqual(['host', 'p1', 'p2', 'p3']);

    // Covering what comes out wins; the engine pays each stage once.
    let tiles = tombala(t.host).cekilen;
    while (running(t.host) && tiles < 300) {
      tiles++;
      const n = tombala(t.host).taslar[0] ?? 0;
      if (kartOf(1)?.sayilar.includes(n)) t.host.api.dispatchGame({ t: 'koy', no: 1, sayi: n });
      await t.host.engine.idle();
      const before = tombala(t.host).tur;
      t.clock.t += 70_000;
      await waitFor(() => over(t.host) || tombala(t.host).tur > before, 'next tile');
    }
    await waitFor(() => over(t.host), 'the end');
    expect(pots().map((e) => e.ne)).toEqual(['kart', 'cinko', 'ikinci', 'tombala']);
    expect(pots().reduce((sum, e) => sum + Object.values(e.pul).reduce((a, b) => a + b, 0), 0)).toBeGreaterThanOrEqual(-2);
    expect(parseLedger(t.host.pub().ledger).some((e) => e.t === 'oyun')).toBe(false);

    // The next game is the owner's to open.
    t.ali.api.masa({ k: 'rovans' });
    await waitFor(() => t.host.pub().masa.again.includes('p1'), 'Ali asks');
    expect(over(t.host)).toBe(true);
    t.host.api.masa({ k: 'rovans' });
    await waitFor(() => running(t.ali) && tombala(t.ali).phase === 'sec', 'next sale');
  });

  it('plays on when someone leaves, and refunds when the owner closes the table', async () => {
    const t = await basla();
    t.clock.t += 10_000;
    await waitFor(() => tombala(t.host).cekilen > 0, 'first tile');
    t.can.api.masa({ k: 'kalk' });
    await waitFor(() => t.host.pub().masa.seats.length === 2, 'Can up');
    expect(running(t.host)).toBe(true);
    expect(t.host.pub().game?.participants).toEqual(['host', 'p1']);
    t.host.api.host?.closeTable();
    await waitFor(() => t.ali.pub().masa.closed === true, 'closed');
    const pots = parseLedger(t.ali.pub().ledger).filter((e) => e.t === 'pot');
    expect(pots.at(-1)).toMatchObject({ ne: 'iade', pul: { host: 3, p1: 3 } });
    let kese = newKese();
    for (const e of pots) kese = applyChange(kese, `T#${e.n}`, changeFor(e, 'p1', (id) => id), 0);
    expect(kese.pul).toBe(newKese().pul - 2 + 3);
  });

  it('sends a line with its number, and only where one belongs', async () => {
    expect(parseWireAction({ k: 'laf', id: 'tombala-cekildi', sayi: 52 })).toEqual({ k: 'laf', id: 'tombala-cekildi', sayi: 52 });
    expect(parseWireAction({ k: 'laf', id: 'tombala-cekildi', sayi: '<b>' })).toEqual({ k: 'laf', id: 'tombala-cekildi' });
    expect(parseWireAction({ k: 'laf', id: 'selam', sayi: 52 })).toEqual({ k: 'laf', id: 'selam' });
    const chat = [{ n: 1, t: 'soz', by: 'a', name: 'A', laf: 'tombala-cekildi', sayi: 'x' }, { n: 2, t: 'soz', by: 'a', name: 'A', laf: 'tombala-cekildi', sayi: 9 }];
    expect(parseMasaState({ ...newMasa('a', 20, { listed: true, stake: false, acik: true }), chat })?.chat.map((l) => l.n)).toEqual([2]);
  });
});
