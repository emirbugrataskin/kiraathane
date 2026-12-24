import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import { createMemoryStore } from '../../lib/storage';
import { DesteBellek } from '../shared/kart/bellek';
import { owed, shuffler } from '../shared/kart/deste';
import { after, ACAMAYAN, COUNT_MS, GRACE_MS, okeyInit, okeyLose, okeyReduce, okeyScores, okeyTick, parseOkeyAction, parseOkeySettings, waitingFor, type El, type OkeyAction, type OkeySettings, type OkeyState, type Ref } from './logic';
import { enIyi, islenir, isOkey, okeyOf, perOf, tasOf } from './tas';

const ctx = (now = 0) => ({ now, rng: createRng(1) });
const start = (settings: Partial<OkeySettings> = {}): OkeyState =>
  okeyInit({ ...ctx(), settings: { tur: 'duz', puan: 10, el: 1, sure: 0, ...settings }, content: { load: () => Promise.resolve(null) }, players: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, color: '#fff' })) });
const act = (s: OkeyState, seat: number, a: OkeyAction, now = 0) => okeyReduce(s, { ...a, playerId: s.players[seat] ?? '' }, ctx(now));

const browsers = () => [0, 1, 2, 3].map(() => new DesteBellek(createMemoryStore()));
/** What the browsers do by themselves. */
function serve(state: OkeyState, who: DesteBellek[]): OkeyState {
  let s = state;
  for (let guard = 0; guard < 60; guard++) {
    const turn = shuffler(s.deste);
    const seat = turn ?? [0, 1, 2, 3].find((x) => owed(s.deste, x).length > 0);
    if (seat === undefined) return s;
    const mine = who[seat];
    const action = turn !== null ? mine?.round(s.deste, seat) : { t: 'kilit' as const, hand: s.deste.hand, k: owed(s.deste, seat).map((p): [number, string] => [p, mine?.lock(s.deste, seat, p) ?? '']) };
    if (!action) throw new Error('no action');
    const next = act(s, seat, action);
    if (next === s) throw new Error(`refused ${action.t}`);
    s = next;
  }
  return s;
}

/** A hand of tiles everybody can see, to test the rules without locks. Yellow 8 is turned up. */
const [S, K, M, Y] = [0, 1, 2, 3];
const OKEY = tasOf(S, 9);
const run = (renk: number, from: number, len: number, copy = 0) => Array.from({ length: len }, (_, i) => tasOf(renk, from + i, copy));
const els = (seat: number, taslar: number[]): El[] => taslar.map((tas, i) => ({ p: seat * 30 + i, tas }));
function table(settings: Partial<OkeySettings>, mine: number[], more: Partial<OkeyState> = {}): OkeyState {
  const s = start(settings);
  const other = settings.tur === 'yuzbir' ? [tasOf(M, 2), tasOf(M, 5)] : [tasOf(M, 2)];
  return { ...s, phase: 'oyna', step: 'at', gosterge: tasOf(S, 8), next: 0, end: 40, hands: [els(0, mine), els(1, other), els(2, other), els(3, other)], deste: { ...s.deste, pass: 8, d: [] }, ...more };
}
const ref = (i: number): Ref => [i, null];
const refs = (from: number, len: number): Ref[] => Array.from({ length: len }, (_, i) => ref(from + i));

describe('düz okey', () => {
  const hand = [...run(K, 4, 3), ...run(M, 10, 4), tasOf(S, 5), tasOf(K, 5), tasOf(Y, 5), ...run(Y, 9, 4)];

  it('finishes with fourteen tiles in groups and costs the others two', () => {
    const s = table({}, [...hand, tasOf(S, 1)]);
    const perler = [refs(0, 3), refs(3, 4), refs(7, 3), refs(10, 4)];
    const done = act(s, 0, { t: 'bit', hand: 1, ref: ref(14), perler });
    expect(done).toMatchObject({ phase: 'sayim', totals: [10, 8, 8, 8], result: null, sayim: { biten: 0, okeyle: false, ciftten: false } });
    expect(act(s, 0, { t: 'bit', hand: 1, ref: ref(14), perler: perler.slice(1) })).toBe(s);
    expect(act(s, 0, { t: 'bit', hand: 1, ref: ref(0), perler: [refs(1, 3), ...perler.slice(1)] })).toBe(s);
  });

  it('counts double for throwing the okey, and for seven pairs', () => {
    const okeyle = act(table({}, [...hand, OKEY]), 0, { t: 'bit', hand: 1, ref: ref(14), perler: [refs(0, 3), refs(3, 4), refs(7, 3), refs(10, 4)] });
    expect(okeyle.totals).toEqual([10, 6, 6, 6]);
    const pairs = [1, 2, 3, 4, 5, 6, 7].flatMap((n) => [tasOf(K, n), tasOf(K, n, 1)]);
    const cift = act(table({ puan: 0 }, [...pairs, tasOf(S, 1)]), 0, { t: 'bit', hand: 1, ref: ref(14), perler: [0, 2, 4, 6, 8, 10, 12].map((i) => refs(i, 2)) });
    expect(cift.sayim).toMatchObject({ ciftten: true, puan: [0, -4, -4, -4] });
    expect(cift.result).toEqual({ winners: ['a'], why: 'puan' });
  });

  it('draws, takes the discard of the seat before, and keeps turns', () => {
    const s = table({}, [...hand, tasOf(S, 1)]);
    expect(act(s, 1, { t: 'cek', hand: 1, yan: false })).toBe(s);
    const thrown = act(s, 0, { t: 'at', hand: 1, ref: ref(14) });
    expect(thrown).toMatchObject({ turn: 1, step: 'cek' });
    expect(act(thrown, 1, { t: 'at', hand: 1, ref: [30, null] })).toBe(thrown);
    const taken = act(thrown, 1, { t: 'cek', hand: 1, yan: true });
    expect(taken.hands[1]?.at(-1)?.tas).toBe(tasOf(S, 1));
    expect(taken.atilan[0]).toEqual([]);
  });

  it('ends without points when the stock runs out', () => {
    const s = act(table({}, [...hand, tasOf(S, 1)], { next: 40 }), 0, { t: 'at', hand: 1, ref: ref(14) });
    expect(s).toMatchObject({ phase: 'sayim', totals: [10, 10, 10, 10], sayim: { biten: null } });
  });
});

describe('101 okey', () => {
  const yuzbir = { tur: 'yuzbir' as const };
  // 36 + 33 + 33 = 102
  const good = [...run(K, 11, 3), ...run(M, 10, 3), ...run(Y, 10, 3)];
  const perler = [refs(0, 3), refs(3, 3), refs(6, 3)];

  it('opens with 101 or more, or five pairs', () => {
    const s = table(yuzbir, [...good, tasOf(S, 1), tasOf(S, 2)]);
    expect(act(s, 0, { t: 'ac', hand: 1, perler: perler.slice(0, 2) })).toBe(s);
    const open = act(s, 0, { t: 'ac', hand: 1, perler });
    expect(open).toMatchObject({ acan: ['per', null, null, null], olay: { t: 'ac', deger: 102 } });
    expect(open.hands[0]).toHaveLength(2);
    const pairs = [1, 2, 3, 4, 5].flatMap((n) => [tasOf(K, n), tasOf(K, n, 1)]);
    const c = table(yuzbir, [...pairs, tasOf(S, 1)]);
    expect(act(c, 0, { t: 'ac', hand: 1, perler: [0, 2, 4, 6].map((i) => refs(i, 2)) })).toBe(c);
    expect(act(c, 0, { t: 'ac', hand: 1, perler: [0, 2, 4, 6, 8].map((i) => refs(i, 2)) }).acan[0]).toBe('cift');
  });

  it('wants a taken discard played at once, or given back', () => {
    const s = table(yuzbir, [...good, tasOf(S, 1), tasOf(S, 2)], { step: 'cek', atilan: [[], [], [], [{ p: 99, tas: tasOf(K, 10) }]] });
    const taken = act(s, 0, { t: 'cek', hand: 1, yan: true });
    expect(act(taken, 0, { t: 'at', hand: 1, ref: ref(9) })).toBe(taken);
    const back = act(taken, 0, { t: 'geri', hand: 1 });
    expect(back).toMatchObject({ step: 'cek', yanYok: true, atilan: [[], [], [], [{ p: 99 }]] });
    expect(act(back, 0, { t: 'cek', hand: 1, yan: true })).toBe(back);
    const used = act(taken, 0, { t: 'ac', hand: 1, perler: [[[99, null], ...refs(0, 3)], ...perler.slice(1)] });
    expect(used.alinan).toBeNull();
    expect(act(used, 0, { t: 'at', hand: 1, ref: ref(9) }).turn).toBe(1);
  });

  it('adds to groups once open, and fines a tile that fitted, or an okey', () => {
    const yer = [{ seat: 2, taslar: run(S, 2, 3) }];
    const s = table(yuzbir, [tasOf(S, 1), tasOf(S, 5), OKEY, tasOf(K, 1)], { yer });
    expect(act(s, 0, { t: 'isle', hand: 1, ref: ref(0), per: 0 })).toBe(s);
    const open: OkeyState = { ...s, acan: ['per', null, 'per', null] };
    expect(act(open, 0, { t: 'isle', hand: 1, ref: ref(0), per: 0 }).yer[0]?.taslar).toEqual(run(S, 1, 4));
    expect(act(open, 0, { t: 'isle', hand: 1, ref: ref(3), per: 0 })).toBe(open);
    expect(act(s, 0, { t: 'at', hand: 1, ref: ref(1) }).ceza).toEqual([101, 0, 0, 0]);
    expect(act(s, 0, { t: 'at', hand: 1, ref: ref(2) }).ceza).toEqual([101, 0, 0, 0]);
    expect(act(s, 0, { t: 'at', hand: 1, ref: ref(3) }).ceza).toEqual([0, 0, 0, 0]);
  });

  it('counts what is left, and doubles for an okey finish', () => {
    const base = { acan: ['per', 'per', 'cift', null] as OkeyState['acan'], ceza: [0, 0, 0, 101], ilkAcis: { seat: 1, tur: 0 } };
    expect(act(table(yuzbir, [tasOf(K, 1)], base), 0, { t: 'at', hand: 1, ref: ref(0) })).toMatchObject({ phase: 'sayim', totals: [-101, 7, 14, 303], result: { winners: ['a'] } });
    expect(act(table(yuzbir, [OKEY], base), 0, { t: 'at', hand: 1, ref: ref(0) }).totals).toEqual([-202, 14, 28, 101 + 2 * ACAMAYAN]);
  });

  it('doubles again for opening and finishing in one go', () => {
    const open = act(table(yuzbir, [...good, tasOf(S, 1)]), 0, { t: 'ac', hand: 1, perler });
    expect(act(open, 0, { t: 'at', hand: 1, ref: ref(9) })).toMatchObject({ totals: [-202, 404, 404, 404], sayim: { elden: true } });
  });
});

describe.each(['duz', 'yuzbir'] as const)('a whole hand of %s on locked tiles', (tur) => {
  it('plays to its end', () => {
    const who = browsers();
    let s = serve(start({ tur }), who);
    expect(s.phase).toBe('oyna');
    const size = tur === 'duz' ? 14 : 21;
    expect(s.hands.map((h) => h.length)).toEqual([size + 1, size, size, size]);
    for (let n = 0; n < 200 && s.phase === 'oyna'; n++) {
      const seat = s.turn;
      if (s.step === 'cek') {
        const next = serve(act(s, seat, { t: 'cek', hand: 1, yan: false }), who);
        expect(next).not.toBe(s);
        s = next;
      }
      const okey = okeyOf(s.gosterge ?? 0);
      const read = who[seat]?.hand(s.deste, seat);
      const mine = (s.hands[seat] ?? []).map((x) => ({ p: x.p, tas: x.tas ?? read?.get(x.p) ?? -1 }));
      expect(mine.every((x) => x.tas >= 0)).toBe(true);
      const refOf = (tas: number): Ref => {
        const p = mine.find((x) => x.tas === tas)?.p ?? -1;
        return [p, who[seat]?.lock(s.deste, seat, p) ?? ''];
      };
      const groups = enIyi(mine.map((x) => x.tas), okey, { donus: tur === 'duz', points: tur === 'yuzbir' });
      const rest = mine.map((x) => x.tas).filter((t) => !groups.flat().includes(t));
      let move: OkeyAction = { t: 'at', hand: 1, ref: refOf(rest.find((t) => !isOkey(t, okey)) ?? rest[0] ?? mine[0]?.tas ?? -1) };
      if (tur === 'duz' && rest.length === 1) move = { t: 'bit', hand: 1, ref: refOf(rest[0] ?? -1), perler: groups.map((g) => g.map(refOf)) };
      else if (tur === 'yuzbir' && rest.length > 0 && groups.length > 0) {
        const worth = groups.reduce((sum, g) => sum + (perOf(g, okey, false)?.deger ?? 0), 0);
        if (s.acan[seat] === 'per' || worth >= 101) {
          const open = act(s, seat, { t: 'ac', hand: 1, perler: groups.map((g) => g.map(refOf)) });
          expect(open).not.toBe(s);
          s = open;
        }
      }
      if (tur === 'yuzbir' && s.acan[seat]) {
        const left = mine.filter((x) => s.hands[seat]?.some((h) => h.p === x.p));
        for (const x of left.slice(1)) {
          const per = s.yer.findIndex((y) => islenir(y.taslar, x.tas, okey) !== null);
          if (per >= 0) s = act(s, seat, { t: 'isle', hand: 1, ref: refOf(x.tas), per });
        }
        const last = mine.find((x) => s.hands[seat]?.some((h) => h.p === x.p));
        if (last) move = { t: 'at', hand: 1, ref: refOf(last.tas) };
      }
      const next = serve(act(s, seat, move), who);
      expect(next).not.toBe(s);
      s = next;
    }
    expect(s.phase).toBe('sayim');
    expect(who.every((b) => b.honest(s.deste, s.shown))).toBe(true);
    if (tur === 'yuzbir') expect(s.result).not.toBeNull();
    else {
      const next = okeyTick(s, COUNT_MS);
      expect(next).toMatchObject({ phase: 'kar', first: 1, turn: 1, sayim: null });
    }
  }, 30_000);
});

describe('okey masası', () => {
  it('drops a player who is gone for good, and names the one who is ahead', () => {
    const s = table({ sure: 30 }, [tasOf(K, 1), tasOf(K, 2)], { deadline: 30_000, totals: [3, 9, 5, 1] });
    expect(waitingFor(s)).toBe(0);
    expect(okeyTick(s, 30_000 + GRACE_MS - 1)).toBe(s);
    const over = okeyTick(s, 30_000 + GRACE_MS);
    expect(over.result).toEqual({ winners: ['b'], why: 'sure' });
    expect(okeyScores(over)).toEqual({ a: 0, b: 1, c: 0, d: 0 });
    // Fewest points lead in 101.
    expect(okeyLose({ ...s, settings: { ...s.settings, tur: 'yuzbir' } }, 'a', 'kalkti').result?.winners).toEqual(['d']);
  });

  it('gives a point for the twin of the indicator, in the first turn only', () => {
    const who = browsers();
    const dealt = serve(start(), who);
    const seat = 0;
    const read = who[seat]?.hand(dealt.deste, seat) ?? new Map<number, number>();
    const [p, tas] = [...read].find(([, t]) => t < 104) ?? [0, 0];
    const k = who[seat]?.lock(dealt.deste, seat, p) ?? '';
    const s: OkeyState = { ...dealt, gosterge: (tas + 52) % 104 };
    const shown = act(s, seat, { t: 'goster', hand: 1, ref: [p, k] });
    expect(shown).toMatchObject({ gosterdi: 0, totals: [10, 9, 9, 9] });
    expect(act({ ...s, tur: 5 }, seat, { t: 'goster', hand: 1, ref: [p, k] }).gosterdi).toBeNull();
    expect(act({ ...s, gosterge: (tas + 1) % 13 }, seat, { t: 'goster', hand: 1, ref: [p, k] }).gosterdi).toBeNull();
  });

  it('reads only well-formed actions and settings', () => {
    expect(after(3)).toBe(0);
    expect(parseOkeyAction({ t: 'cek', hand: 1, yan: false, x: 1 })).toEqual({ t: 'cek', hand: 1, yan: false });
    expect(parseOkeyAction({ t: 'cek', hand: 1 })).toBeNull();
    expect(parseOkeyAction({ t: 'at', hand: 1, ref: [3, 'x'] })).toBeNull();
    expect(parseOkeyAction({ t: 'ac', hand: 1, perler: [[[1, null]]] })).toBeNull();
    expect(parseOkeyAction({ t: 'ac', hand: 1, perler: [[[1, null], [2, null]]] })).not.toBeNull();
    expect(parseOkeySettings({ tur: 'yuzbir', el: 2, puan: 7 })).toEqual({ tur: 'yuzbir', el: 3, puan: 10, sure: 0 });
  });
});
