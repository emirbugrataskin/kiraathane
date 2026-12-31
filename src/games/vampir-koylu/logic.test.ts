import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import {
  ALIVE_POINTS,
  DAWN_MS,
  GHOST_LINES_PER_ROUND,
  HUNCH_POINTS,
  HUNTER_MS,
  JESTER_POINTS,
  ROLES_MS,
  SAVE_POINTS,
  SHOT_MS,
  SHOT_POINTS,
  VERDICT_MS,
  VISION_POINTS,
  VK_DEFAULTS,
  VOTE_STEP_MS,
  WHISPERS_PER_NIGHT,
  WHISPER_MAX,
  WIN_POINTS,
  canPick,
  loneFang,
  parseVkAction,
  parseVkSettings,
  seerSleeps,
  vkFinalScores,
  vkPrivate,
  vkPublic,
  vkReduce,
  vkSetOnline,
  vkSkip,
  vkStart,
  vkStop,
  vkTick,
  winnerOf,
  type VkAction,
  type VkState,
} from './logic';
import { ALL_LINES, dawnLine, hunterShotLine, verdictLine } from './narrator';
import { EXTRA_ROLES, MAX_PLAYERS, MIN_PLAYERS, ROLES, autoVampires, castFor, castLine, maxVampires, playersForVampires, type Role } from './roles';

const ctx = (now: number, seed = 7) => ({ now, rng: createRng(seed) });
/** One clock for the whole file: it only ever moves forward, and every game starts at "now". */
let clock = 1000;
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

/** A game with the roles dealt by hand: p1 gets the first role, p2 the second… */
function game(roles: Role[], settings = VK_DEFAULTS): VkState {
  const players = ids(roles.length);
  const state = vkStart(players, settings, ctx(clock));
  return { ...state, roles: Object.fromEntries(players.map((id, i) => [id, roles[i] ?? 'koylu'])) };
}

const act = (state: VkState, playerId: string, action: VkAction): VkState => vkReduce(state, { ...action, playerId }, ctx((clock += 10)));
const pick = (state: VkState, who: string, target: string, lock = true) => act(state, who, { type: 'pick', target, lock });
const vote = (state: VkState, who: string, target: string | null) => act(state, who, { type: 'vote', target });
const skip = (state: VkState) => vkSkip(state, ctx((clock += 10)));
const everyoneReady = (state: VkState) => state.players.reduce((s, id) => (s.alive.includes(id) || s.phase === 'roles' ? act(s, id, { type: 'ready' }) : s), state);

/** Let the clock run out on the current phase. */
function timeout(state: VkState): VkState {
  clock = state.deadline;
  return vkTick(state, ctx(clock));
}

/** Turn every vote over and wait out the result. */
function throughVerdict(state: VkState): VkState {
  let s = state;
  while (s.phase === 'verdict' && !s.open) s = timeout(s);
  return s;
}

const CLASSIC5: Role[] = ['vampir', 'doktor', 'gozcu', 'koylu', 'koylu'];

describe('vampir köylü: the vampires\' channel', () => {
  const TABLE: Role[] = ['vampir', 'vampir', 'usak', 'doktor', 'gozcu', 'koylu', 'koylu', 'koylu'];
  const whisper = (state: VkState, who: string, text: string) => act(state, who, { type: 'whisper', text });

  it('lets living vampires talk at night, and only they can read it', () => {
    let s = everyoneReady(game(TABLE));
    expect(s.phase).toBe('night');
    s = whisper(s, 'p1', 'p6 çok konuşuyor');
    s = whisper(s, 'p2', 'Buna gidelim');
    expect(vkPrivate(s, 'p1')?.den).toEqual([
      { from: 'p1', text: 'p6 çok konuşuyor', round: 1 },
      { from: 'p2', text: 'Buna gidelim', round: 1 },
    ]);
    expect(vkPrivate(s, 'p2')?.den).toHaveLength(2);
    // Not the servant, not the village, and nothing of it in the public view.
    for (const id of ['p3', 'p4', 'p5', 'p6']) expect(vkPrivate(s, id)?.den).toBeNull();
    expect(JSON.stringify(vkPublic(s))).not.toContain('Buna gidelim');
  });

  it('ignores everyone who is not a living vampire', () => {
    const s = everyoneReady(game(TABLE));
    for (const id of ['p3', 'p4', 'p6', 'stranger']) expect(whisper(s, id, 'ben de vampirim')).toBe(s);
    const dead = { ...s, alive: s.alive.filter((id) => id !== 'p2') };
    expect(whisper(dead, 'p2', 'mezardan selam')).toBe(dead);
  });

  it('is closed by day: vampires argue out loud like everyone else', () => {
    let s = everyoneReady(game(TABLE));
    s = whisper(s, 'p1', 'gece notu');
    s = timeout(timeout(s));
    expect(s.phase).toBe('day');
    expect(whisper(s, 'p1', 'gündüz notu')).toBe(s);
    // What was said stays readable for the next night.
    expect(vkPrivate(s, 'p1')?.den).toHaveLength(1);
  });

  it('shows the channel to the dead, who see everything', () => {
    let s = everyoneReady(game(TABLE));
    s = whisper(s, 'p1', 'p6 gitsin');
    s = pick(pick(s, 'p1', 'p6'), 'p2', 'p6');
    s = timeout(s);
    expect(s.alive).not.toContain('p6');
    expect(vkPrivate(s, 'p6')?.den).toHaveLength(1);
    expect(vkPrivate(s, 'p7')?.den).toBeNull();
  });

  it('tidies the text, caps its length and the number of lines per night', () => {
    expect(parseVkAction({ type: 'whisper', text: '  bu   gece \n p4  ' })).toEqual({ type: 'whisper', text: 'bu gece p4' });
    expect(parseVkAction({ type: 'whisper', text: '   ' })).toBeNull();
    expect(parseVkAction({ type: 'whisper', text: 7 })).toBeNull();
    const long = parseVkAction({ type: 'whisper', text: 'a'.repeat(500) });
    expect(long?.type === 'whisper' && long.text.length).toBe(WHISPER_MAX);

    let s = everyoneReady(game(TABLE));
    for (let i = 0; i < WHISPERS_PER_NIGHT + 5; i++) s = whisper(s, 'p1', `satır ${i}`);
    expect(s.whispers).toHaveLength(WHISPERS_PER_NIGHT);
    expect(whisper(s, 'p2', 'benim hakkım duruyor').whispers).toHaveLength(WHISPERS_PER_NIGHT + 1);
  });
});

describe('vampir köylü: the dead at their own table', () => {
  const haunt = (state: VkState, who: string, text: string) => act(state, who, { type: 'haunt', text });
  const bitten = (roles: Role[], victim: string) => {
    let s = skip(game(roles));
    s = pick(s, 'p1', victim);
    return skip(s);
  };

  it('lets the dead write at any hour, and only the dead read it', () => {
    let s = bitten(CLASSIC5, 'p4');
    expect(s.phase).toBe('dawn');
    s = haunt(s, 'p4', 'beni p1 ısırdı');
    s = haunt(skip(s), 'p4', 'gündüz de buradayım');
    expect(vkPrivate(s, 'p4')?.seance?.map((l) => l.text)).toEqual(['beni p1 ısırdı', 'gündüz de buradayım']);
    for (const id of s.alive) expect(vkPrivate(s, id)?.seance).toBeNull();
    expect(JSON.stringify(vkPublic(s))).not.toContain('beni p1');
  });

  it('ignores the living, vampires included', () => {
    const s = bitten(CLASSIC5, 'p4');
    for (const id of [...s.alive, 'stranger']) expect(haunt(s, id, 'ben de öldüm')).toBe(s);
  });

  it('keeps a hunter out until the last shot is settled', () => {
    let s = skip(bitten(['vampir', 'doktor', 'gozcu', 'avci', 'koylu', 'koylu', 'koylu'], 'p4'));
    expect(s.phase).toBe('hunter');
    expect(vkPrivate(s, 'p4')?.seance).toBeNull();
    expect(haunt(s, 'p4', 'kim vampir?')).toBe(s);
    s = act(s, 'p4', { type: 'shoot', target: 'p5' });
    expect(haunt(s, 'p4', 'artık buradayım').seance).toHaveLength(1);
  });

  it('does not lose a line that lands on a deadline', () => {
    const s = bitten(CLASSIC5, 'p4');
    const late = vkReduce(s, { type: 'haunt', text: 'geç kaldım', playerId: 'p4' }, ctx(s.deadline + 1));
    expect(late.seance).toHaveLength(1);
  });

  it('remembers how many had died, cleans the text and limits each round', () => {
    let s = bitten(CLASSIC5, 'p4');
    for (let i = 0; i < GHOST_LINES_PER_ROUND + 3; i++) s = haunt(s, 'p4', `satır ${i}`);
    expect(s.seance).toHaveLength(GHOST_LINES_PER_ROUND);
    expect(s.seance[0]).toMatchObject({ after: 1, round: 1 });
    expect(parseVkAction({ type: 'haunt', text: '  a \n b ' })).toEqual({ type: 'haunt', text: 'a b' });
    expect(parseVkAction({ type: 'haunt', text: ' ' })).toBeNull();
  });

  it('closes when the game is over', () => {
    const s = vkStop(haunt(bitten(CLASSIC5, 'p4'), 'p4', 'selam'));
    expect(vkPrivate(s, 'p4')?.seance).toBeNull();
  });
});

describe('vampir köylü: the chore of the night', () => {
  it('is one for the whole village, and a different one each night', () => {
    let s = game(CLASSIC5);
    expect(vkPublic(s).chore).toBeNull();
    const seen: (string | undefined)[] = [];
    for (let night = 0; night < 5; night++) {
      s = skip(s);
      expect(s.phase).toBe('night');
      seen.push(vkPublic(s).chore?.id);
      expect(vkPublic(s).chore?.at).toBe(s.startedAt);
      while (!(s.phase === 'verdict' && s.open)) s = skip(s);
    }
    expect(new Set(seen).size).toBe(5);
  });

  it('survives a game saved before chores and ghosts existed', () => {
    const { seance: _s, choreOrder: _o, chore: _c, ...old } = game(CLASSIC5);
    const s = skip(old as VkState);
    expect(vkPublic(s).chore?.id).toBeDefined();
    expect(vkPrivate(vkStop(s), 'p1')).not.toBeNull();
  });
});

describe('vampir köylü: the cast', () => {
  it('deals exactly one role per player at every table size', () => {
    for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n++) {
      const cast = castFor(n, 'auto');
      expect(cast).toHaveLength(n);
      expect(cast.filter((r) => r === 'vampir')).toHaveLength(autoVampires(n));
      expect(cast.filter((r) => r === 'doktor')).toHaveLength(1);
      expect(cast.filter((r) => r === 'gozcu')).toHaveLength(1);
      // Always a few plain villagers, so "I am just a villager" stays believable.
      expect(cast.filter((r) => r === 'koylu').length).toBeGreaterThanOrEqual(2);
    }
  });

  it('follows the plan for vampires: one up to 7, two up to 11, three from 12', () => {
    expect([5, 6, 7].map(autoVampires)).toEqual([1, 1, 1]);
    expect([8, 9, 10, 11].map(autoVampires)).toEqual([2, 2, 2, 2]);
    expect([12, 13, 16].map(autoVampires)).toEqual([3, 3, 3]);
    expect(autoVampires(17)).toBe(4);
  });

  it('keeps a small table simple and adds one role at a time as it grows', () => {
    expect(castFor(5, 'auto')).toEqual(['vampir', 'gozcu', 'doktor', 'koylu', 'koylu']);
    expect(castFor(6, 'auto').filter((r) => r !== 'koylu')).toEqual(['vampir', 'gozcu', 'doktor']);
    for (const extra of EXTRA_ROLES) {
      expect(castFor(extra.from - 1, 'auto')).not.toContain(extra.role);
      expect(castFor(extra.from, 'auto')).toContain(extra.role);
      expect(castFor(MAX_PLAYERS, 'auto').filter((r) => r === extra.role)).toHaveLength(1);
    }
  });

  it('plays the classic cast at any size when asked', () => {
    const cast = castFor(14, 'classic');
    expect(new Set(cast)).toEqual(new Set<Role>(['vampir', 'gozcu', 'doktor', 'koylu']));
    expect(cast).toHaveLength(14);
  });

  it('keeps a chosen vampire count within what the table can bear', () => {
    expect(castFor(5, 'auto', 3).filter((r) => r === 'vampir')).toHaveLength(maxVampires(5));
    expect(maxVampires(5)).toBe(1);
    expect(castFor(6, 'auto', 2).filter((r) => r === 'vampir')).toHaveLength(2);
    expect(castFor(10, 'auto', 3).filter((r) => r === 'vampir')).toHaveLength(3);
    expect(castFor(10, 'auto', 1).filter((r) => r === 'vampir')).toHaveLength(1);
  });

  it('names the smallest table that gets the chosen count', () => {
    for (const v of [1, 2, 3, 4]) {
      const n = playersForVampires(v);
      expect(castFor(n, 'auto', v).filter((r) => r === 'vampir')).toHaveLength(v);
      if (n > MIN_PLAYERS) expect(maxVampires(n - 1)).toBeLessThan(v);
    }
  });

  it('describes the cast in a sentence', () => {
    expect(castLine(castFor(8, 'auto'))).toBe('2 Vampir, 1 Gözcü, 1 Doktor, 1 Avcı, 3 Köylü');
  });

  it('gives everyone a role when the game starts, shuffled by the seed', () => {
    const a = vkStart(ids(9), VK_DEFAULTS, ctx(0, 1));
    const b = vkStart(ids(9), VK_DEFAULTS, ctx(0, 2));
    expect(Object.values(a.roles).sort()).toEqual([...castFor(9, 'auto')].sort());
    expect(a.roles).not.toEqual(b.roles);
    expect(a.phase).toBe('roles');
  });
});

describe('vampir köylü: a whole game', () => {
  it('plays night, dawn, day, vote and verdict until the village hangs the vampire', () => {
    let s = game(CLASSIC5);
    s = everyoneReady(s);
    expect(s.phase).toBe('night');
    expect(s.round).toBe(1);

    // Night 1: the vampire bites p4, the doctor guards p3, the villagers guess. With one vampire at the
    // table the seer sleeps the first night, so her pick on p1 is only a hunch.
    s = pick(s, 'p1', 'p4');
    s = pick(s, 'p2', 'p3');
    s = pick(s, 'p3', 'p1');
    s = pick(s, 'p4', 'p1');
    expect(s.phase).toBe('night');
    s = pick(s, 'p5', 'p2');
    expect(s.phase).toBe('dawn');
    expect(s.alive).toEqual(['p1', 'p2', 'p3', 'p5']);
    expect(s.dawn?.victim).toBe('p4');
    expect(s.visions).toEqual([]);

    s = timeout(s);
    expect(s.phase).toBe('day');
    s = act(s, 'p3', { type: 'point', target: 'p1' });
    expect(vkPublic(s).points).toEqual({ p3: 'p1' });
    s = everyoneReady(s);
    expect(s.phase).toBe('vote');

    s = vote(s, 'p1', 'p3');
    s = vote(s, 'p2', 'p1');
    s = vote(s, 'p3', 'p1');
    s = vote(s, 'p5', null);
    expect(s.phase).toBe('verdict');
    expect(vkPublic(s).verdict?.shown).toEqual([]);
    expect(s.alive).toContain('p1');

    s = timeout(s);
    expect(vkPublic(s).verdict?.shown).toHaveLength(1);
    s = throughVerdict(s);
    expect(s.open).toBe(true);
    expect(vkPublic(s).verdict?.result).toMatchObject({ hanged: 'p1', tie: false, role: 'vampir', counts: { p1: 2, p3: 1, '': 1 } });
    expect(s.alive).not.toContain('p1');

    s = timeout(s);
    expect(s.phase).toBe('done');
    expect(s.winner).toBe('koy');
    // Village: 1000 each, dead or alive; 300 for surviving; the hunches of the seer and p4 were right.
    expect(vkFinalScores(s)).toEqual({
      p1: 0,
      p2: WIN_POINTS + ALIVE_POINTS,
      p3: WIN_POINTS + ALIVE_POINTS + HUNCH_POINTS,
      p4: WIN_POINTS + HUNCH_POINTS,
      p5: WIN_POINTS + ALIVE_POINTS,
    });
    expect(vkPublic(s).over?.roles).toEqual(s.roles);
  });

  it('gives the game to the vampires once they are as many as the rest', () => {
    let s = skip(game(CLASSIC5)); // roles -> night
    s = pick(s, 'p1', 'p3');
    s = skip(s); // dawn: p3 is dead
    s = skip(s); // day
    s = skip(s); // vote
    s = vote(s, 'p1', 'p2');
    s = vote(s, 'p4', 'p2');
    s = skip(skip(skip(s))); // count the votes, open the verdict, move on
    expect(s.alive).toEqual(['p1', 'p4', 'p5']);
    expect(s.phase).toBe('night');
    s = pick(s, 'p1', 'p4');
    s = skip(s);
    expect(s.alive).toEqual(['p1', 'p5']);
    s = skip(s);
    expect(s.phase).toBe('done');
    expect(s.winner).toBe('vampir');
    expect(vkFinalScores(s).p1).toBe(WIN_POINTS + ALIVE_POINTS);
    expect(vkFinalScores(s).p5).toBe(ALIVE_POINTS);
  });

  it('counts the servant with the vampires, and lets him win with them', () => {
    expect(winnerOf({ alive: ['a', 'b', 'c', 'd'], roles: { a: 'vampir', b: 'usak', c: 'koylu', d: 'doktor' } })).toBe('vampir');
    expect(winnerOf({ alive: ['a', 'b', 'c', 'd', 'e'], roles: { a: 'vampir', b: 'usak', c: 'koylu', d: 'doktor', e: 'koylu' } })).toBeNull();
    expect(winnerOf({ alive: ['b', 'c'], roles: { a: 'vampir', b: 'usak', c: 'koylu' } })).toBe('koy');
  });
});

describe('vampir köylü: the night', () => {
  const night = (roles: Role[] = CLASSIC5) => skip(game(roles));

  it('saves whoever the doctor guards, and pays the doctor for it', () => {
    let s = night();
    s = pick(s, 'p1', 'p4');
    s = pick(s, 'p2', 'p4');
    s = skip(s);
    expect(s.dawn?.victim).toBeNull();
    expect(s.alive).toHaveLength(5);
    expect(s.nights[0]).toMatchObject({ bitten: 'p4', died: null, savedBy: 'doktor', guarded: 'p4' });
    expect(s.awards).toContainEqual({ id: 'p2', why: 'save', points: SAVE_POINTS });
    expect(vkPrivate(s, 'p2')?.saves).toBe(1);
    expect(vkPrivate(s, 'p2')?.news).toBe('saved');
    expect(vkPrivate(s, 'p1')?.news).toBeNull();
  });

  it('does not let the doctor guard the same person two nights in a row', () => {
    let s = night();
    s = pick(s, 'p2', 'p2');
    s = skip(skip(skip(skip(skip(skip(s)))))); // dawn, day, vote, verdict (nobody), next night
    expect(s.phase).toBe('night');
    expect(s.round).toBe(2);
    expect(vkPrivate(s, 'p2')?.barred).toBe('p2');
    expect(canPick(s, 'p2', 'p2')).toBe(false);
    expect(pick(s, 'p2', 'p2')).toBe(s);
    expect(pick(s, 'p2', 'p3').picks.p2).toEqual({ target: 'p3', locked: true });
  });

  it('never lets vampires bite each other, or anyone pick the dead', () => {
    let s = night(['vampir', 'vampir', 'doktor', 'gozcu', 'koylu', 'koylu', 'koylu', 'koylu']);
    expect(pick(s, 'p1', 'p2')).toBe(s);
    expect(pick(s, 'p4', 'p4')).toBe(s); // the seer cannot watch herself
    s = pick(s, 'p1', 'p5');
    s = pick(s, 'p2', 'p5');
    s = skip(s);
    expect(s.alive).not.toContain('p5');
    s = skip(skip(skip(skip(skip(s)))));
    expect(s.phase).toBe('night');
    expect(pick(s, 'p1', 'p5')).toBe(s);
    expect(pick(s, 'p5', 'p1')).toBe(s);
  });

  it('settles a split between vampires by lot among their picks', () => {
    const outcomes = new Set<string | null>();
    for (let seed = 1; seed <= 12; seed++) {
      let s = night(['vampir', 'vampir', 'doktor', 'gozcu', 'koylu', 'koylu', 'koylu', 'koylu']);
      s = pick(s, 'p1', 'p5');
      s = pick(s, 'p2', 'p6', false);
      s = vkSkip(s, ctx(clock, seed));
      outcomes.add(s.dawn?.victim ?? null);
    }
    expect(outcomes).toEqual(new Set(['p5', 'p6']));
  });

  it('lets a pick move until it is locked, and shows vampires each other’s picks', () => {
    let s = night(['vampir', 'vampir', 'doktor', 'gozcu', 'koylu', 'koylu', 'koylu', 'koylu']);
    s = pick(s, 'p1', 'p5', false);
    s = pick(s, 'p1', 'p6', false);
    expect(vkPrivate(s, 'p2')?.matePicks).toEqual({ p1: { target: 'p6', locked: false } });
    expect(vkPrivate(s, 'p2')?.mates).toEqual(['p1']);
    expect(vkPrivate(s, 'p5')?.matePicks).toEqual({});
    expect(vkPrivate(s, 'p5')?.mates).toEqual([]);
    s = pick(s, 'p1', 'p6');
    expect(pick(s, 'p1', 'p5')).toBe(s);
  });

  it('tells the seer the truth in the morning: a vampire is a vampire, the servant is not', () => {
    let s = night(['vampir', 'usak', 'gozcu', 'doktor', 'koylu', 'koylu', 'koylu']);
    s = skip(skip(skip(skip(skip(skip(s)))))); // the seer sleeps the first night of a one-vampire table
    s = pick(s, 'p3', 'p2');
    expect(vkPrivate(s, 'p3')?.visions).toEqual([]);
    s = skip(s);
    expect(vkPrivate(s, 'p3')?.visions).toEqual([{ round: 2, target: 'p2', vampire: false }]);
    expect(s.awards.filter((a) => a.why === 'vision')).toEqual([]);
    expect(vkPrivate(s, 'p2')?.mates).toEqual(['p1']);
    expect(vkPrivate(s, 'p1')?.mates).toEqual([]);

    s = skip(skip(skip(skip(skip(s)))));
    s = pick(s, 'p3', 'p1');
    s = skip(s);
    expect(s.awards).toContainEqual({ id: 'p3', why: 'vision', points: VISION_POINTS });
    // Watching the same vampire again pays nothing more.
    s = skip(skip(skip(skip(skip(s)))));
    s = pick(s, 'p3', 'p1');
    s = skip(s);
    expect(s.awards.filter((a) => a.why === 'vision')).toHaveLength(1);
  });

  it('lets the seer of a one-vampire table sleep the first night, and the vampire feel her look', () => {
    let s = night(); // CLASSIC5: p1 vampire, p3 seer
    expect(loneFang(s)).toBe(true);
    expect(seerSleeps(s)).toBe(true);
    expect(vkPrivate(s, 'p3')?.sleepy).toBe(true);
    expect(vkPrivate(s, 'p4')?.sleepy).toBe(false);
    s = pick(s, 'p3', 'p1');
    s = skip(s);
    expect(s.visions).toEqual([]);
    expect(s.nights[0]).toMatchObject({ watched: null, hunches: { p3: 'p1' } });
    expect(s.awards).toContainEqual({ id: 'p3', why: 'hunch', points: HUNCH_POINTS });
    expect(vkPrivate(s, 'p1')?.news).toBeNull();

    s = skip(skip(skip(skip(skip(s))))); // day, vote, verdict (nobody), night 2
    expect(s.round).toBe(2);
    expect(vkPrivate(s, 'p3')?.sleepy).toBe(false);
    s = pick(s, 'p3', 'p1');
    s = skip(s);
    expect(s.visions).toEqual([{ round: 2, target: 'p1', vampire: true }]);
    expect(vkPrivate(s, 'p1')?.news).toBe('watched');
    expect(vkPrivate(s, 'p3')?.news).toBeNull();
    // The feeling lasts the dawn and the day, and is gone by night.
    s = skip(s);
    expect(s.phase).toBe('day');
    expect(vkPrivate(s, 'p1')?.news).toBe('watched');
  });

  it('keeps the plain seer when two vampires share the table', () => {
    let s = night(['vampir', 'vampir', 'doktor', 'gozcu', 'koylu', 'koylu', 'koylu', 'koylu']);
    expect(loneFang(s)).toBe(false);
    expect(vkPrivate(s, 'p4')?.sleepy).toBe(false);
    s = pick(s, 'p4', 'p1');
    s = skip(s);
    expect(s.visions).toEqual([{ round: 1, target: 'p1', vampire: true }]);
    expect(vkPrivate(s, 'p1')?.news).toBeNull();
  });

  it('lets the garlic stop the first bite only', () => {
    let s = night(['vampir', 'sarimsakci', 'doktor', 'gozcu', 'koylu', 'koylu', 'koylu']);
    expect(vkPrivate(s, 'p2')?.garlic).toBe('fresh');
    s = pick(s, 'p1', 'p2');
    s = skip(s);
    expect(s.dawn?.victim).toBeNull();
    expect(s.nights[0]?.savedBy).toBe('sarimsak');
    expect(vkPrivate(s, 'p2')?.garlic).toBe('used');
    expect(vkPrivate(s, 'p2')?.news).toBe('garlic');
    s = skip(skip(skip(skip(skip(s)))));
    s = pick(s, 'p1', 'p2');
    s = skip(s);
    expect(s.dawn?.victim).toBe('p2');
  });

  it('pays a right hunch to plain village roles only', () => {
    let s = night(['vampir', 'usak', 'gozcu', 'doktor', 'koylu', 'soytari', 'koylu']);
    s = pick(s, 'p5', 'p1');
    s = pick(s, 'p7', 'p2');
    s = pick(s, 'p2', 'p1');
    s = pick(s, 'p6', 'p1');
    s = skip(s);
    expect(s.awards).toEqual([{ id: 'p5', why: 'hunch', points: HUNCH_POINTS }]);
    expect(s.nights[0]?.hunches).toEqual({ p2: 'p1', p5: 'p1', p6: 'p1', p7: 'p2' });
  });

  it('ends the night when everyone here has locked a pick, without waiting for the absent', () => {
    let s = night();
    s = vkSetOnline(s, ['p1', 'p2', 'p3'], ctx(clock));
    s = pick(s, 'p1', 'p5');
    s = pick(s, 'p2', 'p2', false);
    s = pick(s, 'p3', 'p1');
    expect(s.phase).toBe('night');
    s = pick(s, 'p2', 'p2');
    expect(s.phase).toBe('dawn');
    expect(s.dawn?.victim).toBe('p5');
  });

  it('closes the night when the last one we were waiting for leaves', () => {
    let s = night();
    for (const id of ['p1', 'p2', 'p3', 'p4']) s = pick(s, id, id === 'p1' ? 'p5' : 'p1');
    expect(s.phase).toBe('night');
    s = vkSetOnline(s, ['p1', 'p2', 'p3', 'p4'], ctx(clock));
    expect(s.phase).toBe('dawn');
  });
});

describe('vampir köylü: the vote', () => {
  const toVote = (roles: Role[]) => skip(skip(skip(skip(game(roles))))); // roles, night (nobody bitten), dawn, day

  it('hangs nobody on a draw', () => {
    let s = toVote(CLASSIC5);
    expect(s.phase).toBe('vote');
    s = vote(s, 'p1', 'p2');
    s = vote(s, 'p2', 'p1');
    s = throughVerdict(skip(s));
    expect(vkPublic(s).verdict?.result).toMatchObject({ hanged: null, tie: true });
    expect(s.alive).toHaveLength(5);
  });

  it('hangs nobody when "nobody" has the most votes, or when no one votes', () => {
    let s = toVote(CLASSIC5);
    s = vote(s, 'p1', null);
    s = vote(s, 'p2', null);
    s = vote(s, 'p3', 'p1');
    s = throughVerdict(skip(s));
    expect(vkPublic(s).verdict?.result).toMatchObject({ hanged: null, tie: false });

    let quiet = toVote(CLASSIC5);
    quiet = throughVerdict(timeout(quiet));
    expect(quiet.open).toBe(true);
    expect(vkPublic(quiet).verdict).toMatchObject({ total: 0, result: { hanged: null, tie: false } });
  });

  it('counts the mayor twice and says so when that decided it', () => {
    let s = toVote(['vampir', 'muhtar', 'doktor', 'gozcu', 'koylu', 'koylu', 'koylu']);
    s = vote(s, 'p2', 'p1');
    s = vote(s, 'p1', 'p3');
    s = vote(s, 'p5', null);
    s = throughVerdict(skip(s));
    expect(vkPublic(s).verdict?.result).toMatchObject({ hanged: 'p1', muhtar: true, counts: { p1: 2, p3: 1, '': 1 } });
  });

  it('accepts one vote each, from the living, for the living, never for yourself', () => {
    let s = toVote(CLASSIC5);
    expect(vote(s, 'p1', 'p1')).toBe(s);
    expect(vote(s, 'p1', 'nobody-here')).toBe(s);
    s = vote(s, 'p1', 'p2');
    expect(vote(s, 'p1', 'p3')).toBe(s);
    expect(vkPublic(s).voted).toEqual(['p1']);
    expect(vkPrivate(s, 'p1')).toMatchObject({ voted: true, vote: 'p2' });
  });

  it('gives the jester his own win when the village hangs him, and plays on', () => {
    let s = toVote(['vampir', 'soytari', 'doktor', 'gozcu', 'koylu', 'koylu', 'koylu']);
    s = vote(s, 'p1', 'p2');
    s = vote(s, 'p3', 'p2');
    s = throughVerdict(skip(s));
    expect(vkPublic(s).verdict?.result).toMatchObject({ hanged: 'p2', jester: true });
    s = timeout(s);
    expect(s.phase).toBe('night');
    // The village then wins: the jester still only has his own prize.
    s = skip(skip(skip(s)));
    expect(s.phase).toBe('vote');
    s = vote(s, 'p3', 'p1');
    s = skip(throughVerdict(skip(s)));
    expect(s.winner).toBe('koy');
    expect(vkFinalScores(s).p2).toBe(JESTER_POINTS);
  });

  it('moves from talk to vote when everyone alive is ready, or when time is up', () => {
    let s = skip(skip(skip(game(CLASSIC5))));
    expect(s.phase).toBe('day');
    const untouched = s;
    s = act(s, 'p1', { type: 'point', target: 'p2' });
    s = act(s, 'p1', { type: 'point', target: 'p3' });
    expect(act(s, 'p1', { type: 'point', target: 'p1' })).toBe(s);
    expect(vkPublic(s).points).toEqual({ p1: 'p3' });
    s = act(s, 'p1', { type: 'point', target: null });
    expect(vkPublic(s).points).toEqual({});
    for (const id of ['p1', 'p2', 'p3', 'p4']) s = act(s, id, { type: 'ready' });
    expect(s.phase).toBe('day');
    expect(act(s, 'p5', { type: 'ready' }).phase).toBe('vote');
    expect(timeout(untouched).phase).toBe('vote');
  });
});

describe('vampir köylü: the hunter', () => {
  const HUNT: Role[] = ['vampir', 'avci', 'doktor', 'gozcu', 'koylu', 'koylu', 'koylu'];

  it('lets a bitten hunter take someone along before the day starts', () => {
    let s = skip(game(HUNT));
    s = pick(s, 'p1', 'p2');
    s = skip(s);
    expect(s.dawn?.victim).toBe('p2');
    // Dead, but not yet a ghost: the roles would tell him where to aim.
    expect(vkPrivate(s, 'p2')?.ghost).toBeNull();
    s = timeout(s);
    expect(s.phase).toBe('hunter');
    expect(vkPublic(s).hunter).toMatchObject({ id: 'p2', fired: false, target: null });
    expect(vkPublic(s).deaths[0]?.role).toBe('avci');
    expect(act(s, 'p3', { type: 'shoot', target: 'p1' })).toBe(s);
    s = act(s, 'p2', { type: 'shoot', target: 'p1' });
    expect(s.alive).not.toContain('p1');
    expect(vkPublic(s).hunter).toMatchObject({ fired: true, target: 'p1', targetRole: 'vampir' });
    expect(vkPrivate(s, 'p2')?.ghost).not.toBeNull();
    expect(s.deadline - s.startedAt).toBe(SHOT_MS);
    s = timeout(s);
    expect(s.winner).toBe('koy');
    expect(vkFinalScores(s).p2).toBe(WIN_POINTS + SHOT_POINTS);
  });

  it('lets a hanged hunter shoot too, then the night falls', () => {
    let s = skip(skip(skip(skip(game(HUNT)))));
    s = vote(s, 'p1', 'p2');
    s = vote(s, 'p3', 'p2');
    s = timeout(throughVerdict(skip(s)));
    expect(s.phase).toBe('hunter');
    s = act(s, 'p2', { type: 'shoot', target: 'p5' });
    s = timeout(s);
    expect(s.phase).toBe('night');
    expect(s.alive).toEqual(['p1', 'p3', 'p4', 'p6', 'p7']);
  });

  it('moves on without a shot when the hunter lets the time pass', () => {
    let s = skip(game(HUNT));
    s = pick(s, 'p1', 'p2');
    s = timeout(skip(s));
    expect(s.deadline - s.startedAt).toBe(HUNTER_MS);
    s = timeout(s);
    expect(vkPublic(s).hunter).toMatchObject({ fired: true, target: null });
    expect(timeout(s).phase).toBe('day');
  });
});

describe('vampir köylü: what each screen may know', () => {
  it('keeps roles and bonus points out of the public view until the end', () => {
    let s = skip(game(['vampir', 'doktor', 'gozcu', 'koylu', 'koylu'], { ...VK_DEFAULTS, revealRoles: false }));
    s = pick(s, 'p1', 'p4');
    s = pick(s, 'p3', 'p1');
    const during = vkPublic(s);
    expect(during.night).toEqual({ done: 2, expected: 5 });
    expect(during.over).toBeNull();
    expect(JSON.stringify(during)).not.toContain('p1":"vampir');
    s = skip(s);
    const dawn = vkPublic(s);
    expect(dawn.deaths).toEqual([{ id: 'p4', round: 1, cause: 'bite', role: null }]);
    expect(Object.values(dawn.scores).every((v) => v === 0)).toBe(true);
    expect(dawn.cast).toEqual(['vampir', 'gozcu', 'doktor', 'koylu', 'koylu']);
    // The seer's (sleepy) hunch already paid: it only counts at the end.
    expect(vkFinalScores(s).p3).toBe(HUNCH_POINTS);
  });

  it('shows the role of the dead when the table plays with open deaths', () => {
    let s = skip(game(CLASSIC5));
    s = pick(s, 'p1', 'p4');
    s = skip(s);
    expect(vkPublic(s).deaths[0]?.role).toBe('koylu');
  });

  it('lets the dead see everything, and the living only their own corner', () => {
    let s = skip(game(CLASSIC5));
    s = pick(s, 'p1', 'p4');
    s = skip(skip(skip(skip(skip(skip(s))))));
    expect(s.phase).toBe('night');
    s = pick(s, 'p1', 'p5', false);
    expect(vkPrivate(s, 'p4')?.ghost).toEqual({ roles: s.roles, picks: { p1: { target: 'p5', locked: false } } });
    expect(vkPrivate(s, 'p5')?.ghost).toBeNull();
    expect(vkPrivate(s, 'p5')).toMatchObject({ role: 'koylu', alive: true, mates: [], visions: [], barred: null });
    expect(vkPrivate(s, 'stranger')).toBeNull();
    expect(pick(s, 'p4', 'p1')).toBe(s);
  });
});

describe('vampir köylü: clocks, parsing, narrator', () => {
  it('moves every phase on when its time is up', () => {
    let s = game(CLASSIC5);
    expect(s.deadline - s.startedAt).toBe(ROLES_MS);
    expect(vkTick(s, ctx(s.deadline - 1))).toBe(s);
    s = timeout(s);
    expect(s.phase).toBe('night');
    expect(s.deadline - s.startedAt).toBe(VK_DEFAULTS.secondsNight * 1000);
    s = timeout(s);
    expect(s.phase).toBe('dawn');
    expect(s.deadline - s.startedAt).toBe(DAWN_MS);
    s = timeout(s);
    expect(s.phase).toBe('day');
    expect(s.deadline - s.startedAt).toBe(VK_DEFAULTS.secondsToTalk * 1000);
    s = timeout(s);
    expect(s.phase).toBe('vote');
    s = vote(s, 'p1', 'p2');
    s = timeout(s);
    expect(s.phase).toBe('verdict');
    expect(s.deadline - s.startedAt).toBe(VOTE_STEP_MS);
    s = throughVerdict(s);
    expect(s.deadline - s.startedAt).toBe(VERDICT_MS);
    expect(act(s, 'p3', { type: 'vote', target: 'p1' })).toBe(s);
  });

  it('turns the cards over without a winner when the host ends the game early', () => {
    let s = skip(game(CLASSIC5));
    s = pick(s, 'p3', 'p1');
    s = vkStop(skip(s));
    expect(s.phase).toBe('done');
    expect(vkPublic(s).over).toMatchObject({ winner: null, roles: s.roles });
    expect(vkFinalScores(s)).toMatchObject({ p1: 0, p3: HUNCH_POINTS });
    expect(vkStop(s)).toBe(s);
  });

  it('ignores input that comes after the deadline', () => {
    const s = skip(game(CLASSIC5));
    expect(vkReduce(s, { type: 'pick', target: 'p4', lock: true, playerId: 'p1' }, ctx(s.deadline))).toBe(s);
  });

  it('starts once everyone has seen their card', () => {
    let s = game(CLASSIC5);
    for (const id of ['p1', 'p2', 'p3', 'p4']) s = act(s, id, { type: 'ready' });
    expect(s.phase).toBe('roles');
    expect(act(s, 'p1', { type: 'ready' })).toBe(s);
    expect(act(s, 'p5', { type: 'ready' }).phase).toBe('night');
  });

  it('validates actions and settings', () => {
    expect(parseVkAction({ type: 'pick', target: 'p1', lock: true })).toEqual({ type: 'pick', target: 'p1', lock: true });
    expect(parseVkAction({ type: 'pick', target: 'p1' })).toBeNull();
    expect(parseVkAction({ type: 'vote', target: null })).toEqual({ type: 'vote', target: null });
    expect(parseVkAction({ type: 'vote', target: 7 })).toBeNull();
    expect(parseVkAction({ type: 'shoot', target: '' })).toBeNull();
    expect(parseVkAction({ type: 'ready', extra: 1 })).toEqual({ type: 'ready' });
    expect(parseVkAction('ready')).toBeNull();
    expect(parseVkSettings({ cast: 'everything', vampires: 9, secondsNight: 1, secondsToTalk: 5000, revealRoles: 'yes' })).toEqual({
      ...VK_DEFAULTS,
      vampires: 4,
      secondsNight: 20,
      secondsToTalk: 900,
    });
    expect(parseVkSettings(null)).toEqual(VK_DEFAULTS);
  });

  it('has a line for everything, with only the placeholders it fills', () => {
    for (const line of ALL_LINES) {
      expect(line.length).toBeGreaterThan(15);
      expect(line.replace(/\{name\}|\{target\}/g, '')).not.toMatch(/[{}]/);
    }
    expect(dawnLine('Ece', 2)).toContain('Ece');
    expect(dawnLine(null, 3)).not.toContain('{');
    expect(verdictLine({ hanged: 'Ali', tie: false, jester: true }, 1)).toContain('Soytarı');
    expect(hunterShotLine('Ali', 'Ece', 0)).toMatch(/Ali.*Ece/);
    expect(hunterShotLine('Ali', null, 0)).not.toContain('{');
    for (const role of Object.values(ROLES)) expect(role.about.length).toBeGreaterThan(40);
  });
});
