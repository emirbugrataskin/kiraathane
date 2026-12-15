import { isRecord } from '../../lib/storage';
import { cleanLine, normalizeTr } from '../../lib/text';
import type { Rng } from '../../lib/rng';
import { addScores, clampInt, everyoneHere } from '../shared/logic';
import type { GameCtx, PlayerId } from '../types';

/**
 * Ekipten Kim?: everyone writes a few little-known facts about themselves. The facts then come
 * up one by one and everybody else guesses whose it is. A right guess pays the guesser; every
 * wrong guess pays the owner, so obscure facts are rewarded.
 */

/**
 * What the players write. `facts`: something little-known about themselves (Ekipten Kim?).
 * `quotes`: the sentence they said most during the sprint (Kim Söyledi?). Same game, other words.
 */
export type EkipKind = 'facts' | 'quotes';

export interface EkipSettings {
  kind: EkipKind;
  factsPerPlayer: number;
  secondsToWrite: number;
  secondsToGuess: number;
}

export type EkipAction = { type: 'facts'; texts: string[] } | { type: 'guess'; player: PlayerId };

export interface EkipFact {
  owner: PlayerId;
  text: string;
}

export interface EkipState {
  settings: EkipSettings;
  players: PlayerId[];
  online: PlayerId[];
  phase: 'collect' | 'guess' | 'reveal' | 'done';
  startedAt: number;
  deadline: number;
  facts: Record<PlayerId, string[]>;
  /** The facts in the order they are asked. Built when collecting ends. */
  deck: EkipFact[];
  index: number;
  guesses: Record<PlayerId, PlayerId>;
  /** 0 = how many picked whom, 1 = the owner and the names. */
  step: number;
  roundPoints: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
}

export interface EkipPublic {
  kind: EkipKind;
  phase: EkipState['phase'];
  factsPerPlayer: number;
  startedAt: number;
  deadline: number;
  /** Collecting: who has handed in their facts. */
  wrote: PlayerId[];
  index: number;
  total: number;
  fact: string;
  /**
   * Guessing: how many have answered out of how many are asked. Numbers only: a list of names
   * would show who never answers, and that is the owner.
   */
  answered: number;
  expected: number;
  reveal: {
    /** How many picked each player. Names of the pickers wait for the owner: whoever is missing is the owner. */
    tally: Record<PlayerId, number>;
    /** The rest is null until the last step. */
    owner: PlayerId | null;
    guesses: Record<PlayerId, PlayerId> | null;
    points: Record<PlayerId, number> | null;
  } | null;
  scores: Record<PlayerId, number>;
}

export interface EkipPrivate {
  facts: string[] | null;
  /** The fact on screen is this player's own: they watch this one. */
  isOwner: boolean;
  guess: PlayerId | null;
}

export const EKIP_DEFAULTS: EkipSettings = { kind: 'facts', factsPerPlayer: 2, secondsToWrite: 120, secondsToGuess: 25 };
/** Kim Söyledi?: one sentence each is enough, and a sentence is quicker to write than a fact. */
export const QUOTE_DEFAULTS: EkipSettings = { kind: 'quotes', factsPerPlayer: 1, secondsToWrite: 90, secondsToGuess: 25 };

export const GUESS_POINTS = 500;
export const OWNER_POINTS = 200;
/** A full table would otherwise play for half an hour: the deck is trimmed to this many facts. */
export const MAX_FACTS = 24;
export const MIN_FACT_LENGTH = 5;
export const MAX_FACT_LENGTH = 140;
export const PICKS_MS = 4000;
export const OWNER_MS = 8000;

/** `kind` comes from the game, not from the table: each registered game parses with its own. */
export function parseEkipSettings(raw: unknown, kind: EkipKind = 'facts'): EkipSettings {
  const r = isRecord(raw) ? raw : {};
  const defaults = kind === 'quotes' ? QUOTE_DEFAULTS : EKIP_DEFAULTS;
  return {
    kind,
    factsPerPlayer: clampInt(r.factsPerPlayer, 1, 3, defaults.factsPerPlayer),
    secondsToWrite: clampInt(r.secondsToWrite, 30, 300, defaults.secondsToWrite),
    secondsToGuess: clampInt(r.secondsToGuess, 10, 90, defaults.secondsToGuess),
  };
}

export function parseEkipAction(raw: unknown): EkipAction | null {
  if (!isRecord(raw)) return null;
  if (raw.type === 'facts' && Array.isArray(raw.texts) && raw.texts.length >= 1 && raw.texts.length <= 3) {
    const texts: string[] = [];
    for (const item of raw.texts as unknown[]) {
      if (typeof item !== 'string' || item.length > 400) return null;
      const text = cleanLine(item, MAX_FACT_LENGTH);
      if (text.length < MIN_FACT_LENGTH || normalizeTr(text) === '') return null;
      texts.push(text);
    }
    if (new Set(texts.map(normalizeTr)).size !== texts.length) return null;
    return { type: 'facts', texts };
  }
  if (raw.type === 'guess' && typeof raw.player === 'string' && raw.player !== '' && raw.player.length <= 64) {
    return { type: 'guess', player: raw.player };
  }
  return null;
}

export function ekipStart(players: PlayerId[], settings: EkipSettings, ctx: GameCtx): EkipState {
  return {
    settings,
    players,
    online: players,
    phase: 'collect',
    startedAt: ctx.now,
    deadline: ctx.now + settings.secondsToWrite * 1000,
    facts: {},
    deck: [],
    index: 0,
    guesses: {},
    step: 0,
    roundPoints: {},
    scores: Object.fromEntries(players.map((id) => [id, 0])),
  };
}

/**
 * Shuffle everyone's facts into one deck. When there are too many, players lose facts evenly
 * (nobody is left out while someone else keeps two). The same owner never comes up twice in a
 * row when that can be avoided: it would make the second one a giveaway.
 */
export function buildDeck(facts: Record<PlayerId, string[]>, order: readonly PlayerId[], rng: Rng): EkipFact[] {
  const hands = rng.shuffle(order.filter((id) => (facts[id]?.length ?? 0) > 0)).map((owner) => ({ owner, texts: rng.shuffle(facts[owner] ?? []) }));
  const kept: EkipFact[] = [];
  for (let turn = 0; kept.length < MAX_FACTS; turn++) {
    const round = hands.flatMap((hand) => {
      const text = hand.texts[turn];
      return text === undefined ? [] : [{ owner: hand.owner, text }];
    });
    if (round.length === 0) break;
    kept.push(...round.slice(0, MAX_FACTS - kept.length));
  }

  const pile = rng.shuffle(kept);
  const deck: EkipFact[] = [];
  while (pile.length > 0) {
    const last = deck[deck.length - 1]?.owner;
    const at = Math.max(
      0,
      pile.findIndex((f) => f.owner !== last),
    );
    deck.push(...pile.splice(at, 1));
  }
  return deck;
}

function startFact(state: EkipState, index: number, now: number): EkipState {
  return {
    ...state,
    phase: 'guess',
    index,
    startedAt: now,
    deadline: now + state.settings.secondsToGuess * 1000,
    guesses: {},
    step: 0,
    roundPoints: {},
  };
}

function toGuessing(state: EkipState, ctx: GameCtx): EkipState {
  const deck = buildDeck(state.facts, state.players, ctx.rng);
  if (deck.length === 0) return { ...state, phase: 'done', deck };
  return startFact({ ...state, deck }, 0, ctx.now);
}

const ownerOf = (state: EkipState): PlayerId | undefined => state.deck[state.index]?.owner;

function toReveal(state: EkipState, now: number): EkipState {
  const owner = ownerOf(state);
  const points: Record<PlayerId, number> = {};
  let wrong = 0;
  for (const id of state.players) {
    const guess = state.guesses[id];
    if (guess === undefined) continue;
    if (guess === owner) points[id] = GUESS_POINTS;
    else wrong += 1;
  }
  if (owner !== undefined && wrong > 0) points[owner] = wrong * OWNER_POINTS;
  return { ...state, phase: 'reveal', step: 0, roundPoints: points, scores: addScores(state.scores, points), startedAt: now, deadline: now + PICKS_MS };
}

function afterReveal(state: EkipState, now: number): EkipState {
  if (state.index + 1 >= state.deck.length) return { ...state, phase: 'done', step: 1 };
  return startFact(state, state.index + 1, now);
}

const everyoneWrote = (state: EkipState): boolean => everyoneHere(state.players, state.online, (id) => id in state.facts);

function everyoneGuessed(state: EkipState): boolean {
  const owner = ownerOf(state);
  return everyoneHere(
    state.players,
    state.online,
    (id) => id in state.guesses,
    (id) => id !== owner,
  );
}

export function ekipReduce(state: EkipState, action: EkipAction & { playerId: PlayerId }, ctx: GameCtx): EkipState {
  const id = action.playerId;
  if (!state.players.includes(id) || ctx.now >= state.deadline) return state;

  if (action.type === 'facts') {
    if (state.phase !== 'collect' || id in state.facts || action.texts.length !== state.settings.factsPerPlayer) return state;
    const next = { ...state, facts: { ...state.facts, [id]: action.texts } };
    return everyoneWrote(next) ? toGuessing(next, ctx) : next;
  }

  if (state.phase !== 'guess' || id in state.guesses || id === ownerOf(state)) return state;
  if (action.player === id || !state.players.includes(action.player)) return state;
  const next = { ...state, guesses: { ...state.guesses, [id]: action.player } };
  return everyoneGuessed(next) ? toReveal(next, ctx.now) : next;
}

function advance(state: EkipState, ctx: GameCtx): EkipState {
  if (state.phase === 'collect') return toGuessing(state, ctx);
  if (state.phase === 'guess') return toReveal(state, ctx.now);
  return state;
}

export function ekipTick(state: EkipState, ctx: GameCtx): EkipState {
  if (state.phase === 'done' || ctx.now < state.deadline) return state;
  if (state.phase !== 'reveal') return advance(state, ctx);
  if (state.step === 0) return { ...state, step: 1, startedAt: ctx.now, deadline: ctx.now + OWNER_MS };
  return afterReveal(state, ctx.now);
}

/** Host pressed "turu atla": close the phase; during the reveal, go to the next fact. */
export function ekipSkip(state: EkipState, ctx: GameCtx): EkipState {
  if (state.phase === 'done') return state;
  return state.phase === 'reveal' ? afterReveal(state, ctx.now) : advance(state, ctx);
}

export function ekipSetOnline(state: EkipState, online: PlayerId[], ctx: GameCtx): EkipState {
  const next = { ...state, online };
  if (state.phase === 'collect' && everyoneWrote(next)) return toGuessing(next, ctx);
  if (state.phase === 'guess' && everyoneGuessed(next)) return toReveal(next, ctx.now);
  return next;
}

/** A late player has no facts in the deck but guesses along (and is a possible answer). */
export function ekipAddPlayer(state: EkipState, player: { id: PlayerId }): EkipState {
  if (state.players.includes(player.id)) return state;
  return {
    ...state,
    players: [...state.players, player.id],
    online: [...state.online, player.id],
    scores: { ...state.scores, [player.id]: 0 },
  };
}

function tallyOf(guesses: Record<PlayerId, PlayerId>): Record<PlayerId, number> {
  const tally: Record<PlayerId, number> = {};
  for (const picked of Object.values(guesses)) tally[picked] = (tally[picked] ?? 0) + 1;
  return tally;
}

export function ekipPublic(state: EkipState): EkipPublic {
  const owner = ownerOf(state);
  const asking = state.phase === 'guess' || state.phase === 'reveal' || (state.phase === 'done' && state.deck.length > 0);
  const revealing = asking && state.phase !== 'guess';
  const ownerOpen = revealing && state.step >= 1;
  return {
    kind: state.settings.kind ?? 'facts',
    phase: state.phase,
    factsPerPlayer: state.settings.factsPerPlayer,
    startedAt: state.startedAt,
    deadline: state.deadline,
    wrote: state.players.filter((id) => id in state.facts),
    index: state.index,
    total: state.deck.length,
    fact: asking ? (state.deck[state.index]?.text ?? '') : '',
    answered: Object.keys(state.guesses).length,
    expected: state.players.filter((id) => id !== owner && state.online.includes(id)).length,
    reveal: revealing
      ? {
          tally: tallyOf(state.guesses),
          owner: ownerOpen ? (owner ?? null) : null,
          guesses: ownerOpen ? state.guesses : null,
          points: ownerOpen ? state.roundPoints : null,
        }
      : null,
    // The header must not name the owner early: this fact's points show once the owner is open.
    scores: revealing && !ownerOpen ? addScores(state.scores, Object.fromEntries(Object.entries(state.roundPoints).map(([id, p]) => [id, -p]))) : state.scores,
  };
}

export function ekipPrivate(state: EkipState, playerId: PlayerId): EkipPrivate | null {
  if (!state.players.includes(playerId)) return null;
  return {
    facts: state.facts[playerId] ?? null,
    isOwner: state.phase !== 'collect' && ownerOf(state) === playerId,
    guess: state.guesses[playerId] ?? null,
  };
}
