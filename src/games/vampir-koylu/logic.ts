import { isRecord } from '../../lib/storage';
import { clampInt, everyoneHere } from '../shared/logic';
import type { GameCtx, PlayerId } from '../types';
import { CHORES, type ChoreId } from './chores';
import { HUNCH_ROLES, ROLES, castFor, sortRoles, type CastMode, type Role } from './roles';

/**
 * Vampir Köylü: hidden roles, night and day.
 *
 * A round is a night (everyone picks someone in secret: vampires a victim, the doctor a patient,
 * the seer a suspect, everybody else a hunch), a dawn (the narrator says who did not wake up),
 * a day (talk on the call, point at people on screen) and a vote (hang one, or nobody).
 * The village wins when no vampire is left; the vampires win when they are as many as the rest.
 *
 * Nothing in the public view tells a role apart: every living player has a pick to make each
 * night, the night only reports how many have chosen, and scores stay at zero until the end.
 */

export interface VkSettings {
  cast: CastMode;
  /** 0 = by table size. */
  vampires: number;
  secondsNight: number;
  secondsToTalk: number;
  secondsToVote: number;
  /** Show the role of whoever dies. */
  revealRoles: boolean;
}

export type VkAction =
  | { type: 'ready' }
  | { type: 'pick'; target: PlayerId; lock: boolean }
  | { type: 'point'; target: PlayerId | null }
  | { type: 'vote'; target: PlayerId | null }
  | { type: 'shoot'; target: PlayerId }
  | { type: 'whisper'; text: string }
  | { type: 'haunt'; text: string };

export type VkPhase = 'roles' | 'night' | 'dawn' | 'day' | 'vote' | 'verdict' | 'hunter' | 'done';
export type Cause = 'bite' | 'vote' | 'shot';
export type Side = 'koy' | 'vampir';
export type AwardReason = 'win' | 'alive' | 'jester' | 'vision' | 'save' | 'shot' | 'hunch';

export interface Death {
  id: PlayerId;
  round: number;
  cause: Cause;
}

/** One line in the vampires' own channel. Nobody else alive ever sees it. */
export interface Whisper {
  from: PlayerId;
  text: string;
  round: number;
}

/** One line at the ghosts' own table. Only the dead ever see it. */
export interface GhostLine {
  from: PlayerId;
  text: string;
  /** How many had died when it was said, so arrivals can be shown between the lines. */
  after: number;
  round: number;
}

/** What the whole village busies itself with tonight. The same for everyone, so it tells nothing. */
export interface NightChore {
  id: ChoreId;
  /** When that night began (game time): it names the night, so a phone can keep its own result. */
  at: number;
}

export interface NightPick {
  target: PlayerId;
  locked: boolean;
}

export interface Vision {
  round: number;
  target: PlayerId;
  vampire: boolean;
}

/** What really happened in a night. Only shown once the game is over. */
export interface NightLog {
  round: number;
  /** Who the vampires went for. */
  bitten: PlayerId | null;
  died: PlayerId | null;
  savedBy: 'doktor' | 'sarimsak' | null;
  guarded: PlayerId | null;
  watched: { target: PlayerId; vampire: boolean } | null;
  hunches: Record<PlayerId, PlayerId>;
}

export interface DayLog {
  round: number;
  votes: Record<PlayerId, PlayerId | null>;
  hanged: PlayerId | null;
}

export interface Award {
  id: PlayerId;
  why: AwardReason;
  points: number;
}

interface Verdict {
  /** Voters in the order their votes are turned over. */
  order: PlayerId[];
  hanged: PlayerId | null;
  tie: boolean;
  /** Weighted votes per player id; '' is "hang nobody". */
  counts: Record<string, number>;
  /** The mayor's double vote changed the outcome. */
  muhtar: boolean;
  variant: number;
}

interface HunterShot {
  id: PlayerId;
  target: PlayerId | null;
  /** Where the game goes once the shot is settled. */
  next: 'day' | 'night';
  round: number;
  variant: number;
}

export interface VkState {
  settings: VkSettings;
  players: PlayerId[];
  online: PlayerId[];
  roles: Record<PlayerId, Role>;
  alive: PlayerId[];
  deaths: Death[];
  phase: VkPhase;
  round: number;
  startedAt: number;
  deadline: number;
  /** `roles`: who has seen their card. `day`: who is ready to vote. */
  ready: PlayerId[];
  picks: Record<PlayerId, NightPick>;
  lastGuarded: PlayerId | null;
  garlicUsed: boolean;
  visions: Vision[];
  dawn: { victim: PlayerId | null; variant: number } | null;
  /** Day: who is pointing at whom. Public, and free to change. */
  points: Record<PlayerId, PlayerId>;
  votes: Record<PlayerId, PlayerId | null>;
  verdict: Verdict | null;
  /** `verdict`: votes turned over so far. `hunter`: 0 = aiming, 1 = the shot is shown. */
  step: number;
  /** `verdict`: the result is on screen (and the hanged player is dead). */
  open: boolean;
  hunter: HunterShot | null;
  hunterDone: boolean;
  jesterWon: boolean;
  winner: Side | null;
  nights: NightLog[];
  days: DayLog[];
  awards: Award[];
  scores: Record<PlayerId, number>;
  /** What the vampires have said to each other, newest last. */
  whispers: Whisper[];
  /** What the dead have said to each other, newest last. */
  seance: GhostLine[];
  /** The chores of this game, shuffled once: one a night, in this order. */
  choreOrder: ChoreId[];
  chore: NightChore | null;
}

export interface VkPublic {
  phase: VkPhase;
  round: number;
  startedAt: number;
  deadline: number;
  players: PlayerId[];
  alive: PlayerId[];
  /** `role` is null unless roles are shown on death (or the game is over). */
  deaths: (Death & { role: Role | null })[];
  /** The roles in this game, sorted. Everyone may know what is out there, not who is what. */
  cast: Role[];
  revealRoles: boolean;
  ready: PlayerId[];
  /** Numbers only: names would show the vampires taking longer to agree. */
  night: { done: number; expected: number } | null;
  /** Tonight's (or last night's) chore. */
  chore: NightChore | null;
  dawn: { victim: PlayerId | null; variant: number } | null;
  points: Record<PlayerId, PlayerId>;
  voted: PlayerId[];
  verdict: {
    shown: { voter: PlayerId; target: PlayerId | null }[];
    total: number;
    result: {
      hanged: PlayerId | null;
      tie: boolean;
      role: Role | null;
      jester: boolean;
      counts: Record<string, number>;
      muhtar: boolean;
      variant: number;
    } | null;
  } | null;
  hunter: { id: PlayerId; fired: boolean; target: PlayerId | null; targetRole: Role | null; variant: number } | null;
  over: {
    winner: Side | null;
    jesterWon: boolean;
    roles: Record<PlayerId, Role>;
    nights: NightLog[];
    days: DayLog[];
    shot: { round: number; by: PlayerId; target: PlayerId | null } | null;
    awards: Award[];
  } | null;
  scores: Record<PlayerId, number>;
}

export interface VkPrivate {
  role: Role;
  alive: boolean;
  /** Vampires see each other; the servant sees the vampires. Never includes yourself. */
  mates: PlayerId[];
  pick: NightPick | null;
  /** Vampires only: what the other living vampires have picked so far tonight. */
  matePicks: Record<PlayerId, NightPick>;
  /** Doctor only: last night's patient, who cannot be picked again tonight. */
  barred: PlayerId | null;
  /** Seer only. */
  visions: Vision[];
  /** Doctor only: nights on which the patient was the one attacked. */
  saves: number;
  /** Garlic seller only. */
  garlic: 'fresh' | 'used' | null;
  /** Seer only, at night: tonight the seer sleeps (see `seerSleeps`), so the pick is only a hunch. */
  sleepy: boolean;
  /**
   * What last night meant for this player alone: the doctor's patient was attacked, the garlic worked,
   * or (a lone vampire) the seer watched you.
   */
  news: 'saved' | 'garlic' | 'watched' | null;
  voted: boolean;
  vote: PlayerId | null;
  /** Vampires (and the dead): the vampires' channel. Null for everyone else. */
  den: Whisper[] | null;
  /** The dead: their own table. Null for everyone alive, and for a hunter who still has a shot. */
  seance: GhostLine[] | null;
  /** The dead see everything: every role and, at night, every pick as it is made. */
  ghost: { roles: Record<PlayerId, Role>; picks: Record<PlayerId, NightPick> } | null;
}

export const VK_DEFAULTS: VkSettings = { cast: 'auto', vampires: 0, secondsNight: 90, secondsToTalk: 180, secondsToVote: 60, revealRoles: true };

export const WIN_POINTS = 1000;
export const ALIVE_POINTS = 300;
export const JESTER_POINTS = 1000;
export const VISION_POINTS = 200;
export const SAVE_POINTS = 200;
export const SHOT_POINTS = 200;
export const HUNCH_POINTS = 100;

/** A whisper is a nudge, not a letter. */
export const WHISPER_MAX = 120;
export const WHISPERS_PER_NIGHT = 20;
export const WHISPERS_KEPT = 60;

/** The dead talk all day long, so their allowance is per round and a little larger. */
export const GHOST_LINES_PER_ROUND = 30;
export const GHOST_LINES_KEPT = 60;

export const ROLES_MS = 40_000;
export const DAWN_MS = 11_000;
export const VOTE_STEP_MS = 1100;
export const VERDICT_MS = 11_000;
export const HUNTER_MS = 25_000;
export const SHOT_MS = 8000;

export function parseVkSettings(raw: unknown): VkSettings {
  const r = isRecord(raw) ? raw : {};
  return {
    cast: r.cast === 'classic' || r.cast === 'auto' ? r.cast : VK_DEFAULTS.cast,
    vampires: clampInt(r.vampires, 0, 4, VK_DEFAULTS.vampires),
    secondsNight: clampInt(r.secondsNight, 20, 180, VK_DEFAULTS.secondsNight),
    secondsToTalk: clampInt(r.secondsToTalk, 30, 900, VK_DEFAULTS.secondsToTalk),
    secondsToVote: clampInt(r.secondsToVote, 15, 180, VK_DEFAULTS.secondsToVote),
    revealRoles: typeof r.revealRoles === 'boolean' ? r.revealRoles : VK_DEFAULTS.revealRoles,
  };
}

const isId = (v: unknown): v is PlayerId => typeof v === 'string' && v !== '' && v.length <= 64;

export function parseVkAction(raw: unknown): VkAction | null {
  if (!isRecord(raw)) return null;
  switch (raw.type) {
    case 'ready':
      return { type: 'ready' };
    case 'pick':
      return isId(raw.target) && typeof raw.lock === 'boolean' ? { type: 'pick', target: raw.target, lock: raw.lock } : null;
    case 'point':
      return raw.target === null || isId(raw.target) ? { type: 'point', target: raw.target } : null;
    case 'vote':
      return raw.target === null || isId(raw.target) ? { type: 'vote', target: raw.target } : null;
    case 'shoot':
      return isId(raw.target) ? { type: 'shoot', target: raw.target } : null;
    case 'whisper':
    case 'haunt': {
      if (typeof raw.text !== 'string') return null;
      const text = raw.text.replace(/\s+/g, ' ').trim().slice(0, WHISPER_MAX);
      return text === '' ? null : { type: raw.type, text };
    }
    default:
      return null;
  }
}

export function vkStart(players: PlayerId[], settings: VkSettings, ctx: GameCtx): VkState {
  const cast = ctx.rng.shuffle(castFor(players.length, settings.cast, settings.vampires).slice(0, players.length));
  const roles: Record<PlayerId, Role> = {};
  players.forEach((id, i) => {
    roles[id] = cast[i] ?? 'koylu';
  });
  return {
    settings,
    players,
    online: players,
    roles,
    alive: players,
    deaths: [],
    phase: 'roles',
    round: 0,
    startedAt: ctx.now,
    deadline: ctx.now + ROLES_MS,
    ready: [],
    picks: {},
    lastGuarded: null,
    garlicUsed: false,
    visions: [],
    dawn: null,
    points: {},
    votes: {},
    verdict: null,
    step: 0,
    open: false,
    hunter: null,
    hunterDone: false,
    jesterWon: false,
    winner: null,
    nights: [],
    days: [],
    awards: [],
    scores: Object.fromEntries(players.map((id) => [id, 0])),
    whispers: [],
    seance: [],
    choreOrder: ctx.rng.shuffle([...CHORES]),
    chore: null,
  };
}

/**
 * Dead, and done with the living. A hunter who still has a shot to take is neither: until it is
 * fired they must not see the roles or hear from those who do.
 */
export function isGhost(state: Pick<VkState, 'alive' | 'players' | 'roles' | 'hunterDone'>, id: PlayerId): boolean {
  return state.players.includes(id) && !state.alive.includes(id) && (state.roles[id] !== 'avci' || state.hunterDone);
}

const isAlive = (state: VkState, id: PlayerId): boolean => state.alive.includes(id);

/**
 * A table that started with one vampire: the seer's sure answer can end the game on the first day,
 * so there the seer sleeps the first night and the vampire feels it when the seer looks at them.
 * Tables with more vampires lean their way already and keep the plain seer.
 */
export function loneFang(state: Pick<VkState, 'players' | 'roles'>): boolean {
  return state.players.filter((id) => state.roles[id] === 'vampir').length === 1;
}

/** Tonight the seer only has a hunch, like a villager. */
export function seerSleeps(state: Pick<VkState, 'players' | 'roles' | 'round'>): boolean {
  return state.round === 1 && loneFang(state);
}
const aliveWith = (state: VkState, role: Role): PlayerId[] => state.alive.filter((id) => state.roles[id] === role);

/** Who may be picked tonight by `id`: the rule depends on the role, the screen does not. */
export function canPick(state: Pick<VkState, 'alive' | 'roles' | 'lastGuarded'>, id: PlayerId, target: PlayerId): boolean {
  if (!state.alive.includes(id) || !state.alive.includes(target)) return false;
  const role = state.roles[id];
  if (role === 'vampir') return state.roles[target] !== 'vampir';
  if (role === 'doktor') return target !== state.lastGuarded;
  return target !== id;
}

/** The side that has won, if any. The servant stands with the vampires when heads are counted. */
export function winnerOf(state: Pick<VkState, 'alive' | 'roles'>): Side | null {
  const vampires = state.alive.filter((id) => state.roles[id] === 'vampir').length;
  if (vampires === 0) return 'koy';
  const dark = vampires + state.alive.filter((id) => state.roles[id] === 'usak').length;
  return dark >= state.alive.length - dark ? 'vampir' : null;
}

function sumAwards(players: readonly PlayerId[], awards: readonly Award[]): Record<PlayerId, number> {
  const scores: Record<PlayerId, number> = Object.fromEntries(players.map((id) => [id, 0]));
  for (const a of awards) scores[a.id] = (scores[a.id] ?? 0) + a.points;
  return scores;
}

function finish(state: VkState, winner: Side): VkState {
  const awards = [...state.awards];
  for (const id of state.players) {
    const role = state.roles[id] ?? 'koylu';
    if (ROLES[role].team === winner) awards.push({ id, why: 'win', points: WIN_POINTS });
    if (role === 'soytari' && state.jesterWon) awards.push({ id, why: 'jester', points: JESTER_POINTS });
    if (state.alive.includes(id)) awards.push({ id, why: 'alive', points: ALIVE_POINTS });
  }
  return { ...state, phase: 'done', winner, awards, scores: sumAwards(state.players, awards), picks: {} };
}

function startNight(state: VkState, now: number): VkState {
  // A game saved by an older version has no order of its own yet.
  const order = state.choreOrder ?? CHORES;
  return {
    ...state,
    phase: 'night',
    round: state.round + 1,
    chore: { id: order[state.round % order.length] ?? CHORES[0], at: now },
    startedAt: now,
    deadline: now + state.settings.secondsNight * 1000,
    ready: [],
    picks: {},
    points: {},
    votes: {},
    verdict: null,
    open: false,
    step: 0,
    dawn: null,
  };
}

function startDay(state: VkState, now: number): VkState {
  return { ...state, phase: 'day', startedAt: now, deadline: now + state.settings.secondsToTalk * 1000, ready: [], points: {}, votes: {}, verdict: null, open: false, step: 0 };
}

function startVote(state: VkState, now: number): VkState {
  return { ...state, phase: 'vote', startedAt: now, deadline: now + state.settings.secondsToVote * 1000, votes: {} };
}

/** Either the game is over, or it moves on to `next`. */
function proceed(state: VkState, next: 'day' | 'night', ctx: GameCtx): VkState {
  const winner = winnerOf(state);
  if (winner) return finish(state, winner);
  return next === 'day' ? startDay(state, ctx.now) : startNight(state, ctx.now);
}

function startHunter(state: VkState, id: PlayerId, next: 'day' | 'night', ctx: GameCtx): VkState {
  return {
    ...state,
    phase: 'hunter',
    step: 0,
    startedAt: ctx.now,
    deadline: ctx.now + HUNTER_MS,
    hunter: { id, target: null, next, round: state.round, variant: ctx.rng.int(1_000_000) },
  };
}

function kill(state: VkState, id: PlayerId, cause: Cause): Pick<VkState, 'alive' | 'deaths'> {
  return { alive: state.alive.filter((p) => p !== id), deaths: [...state.deaths, { id, round: state.round, cause }] };
}

function resolveNight(state: VkState, ctx: GameCtx): VkState {
  const pickOf = (id: PlayerId | undefined): PlayerId | null => (id === undefined ? null : (state.picks[id]?.target ?? null));
  const awards = [...state.awards];

  // The vampires' victim: most votes among them, a draw is settled by lot.
  const tally: Record<PlayerId, number> = {};
  for (const vampire of aliveWith(state, 'vampir')) {
    const target = pickOf(vampire);
    if (target !== null) tally[target] = (tally[target] ?? 0) + 1;
  }
  const most = Math.max(0, ...Object.values(tally));
  const tied = state.alive.filter((id) => most > 0 && tally[id] === most);
  const bitten = tied.length === 0 ? null : tied.length === 1 ? (tied[0] ?? null) : ctx.rng.pick(tied);

  const doctor = aliveWith(state, 'doktor')[0];
  const guarded = pickOf(doctor);

  const sleeping = seerSleeps(state);
  const seer = aliveWith(state, 'gozcu')[0];
  const watchedId = sleeping ? null : pickOf(seer);
  const watched = watchedId === null ? null : { target: watchedId, vampire: state.roles[watchedId] === 'vampir' };
  let visions = state.visions;
  if (watched && seer !== undefined) {
    const known = visions.some((v) => v.target === watched.target);
    if (watched.vampire && !known) awards.push({ id: seer, why: 'vision', points: VISION_POINTS });
    visions = [...visions, { round: state.round, ...watched }];
  }

  let died: PlayerId | null = null;
  let savedBy: NightLog['savedBy'] = null;
  let garlicUsed = state.garlicUsed;
  if (bitten !== null) {
    if (guarded === bitten) {
      savedBy = 'doktor';
      if (doctor !== undefined) awards.push({ id: doctor, why: 'save', points: SAVE_POINTS });
    } else if (state.roles[bitten] === 'sarimsakci' && !garlicUsed) {
      savedBy = 'sarimsak';
      garlicUsed = true;
    } else {
      died = bitten;
    }
  }

  const hunches: Record<PlayerId, PlayerId> = {};
  for (const id of state.alive) {
    const role = state.roles[id] ?? 'koylu';
    const target = pickOf(id);
    if (target === null || role === 'vampir' || role === 'doktor' || (role === 'gozcu' && !sleeping)) continue;
    hunches[id] = target;
    if ((HUNCH_ROLES.includes(role) || role === 'gozcu') && state.roles[target] === 'vampir') awards.push({ id, why: 'hunch', points: HUNCH_POINTS });
  }

  return {
    ...state,
    ...(died !== null ? kill(state, died, 'bite') : {}),
    phase: 'dawn',
    startedAt: ctx.now,
    deadline: ctx.now + DAWN_MS,
    picks: {},
    lastGuarded: guarded,
    garlicUsed,
    visions,
    awards,
    dawn: { victim: died, variant: ctx.rng.int(1_000_000) },
    nights: [...state.nights, { round: state.round, bitten, died, savedBy, guarded, watched, hunches }],
  };
}

function afterDawn(state: VkState, ctx: GameCtx): VkState {
  const victim = state.dawn?.victim ?? null;
  if (victim !== null && state.roles[victim] === 'avci' && !state.hunterDone) return startHunter(state, victim, 'day', ctx);
  return proceed(state, 'day', ctx);
}

/** The one with the most votes hangs. A draw, or "nobody" on top, hangs no one. */
function decide(counts: Record<string, number>): { hanged: PlayerId | null; tie: boolean } {
  const most = Math.max(0, ...Object.values(counts));
  const top = Object.keys(counts).filter((key) => counts[key] === most && most > 0);
  if (top.length !== 1) return { hanged: null, tie: top.length > 1 };
  return { hanged: top[0] === '' ? null : (top[0] ?? null), tie: false };
}

function resolveVote(state: VkState, ctx: GameCtx): VkState {
  const voters = state.alive.filter((id) => id in state.votes);
  const counts: Record<string, number> = {};
  const plain: Record<string, number> = {};
  for (const id of voters) {
    const key = state.votes[id] ?? '';
    counts[key] = (counts[key] ?? 0) + (state.roles[id] === 'muhtar' ? 2 : 1);
    plain[key] = (plain[key] ?? 0) + 1;
  }
  const outcome = decide(counts);
  const verdict: Verdict = {
    order: ctx.rng.shuffle(voters),
    ...outcome,
    counts,
    muhtar: decide(plain).hanged !== outcome.hanged,
    variant: ctx.rng.int(1_000_000),
  };
  return { ...state, phase: 'verdict', verdict, step: 0, open: false, startedAt: ctx.now, deadline: ctx.now + VOTE_STEP_MS };
}

/** Every vote is on the table: say the result, and the hanged player dies now. */
function openVerdict(state: VkState, now: number): VkState {
  const verdict = state.verdict;
  if (!verdict) return state;
  const hanged = verdict.hanged;
  return {
    ...state,
    ...(hanged !== null ? kill(state, hanged, 'vote') : {}),
    jesterWon: state.jesterWon || (hanged !== null && state.roles[hanged] === 'soytari'),
    days: [...state.days, { round: state.round, votes: state.votes, hanged }],
    step: verdict.order.length,
    open: true,
    startedAt: now,
    deadline: now + VERDICT_MS,
  };
}

function afterVerdict(state: VkState, ctx: GameCtx): VkState {
  const hanged = state.verdict?.hanged ?? null;
  if (hanged !== null && state.roles[hanged] === 'avci' && !state.hunterDone) return startHunter(state, hanged, 'night', ctx);
  return proceed(state, 'night', ctx);
}

/** The hunter fires (or, with `target` null, lets the moment pass). */
function settleShot(state: VkState, target: PlayerId | null, now: number): VkState {
  const hunter = state.hunter;
  if (!hunter) return state;
  const awards = target !== null && state.roles[target] === 'vampir' ? [...state.awards, { id: hunter.id, why: 'shot' as const, points: SHOT_POINTS }] : state.awards;
  return {
    ...state,
    ...(target !== null ? kill(state, target, 'shot') : {}),
    awards,
    hunter: { ...hunter, target },
    hunterDone: true,
    step: 1,
    startedAt: now,
    deadline: now + SHOT_MS,
  };
}

function afterHunter(state: VkState, ctx: GameCtx): VkState {
  return proceed(state, state.hunter?.next ?? 'night', ctx);
}

const everyoneSaw = (state: VkState): boolean => everyoneHere(state.players, state.online, (id) => state.ready.includes(id));
const nightIsOver = (state: VkState): boolean => everyoneHere(state.alive, state.online, (id) => state.picks[id]?.locked === true);
const everyoneReady = (state: VkState): boolean => everyoneHere(state.alive, state.online, (id) => state.ready.includes(id));
const everyoneVoted = (state: VkState): boolean => everyoneHere(state.alive, state.online, (id) => id in state.votes);

export function vkReduce(state: VkState, action: VkAction & { playerId: PlayerId }, ctx: GameCtx): VkState {
  const id = action.playerId;
  if (state.phase === 'done' || !state.players.includes(id)) return state;
  // The dead talk whatever the clock says: a vote is turned over every second, and a line that
  // arrives just as one step ends must not be lost.
  if (action.type === 'haunt') {
    if (!isGhost(state, id)) return state;
    const seance = state.seance ?? [];
    if (seance.filter((l) => l.from === id && l.round === state.round).length >= GHOST_LINES_PER_ROUND) return state;
    return { ...state, seance: [...seance, { from: id, text: action.text, after: state.deaths.length, round: state.round }].slice(-GHOST_LINES_KEPT) };
  }
  if (ctx.now >= state.deadline) return state;

  switch (action.type) {
    case 'ready': {
      if (state.ready.includes(id)) return state;
      if (state.phase === 'roles') {
        const next = { ...state, ready: [...state.ready, id] };
        return everyoneSaw(next) ? startNight(next, ctx.now) : next;
      }
      if (state.phase === 'day' && isAlive(state, id)) {
        const next = { ...state, ready: [...state.ready, id] };
        return everyoneReady(next) ? startVote(next, ctx.now) : next;
      }
      return state;
    }
    case 'pick': {
      if (state.phase !== 'night' || !canPick(state, id, action.target)) return state;
      const mine = state.picks[id];
      // A locked pick is final; an unlocked one may move around until the night ends.
      if (mine?.locked || (mine && mine.target === action.target && !action.lock)) return state;
      const next = { ...state, picks: { ...state.picks, [id]: { target: action.target, locked: action.lock } } };
      return action.lock && nightIsOver(next) ? resolveNight(next, ctx) : next;
    }
    case 'point': {
      if (state.phase !== 'day' || !isAlive(state, id)) return state;
      if (action.target === null) {
        if (!(id in state.points)) return state;
        return { ...state, points: Object.fromEntries(Object.entries(state.points).filter(([from]) => from !== id)) };
      }
      if (action.target === id || !isAlive(state, action.target) || state.points[id] === action.target) return state;
      return { ...state, points: { ...state.points, [id]: action.target } };
    }
    case 'vote': {
      if (state.phase !== 'vote' || !isAlive(state, id) || id in state.votes) return state;
      if (action.target !== null && (action.target === id || !isAlive(state, action.target))) return state;
      const next = { ...state, votes: { ...state.votes, [id]: action.target } };
      return everyoneVoted(next) ? resolveVote(next, ctx) : next;
    }
    case 'shoot': {
      if (state.phase !== 'hunter' || state.step !== 0 || state.hunter?.id !== id || !isAlive(state, action.target)) return state;
      return settleShot(state, action.target, ctx.now);
    }
    case 'whisper': {
      // Only at night, only between living vampires: by day they have to talk like everyone else.
      if (state.phase !== 'night' || !isAlive(state, id) || state.roles[id] !== 'vampir') return state;
      if (state.whispers.filter((w) => w.from === id && w.round === state.round).length >= WHISPERS_PER_NIGHT) return state;
      return { ...state, whispers: [...state.whispers, { from: id, text: action.text, round: state.round }].slice(-WHISPERS_KEPT) };
    }
  }
}

/** What the clock, or the host's "turu atla", does to the current phase. */
function advance(state: VkState, ctx: GameCtx, skipping: boolean): VkState {
  switch (state.phase) {
    case 'roles':
      return startNight(state, ctx.now);
    case 'night':
      return resolveNight(state, ctx);
    case 'dawn':
      return afterDawn(state, ctx);
    case 'day':
      return startVote(state, ctx.now);
    case 'vote':
      return resolveVote(state, ctx);
    case 'verdict': {
      if (state.open) return afterVerdict(state, ctx);
      const total = state.verdict?.order.length ?? 0;
      if (skipping || state.step >= total) return openVerdict(state, ctx.now);
      return { ...state, step: state.step + 1, deadline: ctx.now + VOTE_STEP_MS };
    }
    case 'hunter':
      return state.step === 0 ? settleShot(state, null, ctx.now) : afterHunter(state, ctx);
    case 'done':
      return state;
  }
}

export function vkTick(state: VkState, ctx: GameCtx): VkState {
  if (state.phase === 'done' || ctx.now < state.deadline) return state;
  return advance(state, ctx, false);
}

export function vkSkip(state: VkState, ctx: GameCtx): VkState {
  return advance(state, ctx, true);
}

export function vkSetOnline(state: VkState, online: PlayerId[], ctx: GameCtx): VkState {
  const next = { ...state, online };
  if (state.phase === 'roles' && everyoneSaw(next)) return startNight(next, ctx.now);
  if (state.phase === 'night' && nightIsOver(next)) return resolveNight(next, ctx);
  if (state.phase === 'day' && everyoneReady(next)) return startVote(next, ctx.now);
  if (state.phase === 'vote' && everyoneVoted(next)) return resolveVote(next, ctx);
  return next;
}

/** The host ended the game early: nobody wins, but the cards are turned over. */
export function vkStop(state: VkState): VkState {
  if (state.phase === 'done') return state;
  return { ...state, phase: 'done', winner: null, scores: sumAwards(state.players, state.awards), picks: {} };
}

/** Bonus points stay hidden while the game runs: a seer's +200 would give the seer away. */
export function vkFinalScores(state: VkState): Record<PlayerId, number> {
  return state.phase === 'done' ? state.scores : sumAwards(state.players, state.awards);
}

export function vkPublic(state: VkState): VkPublic {
  const over = state.phase === 'done';
  const showRole = (id: PlayerId): Role | null => (over || state.settings.revealRoles || state.hunter?.id === id ? (state.roles[id] ?? null) : null);
  const verdict = state.verdict;
  const hunter = state.hunter;
  return {
    phase: state.phase,
    round: state.round,
    startedAt: state.startedAt,
    deadline: state.deadline,
    players: state.players,
    alive: state.alive,
    deaths: state.deaths.map((d) => ({ ...d, role: showRole(d.id) })),
    cast: sortRoles(state.players.map((id) => state.roles[id] ?? 'koylu')),
    revealRoles: state.settings.revealRoles,
    ready: state.ready,
    night:
      state.phase === 'night'
        ? {
            done: state.alive.filter((id) => state.picks[id]?.locked === true).length,
            expected: state.alive.filter((id) => state.online.includes(id)).length,
          }
        : null,
    chore: state.chore ?? null,
    dawn: state.dawn,
    points: state.phase === 'day' || state.phase === 'vote' ? state.points : {},
    voted: state.phase === 'vote' ? state.alive.filter((id) => id in state.votes) : [],
    verdict:
      verdict && (state.phase === 'verdict' || over)
        ? {
            shown: verdict.order.slice(0, state.open ? verdict.order.length : state.step).map((voter) => ({ voter, target: state.votes[voter] ?? null })),
            total: verdict.order.length,
            result: state.open
              ? {
                  hanged: verdict.hanged,
                  tie: verdict.tie,
                  role: verdict.hanged === null ? null : showRole(verdict.hanged),
                  jester: verdict.hanged !== null && state.roles[verdict.hanged] === 'soytari',
                  counts: verdict.counts,
                  muhtar: verdict.muhtar,
                  variant: verdict.variant,
                }
              : null,
          }
        : null,
    hunter:
      hunter && (state.phase === 'hunter' || over)
        ? {
            id: hunter.id,
            fired: state.hunterDone,
            target: hunter.target,
            targetRole: hunter.target === null ? null : showRole(hunter.target),
            variant: hunter.variant,
          }
        : null,
    over: over
      ? {
          winner: state.winner,
          jesterWon: state.jesterWon,
          roles: state.roles,
          nights: state.nights,
          days: state.days,
          shot: hunter && state.hunterDone ? { round: hunter.round, by: hunter.id, target: hunter.target } : null,
          awards: state.awards,
        }
      : null,
    scores: over ? state.scores : Object.fromEntries(state.players.map((id) => [id, 0])),
  };
}

export function vkPrivate(state: VkState, playerId: PlayerId): VkPrivate | null {
  const role = state.roles[playerId];
  if (role === undefined || !state.players.includes(playerId)) return null;
  const alive = state.alive.includes(playerId);
  const vampires = state.players.filter((id) => state.roles[id] === 'vampir' && id !== playerId);
  const night = state.phase === 'night';
  const ghost = state.phase === 'done' || isGhost(state, playerId);
  const lastNight = state.nights[state.nights.length - 1];
  const fresh = lastNight !== undefined && lastNight.round === state.round && !night;
  return {
    role,
    alive,
    mates: role === 'vampir' || role === 'usak' ? vampires : [],
    pick: night ? (state.picks[playerId] ?? null) : null,
    matePicks:
      night && role === 'vampir' && alive
        ? Object.fromEntries(vampires.flatMap((id) => (state.alive.includes(id) && state.picks[id] ? [[id, state.picks[id]]] : [])))
        : {},
    barred: role === 'doktor' ? state.lastGuarded : null,
    visions: role === 'gozcu' ? state.visions : [],
    saves: role === 'doktor' ? state.nights.filter((n) => n.savedBy === 'doktor').length : 0,
    garlic: role === 'sarimsakci' ? (state.garlicUsed ? 'used' : 'fresh') : null,
    sleepy: role === 'gozcu' && night && seerSleeps(state),
    news: !fresh
      ? null
      : role === 'doktor' && lastNight.savedBy === 'doktor'
        ? 'saved'
        : role === 'sarimsakci' && lastNight.savedBy === 'sarimsak'
          ? 'garlic'
          : role === 'vampir' && alive && loneFang(state) && lastNight.watched?.target === playerId
            ? 'watched'
            : null,
    voted: playerId in state.votes,
    vote: state.votes[playerId] ?? null,
    den: role === 'vampir' || ghost ? state.whispers : null,
    seance: state.phase !== 'done' && ghost ? (state.seance ?? []) : null,
    ghost: ghost ? { roles: state.roles, picks: night ? state.picks : {} } : null,
  };
}
