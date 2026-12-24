import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '../../../lib/storage';
import { cardUnder, findSecret, joinLocks, lockPlaces, myLock, nameOf, newSecret, parseDeck, saveSecret, shuffleDeck } from './karma';

const secrets = [newSecret(), newSecret(), newSecret()];
function dealt(hand: number): string[] {
  let deck: string[] | null = null;
  for (const s of secrets) deck = shuffleDeck(deck, s, hand);
  for (const s of secrets) deck = deck && lockPlaces(deck, s, hand);
  return deck ?? [];
}
const locks = (hand: number, p: number, who: readonly string[]) => who.reduce<string | null>((all, s) => joinLocks(all, myLock(s, hand, p)), null);

describe('karma', () => {
  const deck = dealt(1);

  it('holds every card once, in an order that changes with the hand', () => {
    const read = (d: string[], hand: number) => d.map((p, i) => cardUnder(p, locks(hand, i, secrets)));
    const one = read(deck, 1);
    expect([...one].sort((a, b) => (a ?? -1) - (b ?? -1))).toEqual(Array.from({ length: 52 }, (_, i) => i));
    expect(read(dealt(2), 2)).not.toEqual(one);
  });

  it('shows nothing while one lock is missing, or when a lock is wrong', () => {
    expect(cardUnder(deck[5] ?? '', locks(1, 5, secrets.slice(0, 2)))).toBeNull();
    expect(cardUnder(deck[5] ?? '', locks(1, 6, secrets))).toBeNull();
    expect(cardUnder(deck[5] ?? '', null)).toBeNull();
  });

  it('refuses broken decks and locks', () => {
    expect(parseDeck(deck)).toEqual(deck);
    expect(parseDeck(deck.slice(1))).toBeNull();
    expect(parseDeck([...deck.slice(1), deck[1]])).toBeNull();
    expect(parseDeck([...deck.slice(1), 'A'.repeat(43)])).toBeNull();
    expect(joinLocks(null, 'A'.repeat(43))).toBeNull();
  });

  it('finds its secret again after a reload', () => {
    const store = createMemoryStore();
    for (const s of secrets) saveSecret(store, s);
    expect(findSecret(store, nameOf(secrets[0] ?? ''))).toBe(secrets[0]);
    expect(findSecret(store, 'yok')).toBeNull();
  });
});
