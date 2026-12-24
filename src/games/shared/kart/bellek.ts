import type { KeyValueStore } from '../../../lib/storage';
import { isReady, isShuffled, type Deste, type DesteAction, type Opened } from './deste';
import { cardUnder, findSecret, joinLocks, lockPlaces, myLock, nameOf, newSecret, saveSecret, shuffleDeck } from './karma';

/**
 * What one browser knows about a locked deck: its secret, the cards it could read, and the deck as
 * it first saw it. Curve arithmetic is slow enough to do once per card, so answers are kept.
 */
export class DesteBellek {
  private secret: string | null = null;
  private readonly cards = new Map<string, number>();
  private readonly checks = new Map<string, boolean>();
  private kept: { hand: number; d: readonly string[] } | null = null;

  constructor(private readonly store: KeyValueStore) {}

  /** The secret this table knows as `name`, or null if it was made in another browser. */
  secretFor(name: string | null): string | null {
    if (name === null) return null;
    if (this.secret === null || nameOf(this.secret) !== name) this.secret = findSecret(this.store, name);
    return this.secret;
  }

  /** My round with the deck. */
  round(deste: Deste, seat: number): DesteAction | null {
    const name = deste.names[seat] ?? null;
    let secret = this.secretFor(name);
    if (secret === null) {
      if (name !== null) return null;
      secret = newSecret();
      this.secret = secret;
      saveSecret(this.store, secret);
    }
    const d = deste.pass < deste.names.length ? shuffleDeck(deste.d, secret, deste.hand, deste.size) : lockPlaces(deste.d ?? [], secret, deste.hand);
    return d && { t: 'kar', hand: deste.hand, pass: deste.pass, name: nameOf(secret), d };
  }

  lock(deste: Deste, seat: number, p: number): string | null {
    const secret = this.secretFor(deste.names[seat] ?? null);
    return secret === null ? null : myLock(secret, deste.hand, p);
  }

  /** My cards by their place in the deck. */
  hand(deste: Deste, seat: number): Map<number, number> {
    const found = new Map<number, number>();
    for (const x of deste.out) {
      if (x.to !== seat || !isReady(deste, x)) continue;
      const key = `${deste.hand}.${x.p}`;
      let card = this.cards.get(key) ?? null;
      if (card === null) {
        const lock = this.lock(deste, seat, x.p);
        card = lock === null ? null : cardUnder(deste.d?.[x.p] ?? '', joinLocks(x.k, lock));
        if (card !== null) this.cards.set(key, card);
      }
      if (card !== null) found.set(x.p, card);
    }
    return found;
  }

  /** Whether the cards turned over are the ones that lay there when the deck was finished. */
  honest(deste: Deste, opened: readonly Opened[]): boolean {
    if (!isShuffled(deste) || !deste.d) return true;
    if (this.kept?.hand !== deste.hand) this.kept = { hand: deste.hand, d: deste.d };
    const { d } = this.kept;
    return opened.every((o) => {
      const key = `${deste.hand}.${o.p}.${o.card}`;
      let ok = this.checks.get(key);
      if (ok === undefined) {
        ok = cardUnder(d[o.p] ?? '', o.k) === o.card;
        this.checks.set(key, ok);
      }
      return ok;
    });
  }
}
