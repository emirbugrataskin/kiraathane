import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import { createMemoryStore } from '../../lib/storage';
import {
  applyStep, BAR, beginTurn, boardText, countAt, fromBoardText, nextSteps, parseTavlaAction, pips, playSteps, reach, startPosition, tavlaInit, tavlaLose, tavlaReduce, tavlaScores, tavlaTick, waitingFor, zarAdi,
  type Position, type Side, type Step, type TavlaAction, type TavlaState,
} from './logic';
import { findChain, linkOf, MAX_ROLLS, newChain, nextLink, rollIsHonest, rollOf, saveChain, type Chain } from './zar';

const ctx = (now = 0) => ({ now, rng: createRng(1) });
const init = (sure = 0) =>
  tavlaInit({ ...ctx(), settings: { sure }, content: { load: () => Promise.resolve(null) }, players: ['a', 'b'].map((id) => ({ id, name: id, color: '#fff' })) });
const act = (s: TavlaState, playerId: string, a: TavlaAction, now = 0) => tavlaReduce(s, { ...a, playerId }, ctx(now));

/** Pieces by each side's own point numbers. */
function position(m: Record<number, number>, o: Record<number, number>, off: [number, number] = [0, 0]): Position {
  const p = Array<number>(24).fill(0);
  for (const [d, n] of Object.entries(m)) if (+d !== BAR) p[+d - 1] = n;
  for (const [d, n] of Object.entries(o)) if (+d !== BAR) p[24 - +d] = -n;
  return { p, bar: [m[BAR] ?? 0, o[BAR] ?? 0], off };
}
const steps = (pos: Position, side: Side, a: number, b: number) => nextSteps(beginTurn(pos, side, [a, b]));

const chains: [Chain, Chain] = [newChain(), newChain()];
const promised = (sure = 0) => act(act(init(sure), 'a', { t: 'soz', c: chains[0].promise }), 'b', { t: 'soz', c: chains[1].promise });
const open = (s: TavlaState, who: 0 | 1, now = 0) => act(s, who === 0 ? 'a' : 'b', { t: 'ac', n: s.n, v: linkOf(chains[who], s.n) }, now);
const roll = (s: TavlaState, now = 0) => open(open(s, 0, now), 1, now);

describe('tavla rules', () => {
  it('starts with 167 pips each', () => {
    expect(pips(startPosition(), 'm')).toBe(167);
    expect(pips(startPosition(), 'o')).toBe(167);
  });

  it('does not land on a rival door, and hits a lone piece', () => {
    expect(steps(startPosition(), 'm', 5, 5).some(([from]) => from === 24)).toBe(false);
    const { pos, hit, to } = applyStep(position({ 10: 2 }, { 20: 1 }), 'm', [10, 5]);
    expect([hit, to, pos.bar[1], countAt(pos, 'm', 5)]).toEqual([true, 5, 1, 1]);
  });

  it('brings a hit piece in first', () => {
    const pos = position({ [BAR]: 1, 10: 2 }, { 6: 2 });
    // The six would land on the rival's door at 19.
    expect(steps(pos, 'm', 6, 3)).toEqual([[BAR, 3]]);
  });

  it('uses both dice when it can, and the bigger when only one goes', () => {
    // From 14 either die goes, but then the other lands on the door at 3: only the six counts.
    expect(steps(position({ 14: 1 }, { 22: 2 }), 'm', 6, 5)).toEqual([[14, 6]]);
    // Playing 8 to 5 first would leave the five with nowhere to go.
    expect(steps(position({ 12: 1, 8: 1 }, { 18: 2 }), 'm', 5, 3)).toEqual([[8, 5], [12, 3]]);
  });

  it('forbids hit and run at home, but not outside', () => {
    const home = position({ 8: 1, 13: 1 }, { 20: 1 });
    const t = playSteps(beginTurn(home, 'm', [3, 2]), [[8, 3]]);
    expect(t && nextSteps(t)).toEqual([[13, 2]]);
    const outside = position({ 13: 1 }, { 15: 1 });
    const u = playSteps(beginTurn(outside, 'm', [3, 2]), [[13, 3]]);
    expect(u && nextSteps(u)).toEqual([[10, 2]]);
  });

  it('bears off only when everyone is home, and a big die takes the furthest piece', () => {
    expect(steps(position({ 6: 1, 7: 1 }, {}), 'm', 6, 6).every(([from]) => from === 7)).toBe(true);
    expect(steps(position({ 4: 2, 2: 1 }, {}, [12, 0]), 'm', 6, 5).map(([from]) => from)).toEqual([4, 4]);
    expect(steps(position({ 6: 1, 2: 1 }, {}, [13, 0]), 'm', 3, 1).some(([from, die]) => from === 2 && die === 3)).toBe(false);
  });

  it('reaches further points with one piece, unless the routes differ', () => {
    const r = reach(beginTurn(startPosition(), 'm', [6, 5]), 24);
    expect([...r.keys()]).toEqual([18, 13]);
    expect(r.get(13)).toHaveLength(2);
    const clash = position({ 20: 1 }, { 11: 1 });
    expect(reach(beginTurn(clash, 'm', [6, 2]), 20).has(12)).toBe(false);
  });

  it('writes the board for the Salon and reads it back', () => {
    expect(fromBoardText(boardText(startPosition()))).toEqual(startPosition());
    expect(fromBoardText('<script>')).toEqual(startPosition());
    expect([zarAdi([5, 6]), zarAdi([6, 6])]).toEqual(['Şeş beş', 'Düşeş']);
  });
});

describe('dice', () => {
  it('opens links that follow from the promise and are checked', () => {
    const [a, b] = chains;
    expect(nextLink(linkOf(a, 1))).toBe(a.promise);
    expect(nextLink(linkOf(a, 8))).toBe(linkOf(a, 7));
    const zar = rollOf(linkOf(a, 9), linkOf(b, 9), 9);
    const promise = [a.promise, b.promise];
    expect(rollIsHonest(promise, [linkOf(a, 9), linkOf(b, 9)], { n: 9, zar })).toBe(true);
    expect(rollIsHonest(promise, [linkOf(a, 9), linkOf(b, 9)], { n: 9, zar: [zar[0], (zar[1] % 6) + 1] })).toBe(false);
    expect(rollIsHonest(promise, [linkOf(a, 9), linkOf(b, 8)], { n: 9, zar })).toBe(false);
  });

  it('is fair', () => {
    const seen = Array<number>(7).fill(0);
    for (let i = 0; i < 6000; i++) for (const d of rollOf('a', 'b', i)) seen[d] = (seen[d] ?? 0) + 1;
    for (const n of seen.slice(1)) expect(Math.abs(n - 2000)).toBeLessThan(200);
  });

  it('keeps chains for a reload', () => {
    const store = createMemoryStore();
    for (const c of chains) saveChain(store, c);
    expect(findChain(store, chains[0].promise)).toEqual(chains[0]);
    expect(findChain(store, 'yok')).toBeNull();
  });
});

describe('a game of tavla', () => {
  it('waits for both promises and refuses a copied one', () => {
    const one = act(init(), 'a', { t: 'soz', c: chains[0].promise });
    expect(act(one, 'b', { t: 'soz', c: chains[0].promise })).toBe(one);
    expect(promised().phase).toBe('zar');
  });

  it('refuses a link that is not the next one', () => {
    const s = promised();
    expect(act(s, 'a', { t: 'ac', n: 1, v: linkOf(chains[0], 2) })).toBe(s);
    expect(act(s, 'a', { t: 'ac', n: 1, v: linkOf(chains[1], 1) })).toBe(s);
  });

  it('hurries only the one who owes something', () => {
    const s = promised(45);
    expect(tavlaTick(s, 1e9)).toBe(s);
    const one = open(s, 0, 1000);
    expect(waitingFor(one)).toBe('o');
    expect(tavlaTick(one, 45_999)).toBe(one);
    expect(tavlaTick(one, 46_000).result).toEqual({ winner: 'a', why: 'sure', mars: false });
  });

  it('gives a mars even to someone who gives up in time to avoid it', () => {
    const s: TavlaState = { ...promised(), pos: position({ 3: 5 }, { 20: 15 }, [10, 0]) };
    const lost = tavlaLose(s, 'b', 'pes');
    expect(tavlaScores(lost)).toEqual({ a: 2, b: 0 });
    expect(tavlaScores(tavlaLose(promised(), 'b', 'pes'))).toEqual({ a: 1, b: 0 });
  });

  it('parses only well formed actions', () => {
    expect(parseTavlaAction({ t: 'oyna', steps: [[24, 6]], v: 'x' })).toEqual({ t: 'oyna', steps: [[24, 6]], v: null });
    for (const bad of [null, { t: 'oyna', steps: [] }, { t: 'oyna', steps: [[26, 1]] }, { t: 'oyna', steps: [[1, 7]] }, { t: 'soz', c: 'kısa' }, { t: 'ac', n: 1.5, v: chains[0].promise }]) {
      expect(parseTavlaAction(bad)).toBeNull();
    }
  });

  it('plays random games to the end with every piece accounted for', () => {
    const rng = createRng(7);
    let mars = 0;
    for (let g = 0; g < 6; g++) {
      const mine: [Chain, Chain] = [newChain(), newChain()];
      // Every link once, so that a long game does not hash the chains over and over.
      const links = mine.map((c) => {
        const all = [c.secret];
        for (let i = 0; i < MAX_ROLLS; i++) all.push(nextLink(all[i] ?? ''));
        return all.reverse();
      });
      const linkFor = (who: 0 | 1, n: number) => links[who]?.[n] ?? '';
      let s = act(act(init(), 'a', { t: 'soz', c: mine[0].promise }), 'b', { t: 'soz', c: mine[1].promise });
      for (let guard = 0; !s.result && guard < 3000; guard++) {
        const before = s;
        if (s.phase === 'zar') {
          const who = s.open[0] === null ? 0 : 1;
          s = act(s, s.players[who], { t: 'ac', n: s.n, v: linkFor(who, s.n) });
        } else {
          let turn = beginTurn(s.pos, s.turn, s.roll?.zar ?? [1, 1]);
          const played: Step[] = [];
          for (let next = nextSteps(turn); next.length > 0; next = nextSteps(turn)) {
            const st = rng.pick(next);
            played.push(st);
            turn = playSteps(turn, [st]) ?? turn;
          }
          const who = s.turn === 'm' ? 0 : 1;
          s = act(s, s.players[who], { t: 'oyna', steps: played, v: linkFor(who, s.n + 1) });
        }
        expect(s).not.toBe(before);
        if (s.roll && s.roll.n % 25 === 0) expect(rollIsHonest(s.promise, s.link, s.roll)).toBe(true);
        for (const [side, i] of [['m', 0], ['o', 1]] as const) {
          let sum = s.pos.off[i];
          for (let d = 1; d <= BAR; d++) sum += countAt(s.pos, side, d);
          expect(sum).toBe(15);
        }
      }
      expect(s.result?.why).toBe('topladi');
      expect(s.n).toBeLessThan(MAX_ROLLS);
      if (s.result?.mars) mars++;
    }
    expect(mars).toBeLessThan(6);
  });

  it('rolls again after a tie in the opening, and the bigger die starts', () => {
    const s = roll(promised());
    const [x, y] = s.roll?.zar ?? [0, 0];
    expect(s.opening).toBe(x === y);
    if (x !== y) expect(s.turn).toBe(x > y ? 'm' : 'o');
    expect([s.phase, s.n]).toEqual(['zar', 2]);
  });
});
