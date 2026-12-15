import type { Familiarity, PlayTime, RegisteredGame } from './types';

export interface RecommendQuery {
  players: number;
  /** How long the break is, in minutes. */
  minutes: number;
  familiarity: Familiarity;
}

export interface Recommendation {
  game: RegisteredGame;
  /** Higher is better; only meaningful for ordering. */
  score: number;
  /** Play time with the default settings at this player count. */
  time: PlayTime;
  /** Whether the game comfortably fits the break (the slow end fits). */
  fitsTime: boolean;
  /** Short sentences for why, best first. */
  reasons: string[];
}

export const FAMILIARITY_LABELS: Record<Familiarity, string> = { az: 'Az', orta: 'Orta', cok: 'Çok' };

/** The catalogue entry text for a play time: "8–12 dk" or "10 dk". */
export function formatPlayTime(time: PlayTime): string {
  return time.min === time.max ? `${time.min} dk` : `${time.min}–${time.max} dk`;
}

/** The time of one game with its default settings; null for a game without an estimate. */
export function defaultPlayTime(game: RegisteredGame, players: number): PlayTime | null {
  if (!game.estimateMinutes) return null;
  const clamped = Math.min(game.maxPlayers, Math.max(game.minPlayers, players));
  return game.estimateMinutes(game.parseSettings(game.defaultSettings), clamped);
}

/**
 * Ranks the games that can be played by this many people. A game too long for the break still
 * shows, below the ones that fit, so a short break never ends up with nothing to play.
 */
export function recommendGames(games: readonly RegisteredGame[], query: RecommendQuery): Recommendation[] {
  const recs: Recommendation[] = [];
  games.forEach((game, order) => {
    const guide = game.guide;
    if (!guide || game.debug) return;
    if (query.players < game.minPlayers || query.players > game.maxPlayers) return;
    const time = defaultPlayTime(game, query.players);
    if (!time) return;

    const fitsTime = time.max <= query.minutes;
    const timeScore = fitsTime ? 1 : time.min <= query.minutes ? 0.5 : 0;
    const [bestLow, bestHigh] = guide.bestPlayers;
    const bestSize = query.players >= bestLow && query.players <= bestHigh;
    const fam = guide.familiarity[query.familiarity];

    const reasons: string[] = [];
    if (fam >= 3) reasons.push(guide.pitch);
    if (bestSize) reasons.push(`${query.players} kişiyle tam kıvamında.`);
    else if (query.players < bestLow) reasons.push(`${bestLow} kişi ve üstünde daha keyifli, ama ${query.players} kişiyle de olur.`);
    else reasons.push(`${bestHigh} kişiye kadar en iyisi; kalabalıkta biraz uzar.`);
    if (fitsTime) reasons.push(`${formatPlayTime(time)} sürer, ${query.minutes} dakikalık molaya sığar.`);
    else if (timeScore > 0) reasons.push(`${formatPlayTime(time)} sürer; hızlı oynarsanız sığar ya da ayarlardan kısaltın.`);
    else reasons.push(`${formatPlayTime(time)} sürer, bu mola için uzun. Ayarlardan tur sayısını azaltabilirsiniz.`);
    if (fam < 3) reasons.push(guide.pitch);

    // Acquaintance decides the most, then the clock, then the table size; registry order breaks ties.
    const score = fam * 10 + timeScore * 12 + (bestSize ? 5 : 0) - order * 0.01;
    recs.push({ game, score, time, fitsTime, reasons });
  });
  return recs.sort((a, b) => b.score - a.score);
}

/**
 * A break plan: the best games, in order, whose typical lengths add up to no more than the break.
 * Starts with the top pick even if it alone runs a little long.
 */
export function planBreak(recs: readonly Recommendation[], minutes: number, limit = 3): Recommendation[] {
  const typical = (r: Recommendation) => Math.round((r.time.min + r.time.max) / 2);
  const plan: Recommendation[] = [];
  let used = 0;
  for (const rec of recs) {
    if (plan.length >= limit) break;
    if (plan.length === 0 || used + typical(rec) <= minutes) {
      plan.push(rec);
      used += typical(rec);
    }
  }
  return plan;
}
