import { describe, expect, it } from 'vitest';
import { GAMES, lobbyGames } from './registry';
import { defaultPlayTime, formatPlayTime, planBreak, recommendGames } from './recommend';

const real = lobbyGames(false);

describe('game catalogue', () => {
  it('gives every real game a guide and a play time', () => {
    for (const game of real) {
      expect(game.guide, game.id).toBeDefined();
      expect(game.guide?.steps.length, game.id).toBeGreaterThanOrEqual(3);
      const [low, high] = game.guide?.bestPlayers ?? [0, 0];
      expect(low).toBeGreaterThanOrEqual(game.minPlayers);
      expect(high).toBeLessThanOrEqual(game.maxPlayers);
      expect(game.estimateMinutes, game.id).toBeDefined();
    }
  });

  it('estimates sensible lengths with the default settings', () => {
    for (const game of real) {
      for (const players of [game.minPlayers, 6, game.maxPlayers]) {
        const time = defaultPlayTime(game, players);
        expect(time, game.id).not.toBeNull();
        if (!time) continue;
        expect(time.min).toBeGreaterThanOrEqual(1);
        expect(time.max).toBeGreaterThanOrEqual(time.min);
        expect(time.max, `${game.id} with ${players}`).toBeLessThanOrEqual(90);
      }
    }
  });

  it('makes a game longer when the settings ask for more', () => {
    const pasa = GAMES.find((g) => g.id === 'pasaparola');
    if (!pasa?.estimateMinutes) throw new Error('pasaparola missing');
    const short = pasa.estimateMinutes(pasa.parseSettings({ questions: 5, secondsPerQuestion: 15 }), 5);
    const long = pasa.estimateMinutes(pasa.parseSettings({ questions: 29, secondsPerQuestion: 30 }), 5);
    expect(long.max).toBeGreaterThan(short.max);
  });

  it('formats a range in Turkish minutes', () => {
    expect(formatPlayTime({ min: 8, max: 12 })).toBe('8–12 dk');
    expect(formatPlayTime({ min: 5, max: 5 })).toBe('5 dk');
  });
});

describe('recommendGames', () => {
  it('only suggests games this many people can play', () => {
    const recs = recommendGames(GAMES, { players: 3, minutes: 30, familiarity: 'orta' });
    expect(recs.length).toBeGreaterThan(0);
    for (const r of recs) {
      expect(3).toBeGreaterThanOrEqual(r.game.minPlayers);
      expect(3).toBeLessThanOrEqual(r.game.maxPlayers);
    }
    expect(recs.map((r) => r.game.id)).not.toContain('vampir-koylu');
    expect(recs.map((r) => r.game.id)).not.toContain('ping');
  });

  it('puts trivia first for strangers and social games first for a close team', () => {
    const strangers = recommendGames(GAMES, { players: 8, minutes: 60, familiarity: 'az' });
    expect(['pasaparola', 'tahmin-pokeri']).toContain(strangers[0]?.game.id);
    const close = recommendGames(GAMES, { players: 8, minutes: 60, familiarity: 'cok' });
    expect(['ekipten-kim', 'meme-quiplash', 'fibbage', 'vampir-koylu']).toContain(close[0]?.game.id);
  });

  it('prefers games that fit a short break', () => {
    const recs = recommendGames(GAMES, { players: 8, minutes: 10, familiarity: 'cok' });
    expect(recs[0]?.fitsTime).toBe(true);
    expect(recs.at(-1)?.fitsTime).toBe(false);
    expect(recs.every((r) => r.reasons.length >= 2)).toBe(true);
  });
});

describe('planBreak', () => {
  it('fills the break without running over, best first', () => {
    const recs = recommendGames(GAMES, { players: 6, minutes: 30, familiarity: 'orta' });
    const plan = planBreak(recs, 30);
    expect(plan[0]).toBe(recs[0]);
    const total = plan.reduce((sum, r) => sum + Math.round((r.time.min + r.time.max) / 2), 0);
    expect(plan.length === 1 || total <= 30).toBe(true);
    expect(new Set(plan.map((r) => r.game.id)).size).toBe(plan.length);
  });
});
