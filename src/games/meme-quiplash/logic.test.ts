import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import type { ContentLoader } from '../types';
import { memeTemplateProblems, parseMemeContent, type MemeTemplate } from './content';
import {
  COLLECT_MS,
  MAX_DATA_URL_LENGTH,
  REVEAL_MS,
  VOTE_POINTS,
  WINNER_BONUS,
  isUploadUrl,
  memeAddPlayer,
  memeInit,
  memePrivate,
  memePublic,
  memeReduce,
  memeSetOnline,
  memeSkip,
  memeStart,
  memeTick,
  parseMemeAction,
  parseMemeSettings,
  type MemeSettings,
  type MemeState,
} from './logic';

const TEMPLATES: MemeTemplate[] = ['kedi', 'ordek', 'kablo', 'toplanti'].map((name) => ({ file: `${name}.svg`, alt: `${name} görseli, deneme için` }));
const settings: MemeSettings = { style: 'meme', rounds: 2, secondsToWrite: 75, secondsToVote: 40, imageMode: 'same', uploads: false };
const ctx = (now: number) => ({ now, rng: createRng(9) });
const start = (ids = ['a', 'b', 'c'], s: Partial<MemeSettings> = {}) => memeStart(TEMPLATES, ids, { ...settings, ...s }, ctx(0));
const caption = (state: MemeState, playerId: string, top = `${playerId} üst`, bottom = `${playerId} alt`, now = state.startedAt + 1) =>
  memeReduce(state, { type: 'caption', top, bottom, playerId }, ctx(now));
const vote = (state: MemeState, playerId: string, entry: string, now = state.startedAt + 1) => memeReduce(state, { type: 'vote', entry, playerId }, ctx(now));
const entryOf = (state: MemeState, author: string) => state.entries.find((e) => e.author === author)?.id ?? '';
const DATA = `data:image/webp;base64,${'A'.repeat(40)}`;
const OWN = 'https://abcdefgh.supabase.co';
const STORED = 'https://abcdefgh.supabase.co/storage/v1/object/public/memes/KXPR/a1b2c3.webp';

function allCaption(state: MemeState, ids = state.players): MemeState {
  let s = state;
  for (const id of ids) s = caption(s, id);
  return s;
}

describe('sprint caps: one caption on one shared picture', () => {
  it('keeps the sprint shape whatever the table sends', () => {
    expect(parseMemeSettings({ rounds: 9, imageMode: 'different', uploads: true }, 'sprint')).toEqual({
      style: 'sprint',
      rounds: 3,
      secondsToWrite: 90,
      secondsToVote: 40,
      imageMode: 'same',
      uploads: false,
    });
    expect(parseMemeSettings({ style: 'sprint' })).toMatchObject({ style: 'meme' });
  });

  it('drops a top line and crowns the best sprint caption', () => {
    let s = start(['a', 'b', 'c'], { style: 'sprint', rounds: 1 });
    expect(memePublic(s).style).toBe('sprint');
    s = caption(s, 'a', 'üst satır', 'Prod cuma 17:59');
    expect(s.captions.a).toEqual({ top: '', bottom: 'Prod cuma 17:59' });
    expect(caption(s, 'b', 'yalnız üst', '')).toBe(s);
    s = caption(s, 'b', '', 'Toplantı toplantıyı doğurdu');
    s = caption(s, 'c', '', 'Bende çalışıyordu');
    expect(s.phase).toBe('vote');
    s = vote(s, 'b', entryOf(s, 'a'));
    s = vote(s, 'c', entryOf(s, 'a'));
    s = vote(s, 'a', entryOf(s, 'b'));
    expect(s.phase).toBe('reveal');
    s = memeTick(s, ctx(s.deadline));
    expect(s.phase).toBe('done');
    expect(memePublic(s).gallery[0]).toMatchObject({ author: 'a', bottom: 'Prod cuma 17:59', votes: 2 });
  });
});

describe('meme quiplash: content and input', () => {
  it('accepts a good template list and explains a bad one', () => {
    expect(memeTemplateProblems(TEMPLATES[0])).toEqual([]);
    expect(memeTemplateProblems({ file: 'Kedi Resmi.svg', alt: 'Klavyede uyuyan kedi' })[0]).toContain('file');
    expect(memeTemplateProblems({ file: '../x.svg', alt: 'Klavyede uyuyan kedi' })[0]).toContain('file');
    expect(memeTemplateProblems({ file: 'kedi.svg', alt: 'kedi' })[0]).toContain('alt');
    expect(() => parseMemeContent({ memes: [TEMPLATES[0], TEMPLATES[0]] })).toThrow(/iki kez/);
    expect(() => parseMemeContent({ memes: [] })).toThrow();
    expect(() => parseMemeContent({})).toThrow(/memes/);
    expect(parseMemeContent({ memes: TEMPLATES })).toHaveLength(4);
  });

  it('only takes pictures we host ourselves', () => {
    expect(isUploadUrl(DATA)).toBe(true);
    expect(isUploadUrl(STORED, OWN)).toBe(true);
    // Local mode (no Supabase): only data URLs
    expect(isUploadUrl(STORED, null)).toBe(false);
    // Another Supabase project's bucket is not ours
    expect(isUploadUrl('https://baskaproje.supabase.co/storage/v1/object/public/memes/a.webp', OWN)).toBe(false);
    expect(isUploadUrl(`data:image/webp;base64,${'A'.repeat(MAX_DATA_URL_LENGTH)}`)).toBe(false);
    for (const bad of [
      'https://example.com/cat.png',
      'http://abcdefgh.supabase.co/storage/v1/object/public/memes/x.webp',
      'https://abcdefgh.supabase.co/storage/v1/object/public/other/x.webp',
      'https://abcdefgh.supabase.co/storage/v1/object/public/memes/../secret',
      'https://abcdefgh.supabase.co.evil.com/storage/v1/object/public/memes/x.webp',
      'data:text/html;base64,AAAA',
      'data:image/svg+xml;base64,AAAA',
      'javascript:alert(1)',
      '',
    ]) {
      expect(isUploadUrl(bad, OWN), bad).toBe(false);
    }
  });

  it('clamps settings and validates actions', () => {
    expect(parseMemeSettings({ rounds: 99, secondsToWrite: 1, secondsToVote: 999, imageMode: 'x', uploads: 'yes' })).toEqual({
      style: 'meme',
      rounds: 6,
      secondsToWrite: 30,
      secondsToVote: 120,
      imageMode: 'same',
      uploads: false,
    });
    expect(parseMemeSettings({ imageMode: 'different', uploads: true })).toMatchObject({ imageMode: 'different', uploads: true, rounds: 3 });
    expect(parseMemeAction({ type: 'caption', top: '  pazartesi  sabahı ', bottom: '' })).toEqual({ type: 'caption', top: 'pazartesi sabahı', bottom: '' });
    expect(parseMemeAction({ type: 'caption', top: 'x'.repeat(100), bottom: '' })).toMatchObject({ top: 'x'.repeat(60) });
    expect(parseMemeAction({ type: 'upload', url: DATA })).toEqual({ type: 'upload', url: DATA });
    expect(parseMemeAction({ type: 'noUpload' })).toEqual({ type: 'noUpload' });
    expect(parseMemeAction({ type: 'vote', entry: 'm2' })).toEqual({ type: 'vote', entry: 'm2' });
    for (const bad of [null, { type: 'caption', top: ' ', bottom: '' }, { type: 'caption', top: 'a' }, { type: 'upload', url: 'https://example.com/x.png' }, { type: 'vote', entry: 4 }, { type: '?' }]) {
      expect(parseMemeAction(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('meme quiplash: pictures', () => {
  it('gives everyone the same picture by default, and shows it to the TV', () => {
    const s = start();
    expect(s.phase).toBe('write');
    expect(new Set(Object.values(s.assigned)).size).toBe(1);
    const pub = memePublic(s);
    expect(pub.image?.url).toMatch(/^memes\/\w+\.svg$/);
    expect(memePrivate(s, 'a')?.image).toEqual(pub.image);
    expect(pub.entries).toEqual([]);
  });

  it('gives everyone their own picture in "different" mode, and keeps them off the TV', () => {
    const s = start(['a', 'b', 'c'], { imageMode: 'different' });
    expect(new Set(Object.values(s.assigned)).size).toBe(3);
    expect(memePublic(s).image).toBeNull();
    expect(memePrivate(s, 'b')?.image?.url).toBe(s.images[s.assigned.b ?? '']?.url);
  });

  it('reuses pictures only when there are more players than pictures', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const s = start(ids, { imageMode: 'different' });
    expect(Object.keys(s.assigned)).toHaveLength(6);
    expect(new Set(Object.values(s.assigned)).size).toBe(4);
  });

  it('does not repeat a picture across rounds while fresh ones are left', () => {
    let s = start(['a', 'b'], { rounds: 4 });
    const seen: string[] = [];
    for (let round = 0; round < 4; round++) {
      seen.push(Object.values(s.assigned)[0] ?? '');
      s = allCaption(s);
      s = vote(vote(s, 'a', entryOf(s, 'b')), 'b', entryOf(s, 'a'));
      s = memeTick(s, ctx(s.deadline));
    }
    expect(s.phase).toBe('done');
    expect(new Set(seen).size).toBe(4);
  });
});

describe('meme quiplash: uploads', () => {
  it('opens with a collecting phase and plays uploaded pictures first', () => {
    let s = start(['a', 'b', 'c'], { uploads: true });
    expect(s.phase).toBe('collect');
    expect(s.deadline).toBe(COLLECT_MS);
    s = memeReduce(s, { type: 'upload', url: DATA, playerId: 'a' }, ctx(10));
    expect(memeReduce(s, { type: 'upload', url: STORED, playerId: 'a' }, ctx(11))).toBe(s);
    s = memeReduce(s, { type: 'noUpload', playerId: 'b' }, ctx(12));
    expect(memePublic(s)).toMatchObject({ phase: 'collect', handedIn: ['a', 'b'], uploads: 1 });
    expect(memePrivate(s, 'a')?.handedIn).toBe(true);
    expect(memePrivate(s, 'c')?.handedIn).toBe(false);
    // The collecting phase never puts pictures in the public view: only the count.
    expect(JSON.stringify(memePublic(s))).not.toContain('base64');
    s = memeReduce(s, { type: 'upload', url: STORED, playerId: 'c' }, ctx(13));
    expect(s.phase).toBe('write');
    expect(memePublic(s).image?.url).toBe(STORED);
  });

  it('starts on time, or when the rest have left, even with no uploads', () => {
    const s = start(['a', 'b'], { uploads: true });
    expect(memeTick(s, ctx(COLLECT_MS - 1))).toBe(s);
    expect(memeTick(s, ctx(COLLECT_MS)).phase).toBe('write');
    const one = memeReduce(s, { type: 'noUpload', playerId: 'a' }, ctx(5));
    expect(memeSetOnline(one, ['a'], ctx(6)).phase).toBe('write');
    expect(memeReduce(s, { type: 'caption', top: 'erken', bottom: '', playerId: 'a' }, ctx(5))).toBe(s);
  });
});

describe('meme quiplash: writing and voting', () => {
  it('takes one caption each and opens the vote when everyone here has written', () => {
    let s = caption(start(), 'a');
    expect(caption(s, 'a', 'ikinci')).toBe(s);
    expect(caption(s, 'zed')).toBe(s);
    expect(memePublic(s).wrote).toEqual(['a']);
    expect(memePrivate(s, 'a')?.caption).toEqual({ top: 'a üst', bottom: 'a alt' });
    s = caption(s, 'b');
    expect(memeSetOnline(s, ['a', 'b'], ctx(50)).phase).toBe('vote');
    s = caption(s, 'c');
    expect(s.phase).toBe('vote');
    expect(s.deadline).toBe(s.startedAt + 40_000);
  });

  it('shows the memes anonymously while voting', () => {
    const s = allCaption(start());
    const pub = memePublic(s);
    expect(pub.entries).toHaveLength(3);
    expect(pub.entries.every((e) => e.author === null && e.voters === null)).toBe(true);
    expect(Object.keys(pub.images)).toHaveLength(1);
    expect(pub.reveal).toBeNull();
    expect(memePrivate(s, 'a')?.own).toBe(entryOf(s, 'a'));
    expect(memePrivate(s, 'a')?.image).toBeNull();
  });

  it('pays per vote plus a bonus for the winner', () => {
    let s = allCaption(start(['a', 'b', 'c', 'd']));
    s = vote(s, 'a', entryOf(s, 'b'));
    s = vote(s, 'c', entryOf(s, 'b'));
    s = vote(s, 'd', entryOf(s, 'a'));
    expect(s.phase).toBe('vote');
    s = vote(s, 'b', entryOf(s, 'a'));
    expect(s.phase).toBe('reveal');
    // A tie at the top: both get the bonus.
    expect(s.roundPoints).toEqual({ a: 2 * VOTE_POINTS + WINNER_BONUS, b: 2 * VOTE_POINTS + WINNER_BONUS });
    expect(s.winners.sort()).toEqual([entryOf(s, 'a'), entryOf(s, 'b')].sort());
    expect(s.gallery).toHaveLength(2);
    const pub = memePublic(s);
    expect(pub.reveal?.points).toEqual(s.roundPoints);
    expect(pub.entries.find((e) => e.id === entryOf(s, 'b'))).toMatchObject({ author: 'b', voters: ['a', 'c'] });
    expect(pub.gallery).toEqual([]);
  });

  it('gives a single winner the bonus alone', () => {
    let s = allCaption(start());
    s = vote(s, 'a', entryOf(s, 'c'));
    s = vote(s, 'b', entryOf(s, 'c'));
    s = vote(s, 'c', entryOf(s, 'a'));
    expect(s.roundPoints).toEqual({ c: 2 * VOTE_POINTS + WINNER_BONUS, a: VOTE_POINTS });
    expect(s.gallery).toMatchObject([{ round: 0, author: 'c', votes: 2, top: 'c üst', bottom: 'c alt' }]);
  });

  it('does not let anyone vote for themselves, twice, or for nothing', () => {
    let s = allCaption(start());
    expect(vote(s, 'a', entryOf(s, 'a'))).toBe(s);
    expect(vote(s, 'a', 'm99')).toBe(s);
    s = vote(s, 'a', entryOf(s, 'b'));
    expect(vote(s, 'a', entryOf(s, 'c'))).toBe(s);
    expect(memePrivate(s, 'a')?.vote).toBe(entryOf(s, 'b'));
    expect(memePublic(s).voted).toEqual(['a']);
  });

  it('closes the vote on time, with no winner when nobody voted', () => {
    let s = allCaption(start());
    expect(memeTick(s, ctx(s.deadline - 1))).toBe(s);
    s = memeTick(s, ctx(s.deadline));
    expect(s.phase).toBe('reveal');
    expect(s.winners).toEqual([]);
    expect(s.roundPoints).toEqual({});
    expect(s.gallery).toEqual([]);
  });

  it('skips the vote when there is nothing to choose between', () => {
    let s = caption(start(), 'a');
    s = memeTick(s, ctx(s.deadline));
    expect(s.phase).toBe('reveal');
    expect(memePublic(s).entries).toHaveLength(1);
    expect(s.roundPoints).toEqual({});
    const none = memeTick(start(), ctx(75_000));
    expect(none.phase).toBe('reveal');
    expect(memePublic(none).entries).toEqual([]);
  });

  it('does not wait for a vote from someone whose own meme is the only other one', () => {
    let s = start(['a', 'b', 'c']);
    s = caption(caption(s, 'a'), 'b');
    s = memeTick(s, ctx(s.deadline));
    expect(s.phase).toBe('vote');
    s = vote(s, 'c', entryOf(s, 'a'));
    s = vote(s, 'a', entryOf(s, 'b'));
    expect(s.phase).toBe('vote');
    s = vote(s, 'b', entryOf(s, 'a'));
    expect(s.phase).toBe('reveal');
  });
});

describe('meme quiplash: whole game', () => {
  it('plays every round and ends with a gallery of the winners', () => {
    let s = start(['a', 'b', 'c']);
    for (let round = 0; round < 2; round++) {
      expect(s.round).toBe(round);
      s = allCaption(s);
      s = vote(s, 'a', entryOf(s, 'b'));
      s = vote(s, 'b', entryOf(s, 'a'));
      s = vote(s, 'c', entryOf(s, 'a'));
      expect(s.phase).toBe('reveal');
      expect(s.deadline).toBe(s.startedAt + REVEAL_MS);
      s = memeTick(s, ctx(s.deadline));
    }
    expect(s.phase).toBe('done');
    expect(s.scores).toEqual({ a: 2 * (2 * VOTE_POINTS + WINNER_BONUS), b: 2 * VOTE_POINTS, c: 0 });
    const pub = memePublic(s);
    expect(pub.gallery.map((g) => [g.round, g.author, g.votes])).toEqual([
      [0, 'a', 2],
      [1, 'a', 2],
    ]);
    expect(pub.gallery[0]?.image.url).toMatch(/^memes\//);
    expect(memeTick(s, ctx(10 ** 9))).toBe(s);
    expect(memeSkip(s, ctx(10 ** 9))).toBe(s);
  });

  it('skips phase by phase', () => {
    let s = start(['a', 'b'], { uploads: true, rounds: 1 });
    s = memeSkip(s, ctx(10));
    expect(s.phase).toBe('write');
    s = allCaption(s);
    expect(s.phase).toBe('vote');
    s = memeSkip(s, ctx(s.startedAt + 5));
    expect(s.phase).toBe('reveal');
    s = memeSkip(s, ctx(s.startedAt + 5));
    expect(s.phase).toBe('done');
  });

  it('seats a late player with a picture of their own', () => {
    let s = start(['a', 'b'], { imageMode: 'different' });
    s = memeAddPlayer(s, { id: 'n' }, ctx(100));
    expect(memeAddPlayer(s, { id: 'n' }, ctx(101))).toBe(s);
    expect(s.assigned.n).toBeDefined();
    expect(s.assigned.n).not.toBe(s.assigned.a);
    expect(memePrivate(s, 'stranger')).toBeNull();
    s = allCaption(s);
    expect(s.entries).toHaveLength(3);

    const same = memeAddPlayer(start(['a', 'b']), { id: 'n' }, ctx(100));
    expect(same.assigned.n).toBe(same.assigned.a);
  });

  it('loads its templates', async () => {
    const players = [
      { id: 'a', name: 'A', color: '#fff' },
      { id: 'b', name: 'B', color: '#fff' },
    ];
    const content: ContentLoader = { load: (path) => Promise.resolve(path === 'memes/index.json' ? { memes: TEMPLATES } : null) };
    const s = await memeInit({ ...ctx(0), players, settings, content });
    expect(Object.keys(s.images)).toHaveLength(4);
    await expect(memeInit({ ...ctx(0), players, settings, content: { load: () => Promise.resolve(null) } })).rejects.toThrow(/memes/);
  });
});
