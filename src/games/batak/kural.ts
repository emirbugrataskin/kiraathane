import { rankOf, TURLER, turOf, type Tur } from '../shared/kart/kartlar';

/** The rules of a batak trick, on plain cards. */

/** Ace high. */
export const power = (card: number): number => (rankOf(card) === 1 ? 14 : rankOf(card));

const highest = (cards: readonly number[]): number => cards.reduce((top, c) => Math.max(top, power(c)), 0);

/** Which card of a trick takes it, by its position. */
export function winnerOf(trick: readonly number[], koz: Tur): number {
  const lead = trick[0];
  if (lead === undefined) return 0;
  const value = (c: number) => (turOf(c) === koz ? 100 : turOf(c) === turOf(lead) ? 0 : -100) + power(c);
  return trick.reduce((best, c, i) => (value(c) > value(trick[best] ?? lead) ? i : best), 0);
}

/**
 * The cards of `hand` that may be played: follow suit, above the highest of that suit if possible;
 * without the suit a trump, above the highest trump if possible; otherwise anything. Trumps are not
 * led before one has fallen, unless there is nothing else.
 */
export function legalCards(hand: readonly number[], trick: readonly number[], koz: Tur, broken: boolean): number[] {
  const lead = trick[0];
  const trumps = hand.filter((c) => turOf(c) === koz);
  if (lead === undefined) {
    const plain = hand.filter((c) => turOf(c) !== koz);
    return broken || plain.length === 0 ? [...hand] : plain;
  }
  const over = (cards: number[], tur: Tur) => {
    const top = highest(trick.filter((c) => turOf(c) === tur));
    const better = cards.filter((c) => power(c) > top);
    return better.length > 0 ? better : cards;
  };
  const same = hand.filter((c) => turOf(c) === turOf(lead));
  if (same.length > 0) {
    // Once somebody has trumped, a higher card of the suit wins nothing: any will do.
    const cut = turOf(lead) !== koz && trick.some((c) => turOf(c) === koz);
    return cut ? same : over(same, turOf(lead));
  }
  return trumps.length > 0 ? over(trumps, koz) : [...hand];
}

/** Suits side by side, black and red in turn, strongest first. */
export const sortHand = <T extends { card: number }>(cards: readonly T[]): T[] =>
  [...cards].sort((a, b) => TURLER.indexOf(turOf(a.card)) - TURLER.indexOf(turOf(b.card)) || power(b.card) - power(a.card));

/** A finished trick: who led, and the cards in the order they fell. */
export interface Trick {
  first: number;
  cards: number[];
}

/**
 * Nobody can see that a player had another card to play until the hand is over. Then every card is
 * known, so the whole hand is played again: the first seat that broke a rule, or null.
 */
export function ruleBreaker(tricks: readonly Trick[], koz: Tur): number | null {
  const seats = 4;
  const seatAt = (t: Trick, i: number) => (t.first + i) % seats;
  const hands: number[][] = [[], [], [], []];
  for (const t of tricks) t.cards.forEach((c, i) => hands[seatAt(t, i)]?.push(c));
  let broken = false;
  for (const t of tricks) {
    for (const [i, card] of t.cards.entries()) {
      const seat = seatAt(t, i);
      const hand = hands[seat] ?? [];
      if (!legalCards(hand, t.cards.slice(0, i), koz, broken).includes(card)) return seat;
      hands[seat] = hand.filter((c) => c !== card);
      if (turOf(card) === koz) broken = true;
    }
  }
  return null;
}

/** Points of a hand: the bidder's bid won or lost; the others a point a trick, or the bid lost without any. */
export function handPoints(took: readonly number[], bidder: number, bid: number, cheat: number | null): number[] {
  return took.map((n, seat) => {
    if (seat === cheat) return -bid;
    if (seat === bidder) return n >= bid || cheat !== null ? bid : -bid;
    return n > 0 ? n : cheat !== null ? 0 : -bid;
  });
}
