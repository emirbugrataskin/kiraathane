import type { Listing } from './listing';
import type { SalonChannel } from './channel';

/** Who sits where is news; it still waits this long, so a burst of changes is one message. */
export const NEWS_GAP_MS = 2_000;
/** The position on the little board is only a picture: every move would be a message to everyone. */
export const BOARD_GAP_MS = 20_000;

/** Tells the Salon about this table, as rarely as it can get away with. */
export class Announcer {
  private wanted: Listing | null = null;
  private sent: Listing | null = null;
  private sentAt = -Infinity;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly channel: Pick<SalonChannel, 'announce'>,
    private readonly now: () => number = Date.now,
  ) {}

  update(listing: Listing | null): void {
    this.wanted = listing;
    this.plan();
  }

  dispose(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private plan(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    const { wanted, sent } = this;
    if (JSON.stringify(wanted) === JSON.stringify(sent)) return;
    // Taking the sign down never waits.
    const onlyBoard = wanted !== null && sent !== null && JSON.stringify({ ...wanted, board: '' }) === JSON.stringify({ ...sent, board: '' });
    const wait = wanted === null ? 0 : this.sentAt + (onlyBoard ? BOARD_GAP_MS : NEWS_GAP_MS) - this.now();
    if (wait > 0) {
      this.timer = setTimeout(() => this.plan(), wait);
      return;
    }
    this.sent = wanted;
    this.sentAt = this.now();
    this.channel.announce(wanted);
  }
}
