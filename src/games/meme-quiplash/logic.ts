import { isRecord } from '../../lib/storage';
import { readSupabaseEnv } from '../../net/config';
import { cleanLine } from '../../lib/text';
import { addScores, clampInt, everyoneHere } from '../shared/logic';
import type { GameCtx, InitCtx, PlayerId } from '../types';
import { MEME_CONTENT_PATH, parseMemeContent, type MemeTemplate } from './content';

/**
 * Meme Quiplash: everyone captions a picture (top and bottom line), then votes for the best
 * meme of the round. Optionally the game opens with a short phase where players hand in
 * pictures of their own.
 */

export type ImageMode = 'same' | 'different';

/**
 * `meme`: Meme Quiplash, two lines on any picture. `sprint`: Sprint Caps'i, a retro warm-up:
 * everyone puts one caption under the same picture, telling something that happened in the
 * sprint; the winner becomes the retro board's description. Set by the game, not the table.
 */
export type MemeStyle = 'meme' | 'sprint';

export interface MemeSettings {
  style: MemeStyle;
  rounds: number;
  secondsToWrite: number;
  secondsToVote: number;
  imageMode: ImageMode;
  /** Start with a phase where players may upload a picture each. */
  uploads: boolean;
}

export type MemeAction =
  | { type: 'upload'; url: string }
  | { type: 'noUpload' }
  | { type: 'caption'; top: string; bottom: string }
  | { type: 'vote'; entry: string };

export interface MemeImage {
  /**
   * A template path relative to `public/content/` ("memes/kedi.svg"), a data URL (same-browser
   * tables) or a public Supabase Storage URL.
   */
  url: string;
  alt: string;
}

export interface MemeCaption {
  top: string;
  bottom: string;
}

export interface MemeEntry extends MemeCaption {
  id: string;
  author: PlayerId;
  image: string;
}

export interface MemeWinner extends MemeCaption {
  round: number;
  image: MemeImage;
  author: PlayerId;
  votes: number;
}

export interface MemeState {
  settings: MemeSettings;
  players: PlayerId[];
  online: PlayerId[];
  /** Every picture of this game by id: templates ("t3") and uploads ("u2"). */
  images: Record<string, MemeImage>;
  /** Picture ids not used yet, uploads first. Refilled when it runs out. */
  queue: string[];
  /** Collecting: who has uploaded or said they will not. */
  handedIn: PlayerId[];
  uploads: number;
  round: number;
  phase: 'collect' | 'write' | 'vote' | 'reveal' | 'done';
  startedAt: number;
  deadline: number;
  assigned: Record<PlayerId, string>;
  captions: Record<PlayerId, MemeCaption>;
  entries: MemeEntry[];
  votes: Record<PlayerId, string>;
  roundPoints: Record<PlayerId, number>;
  /** Entry ids with the most votes this round (several on a tie, none without votes). */
  winners: string[];
  /** The winning memes of every round so far, for the gallery at the end. */
  gallery: MemeWinner[];
  scores: Record<PlayerId, number>;
}

export interface MemePublicEntry extends MemeCaption {
  id: string;
  image: string;
  /** Null while voting: the memes are anonymous until the reveal. */
  author: PlayerId | null;
  voters: PlayerId[] | null;
}

export interface MemePublic {
  style: MemeStyle;
  phase: MemeState['phase'];
  round: number;
  rounds: number;
  imageMode: ImageMode;
  startedAt: number;
  deadline: number;
  /** Collecting: who is done, and how many pictures came in. */
  handedIn: PlayerId[];
  uploads: number;
  /** Writing, same-picture mode: the picture of the round (for the TV). */
  image: MemeImage | null;
  wrote: PlayerId[];
  voted: PlayerId[];
  /** The pictures the entries refer to, once each. */
  images: Record<string, MemeImage>;
  entries: MemePublicEntry[];
  reveal: { winners: string[]; points: Record<PlayerId, number> } | null;
  gallery: MemeWinner[];
  scores: Record<PlayerId, number>;
}

export interface MemePrivate {
  handedIn: boolean;
  /** The picture this player captions this round. */
  image: MemeImage | null;
  caption: MemeCaption | null;
  vote: string | null;
  /** This player's own entry: it cannot be voted for. */
  own: string | null;
}

export const SPRINT_DEFAULTS: MemeSettings = { style: 'sprint', rounds: 1, secondsToWrite: 90, secondsToVote: 40, imageMode: 'same', uploads: false };
export const MEME_DEFAULTS: MemeSettings = { style: 'meme', rounds: 3, secondsToWrite: 75, secondsToVote: 40, imageMode: 'same', uploads: false };

export const VOTE_POINTS = 100;
export const WINNER_BONUS = 300;
export const MAX_CAPTION_LENGTH = 60;
export const COLLECT_MS = 75_000;
export const REVEAL_MS = 14_000;
/** A data URL travels inside game messages and the host's localStorage, so it has to stay small. */
export const MAX_DATA_URL_LENGTH = 140_000;

const DATA_URL = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/;
/** Files in this site's own Supabase project only: another project could serve anything, and the
 *  other players' browsers would fetch it. Null in local mode, where only data URLs travel. */
const OWN_SUPABASE_URL = readSupabaseEnv(import.meta.env).config?.url ?? null;
const STORED_FILE = /^[A-Za-z0-9._/-]+$/;

/** Only pictures we host ourselves: a data URL, or a file in our own project's `memes` bucket. */
export function isUploadUrl(url: string, ownSupabaseUrl: string | null = OWN_SUPABASE_URL): boolean {
  if (url.startsWith('data:')) return url.length <= MAX_DATA_URL_LENGTH && DATA_URL.test(url);
  if (!ownSupabaseUrl || url.length > 300 || url.includes('..')) return false;
  const prefix = `${ownSupabaseUrl}/storage/v1/object/public/memes/`;
  return url.startsWith(prefix) && STORED_FILE.test(url.slice(prefix.length));
}

export function parseMemeSettings(raw: unknown, style: MemeStyle = 'meme'): MemeSettings {
  const r = isRecord(raw) ? raw : {};
  if (style === 'sprint') {
    // One shared picture from our own templates: the whole team tells its story on the same one.
    return {
      ...SPRINT_DEFAULTS,
      rounds: clampInt(r.rounds, 1, 3, SPRINT_DEFAULTS.rounds),
      secondsToWrite: clampInt(r.secondsToWrite, 30, 180, SPRINT_DEFAULTS.secondsToWrite),
      secondsToVote: clampInt(r.secondsToVote, 15, 120, SPRINT_DEFAULTS.secondsToVote),
    };
  }
  return {
    style: 'meme',
    rounds: clampInt(r.rounds, 1, 6, MEME_DEFAULTS.rounds),
    secondsToWrite: clampInt(r.secondsToWrite, 30, 180, MEME_DEFAULTS.secondsToWrite),
    secondsToVote: clampInt(r.secondsToVote, 15, 120, MEME_DEFAULTS.secondsToVote),
    imageMode: r.imageMode === 'different' || r.imageMode === 'same' ? r.imageMode : MEME_DEFAULTS.imageMode,
    uploads: typeof r.uploads === 'boolean' ? r.uploads : MEME_DEFAULTS.uploads,
  };
}

export function parseMemeAction(raw: unknown): MemeAction | null {
  if (!isRecord(raw)) return null;
  if (raw.type === 'upload' && typeof raw.url === 'string' && isUploadUrl(raw.url)) return { type: 'upload', url: raw.url };
  if (raw.type === 'noUpload') return { type: 'noUpload' };
  if (raw.type === 'caption' && typeof raw.top === 'string' && typeof raw.bottom === 'string' && raw.top.length <= 300 && raw.bottom.length <= 300) {
    const top = cleanLine(raw.top, MAX_CAPTION_LENGTH);
    const bottom = cleanLine(raw.bottom, MAX_CAPTION_LENGTH);
    return top === '' && bottom === '' ? null : { type: 'caption', top, bottom };
  }
  if (raw.type === 'vote' && typeof raw.entry === 'string' && raw.entry.length <= 8) return { type: 'vote', entry: raw.entry };
  return null;
}

/** Take `count` picture ids off the queue, reshuffling every picture back in when it runs dry. */
function draw(state: MemeState, count: number, ctx: GameCtx): { ids: string[]; queue: string[] } {
  let queue = state.queue;
  const ids: string[] = [];
  const all = Object.keys(state.images);
  while (ids.length < count && all.length > 0) {
    if (queue.length === 0) queue = ctx.rng.shuffle(all);
    const [next, ...rest] = queue;
    queue = rest;
    if (next !== undefined && (!ids.includes(next) || all.length <= ids.length)) ids.push(next);
  }
  return { ids, queue };
}

function startRound(state: MemeState, round: number, ctx: GameCtx): MemeState {
  const perPlayer = state.settings.imageMode === 'different';
  const { ids, queue } = draw(state, perPlayer ? state.players.length : 1, ctx);
  const assigned = Object.fromEntries(state.players.flatMap((id, i) => {
    const image = perPlayer ? ids[i] : ids[0];
    return image === undefined ? [] : [[id, image]];
  }));
  return {
    ...state,
    queue,
    round,
    phase: 'write',
    startedAt: ctx.now,
    deadline: ctx.now + state.settings.secondsToWrite * 1000,
    assigned,
    captions: {},
    entries: [],
    votes: {},
    roundPoints: {},
    winners: [],
  };
}

export function memeStart(templates: readonly MemeTemplate[], players: PlayerId[], settings: MemeSettings, ctx: GameCtx): MemeState {
  if (templates.length === 0) throw new Error('meme-quiplash: şablon yok');
  const images = Object.fromEntries(templates.map((t, i) => [`t${i + 1}`, { url: `memes/${t.file}`, alt: t.alt }]));
  const base: MemeState = {
    settings,
    players,
    online: players,
    images,
    queue: ctx.rng.shuffle(Object.keys(images)),
    handedIn: [],
    uploads: 0,
    round: 0,
    phase: 'collect',
    startedAt: ctx.now,
    deadline: ctx.now + COLLECT_MS,
    assigned: {},
    captions: {},
    entries: [],
    votes: {},
    roundPoints: {},
    winners: [],
    gallery: [],
    scores: Object.fromEntries(players.map((id) => [id, 0])),
  };
  return settings.uploads ? base : startRound(base, 0, ctx);
}

export async function memeInit(ctx: InitCtx<MemeSettings>): Promise<MemeState> {
  const templates = parseMemeContent(await ctx.content.load(MEME_CONTENT_PATH));
  return memeStart(
    templates,
    ctx.players.map((p) => p.id),
    ctx.settings,
    ctx,
  );
}

/** A late player in a different-pictures round gets a picture of their own. */
function assignLate(state: MemeState, id: PlayerId, ctx: GameCtx): MemeState {
  if (state.phase !== 'write' || id in state.assigned) return state;
  if (state.settings.imageMode === 'same') {
    const shared = Object.values(state.assigned)[0];
    return shared === undefined ? state : { ...state, assigned: { ...state.assigned, [id]: shared } };
  }
  const { ids, queue } = draw(state, 1, ctx);
  const image = ids[0];
  return image === undefined ? state : { ...state, queue, assigned: { ...state.assigned, [id]: image } };
}

function toVote(state: MemeState, ctx: GameCtx): MemeState {
  const entries = ctx.rng
    .shuffle(state.players.filter((id) => id in state.captions && id in state.assigned))
    .map((author, i): MemeEntry => ({ id: `m${i + 1}`, author, image: state.assigned[author] ?? '', ...(state.captions[author] ?? { top: '', bottom: '' }) }));
  const next = { ...state, entries };
  // Nothing to choose between: one meme wins nothing, none means the round is simply over.
  if (entries.length < 2) return toReveal(next, ctx.now);
  return { ...next, phase: 'vote', startedAt: ctx.now, deadline: ctx.now + state.settings.secondsToVote * 1000 };
}

const votesFor = (state: MemeState, entryId: string): PlayerId[] => state.players.filter((id) => state.votes[id] === entryId);

function toReveal(state: MemeState, now: number): MemeState {
  const counts = state.entries.map((e) => ({ entry: e, votes: votesFor(state, e.id).length }));
  const most = Math.max(0, ...counts.map((c) => c.votes));
  const winners = most > 0 ? counts.filter((c) => c.votes === most) : [];
  const points: Record<PlayerId, number> = {};
  for (const { entry, votes } of counts) {
    const total = votes * VOTE_POINTS + (winners.some((w) => w.entry.id === entry.id) ? WINNER_BONUS : 0);
    if (total > 0) points[entry.author] = total;
  }
  const gallery = [
    ...state.gallery,
    ...winners.flatMap(({ entry, votes }): MemeWinner[] => {
      const image = state.images[entry.image];
      return image ? [{ round: state.round, image, top: entry.top, bottom: entry.bottom, author: entry.author, votes }] : [];
    }),
  ];
  return {
    ...state,
    phase: 'reveal',
    startedAt: now,
    deadline: now + REVEAL_MS,
    roundPoints: points,
    winners: winners.map((w) => w.entry.id),
    gallery,
    scores: addScores(state.scores, points),
  };
}

function afterReveal(state: MemeState, ctx: GameCtx): MemeState {
  if (state.round + 1 >= state.settings.rounds) return { ...state, phase: 'done' };
  return startRound(state, state.round + 1, ctx);
}

const everyoneHandedIn = (state: MemeState): boolean => everyoneHere(state.players, state.online, (id) => state.handedIn.includes(id));
const everyoneWrote = (state: MemeState): boolean => everyoneHere(state.players, state.online, (id) => id in state.captions);
/** Someone whose own meme is the only one on the table has nothing to vote for. */
const canVote = (state: MemeState, id: PlayerId): boolean => state.entries.some((e) => e.author !== id);
const everyoneVoted = (state: MemeState): boolean =>
  everyoneHere(
    state.players,
    state.online,
    (id) => id in state.votes,
    (id) => canVote(state, id),
  );

export function memeReduce(state: MemeState, action: MemeAction & { playerId: PlayerId }, ctx: GameCtx): MemeState {
  const id = action.playerId;
  if (!state.players.includes(id) || ctx.now >= state.deadline) return state;

  if (action.type === 'upload' || action.type === 'noUpload') {
    if (state.phase !== 'collect' || state.handedIn.includes(id)) return state;
    let next: MemeState = { ...state, handedIn: [...state.handedIn, id] };
    if (action.type === 'upload') {
      const imageId = `u${state.uploads + 1}`;
      const name = `Oyuncunun yüklediği ${state.uploads + 1}. görsel`;
      // Uploads go to the front of the queue: people want to see their own pictures played.
      next = { ...next, uploads: state.uploads + 1, images: { ...state.images, [imageId]: { url: action.url, alt: name } }, queue: [imageId, ...state.queue] };
    }
    return everyoneHandedIn(next) ? startRound(next, 0, ctx) : next;
  }

  if (action.type === 'caption') {
    if (state.phase !== 'write' || id in state.captions || !(id in state.assigned)) return state;
    // Sprint Caps'i has one line, under the picture: a top line sent anyway is dropped.
    const caption = state.settings.style === 'sprint' ? { top: '', bottom: action.bottom } : { top: action.top, bottom: action.bottom };
    if (caption.bottom === '' && caption.top === '') return state;
    const next = { ...state, captions: { ...state.captions, [id]: caption } };
    return everyoneWrote(next) ? toVote(next, ctx) : next;
  }

  if (state.phase !== 'vote' || id in state.votes) return state;
  const entry = state.entries.find((e) => e.id === action.entry);
  if (!entry || entry.author === id) return state;
  const next = { ...state, votes: { ...state.votes, [id]: entry.id } };
  return everyoneVoted(next) ? toReveal(next, ctx.now) : next;
}

function advance(state: MemeState, ctx: GameCtx): MemeState {
  switch (state.phase) {
    case 'collect':
      return startRound(state, 0, ctx);
    case 'write':
      return toVote(state, ctx);
    case 'vote':
      return toReveal(state, ctx.now);
    case 'reveal':
      return afterReveal(state, ctx);
    case 'done':
      return state;
  }
}

export function memeTick(state: MemeState, ctx: GameCtx): MemeState {
  return state.phase === 'done' || ctx.now < state.deadline ? state : advance(state, ctx);
}

/** Host pressed "turu atla": close the current phase now. */
export function memeSkip(state: MemeState, ctx: GameCtx): MemeState {
  return advance(state, ctx);
}

export function memeSetOnline(state: MemeState, online: PlayerId[], ctx: GameCtx): MemeState {
  const next = { ...state, online };
  if (state.phase === 'collect' && everyoneHandedIn(next)) return startRound(next, 0, ctx);
  if (state.phase === 'write' && everyoneWrote(next)) return toVote(next, ctx);
  if (state.phase === 'vote' && everyoneVoted(next)) return toReveal(next, ctx.now);
  return next;
}

export function memeAddPlayer(state: MemeState, player: { id: PlayerId }, ctx: GameCtx): MemeState {
  if (state.players.includes(player.id)) return state;
  const seated: MemeState = {
    ...state,
    players: [...state.players, player.id],
    online: [...state.online, player.id],
    scores: { ...state.scores, [player.id]: 0 },
  };
  return assignLate(seated, player.id, ctx);
}

export function memePublic(state: MemeState): MemePublic {
  const open = state.phase === 'reveal' || state.phase === 'done';
  const showEntries = state.phase === 'vote' || open;
  const used = showEntries ? [...new Set(state.entries.map((e) => e.image))] : [];
  const sharedId = state.settings.imageMode === 'same' ? Object.values(state.assigned)[0] : undefined;
  return {
    style: state.settings.style,
    phase: state.phase,
    round: state.round,
    rounds: state.settings.rounds,
    imageMode: state.settings.imageMode,
    startedAt: state.startedAt,
    deadline: state.deadline,
    handedIn: state.handedIn,
    uploads: state.uploads,
    image: state.phase === 'write' && sharedId !== undefined ? (state.images[sharedId] ?? null) : null,
    wrote: state.players.filter((id) => id in state.captions),
    voted: state.players.filter((id) => id in state.votes),
    images: Object.fromEntries(used.flatMap((id) => (state.images[id] ? [[id, state.images[id]]] : []))),
    entries: showEntries
      ? state.entries.map((e) => ({
          id: e.id,
          image: e.image,
          top: e.top,
          bottom: e.bottom,
          author: open ? e.author : null,
          voters: open ? votesFor(state, e.id) : null,
        }))
      : [],
    reveal: open ? { winners: state.winners, points: state.roundPoints } : null,
    gallery: state.phase === 'done' ? state.gallery : [],
    scores: state.scores,
  };
}

export function memePrivate(state: MemeState, playerId: PlayerId): MemePrivate | null {
  if (!state.players.includes(playerId)) return null;
  const imageId = state.assigned[playerId];
  return {
    handedIn: state.handedIn.includes(playerId),
    image: state.phase === 'write' && imageId !== undefined ? (state.images[imageId] ?? null) : null,
    caption: state.captions[playerId] ?? null,
    vote: state.votes[playerId] ?? null,
    own: state.entries.find((e) => e.author === playerId)?.id ?? null,
  };
}
