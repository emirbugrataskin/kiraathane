import type { Envelope } from './protocol';
import type { Transport, TransportKind, Unsubscribe } from './transport';

export interface TransportStats {
  sent: number;
  received: number;
  /** Messages sent during the last full second: the number to watch against the rate limit. */
  sentPerSecond: number;
  /** Highest `sentPerSecond` seen so far. */
  peakPerSecond: number;
  /** Size of the largest message sent so far, in bytes of JSON. */
  maxBytes: number;
}

/**
 * Wraps a transport and counts traffic, so the dev overlay can show how close we are to the
 * Supabase free-plan budget (100 msg/s, 256 KB per message).
 */
export class CountingTransport implements Transport {
  private sent = 0;
  private received = 0;
  private maxBytes = 0;
  private peak = 0;
  private recent: number[] = [];

  constructor(
    private readonly inner: Transport,
    private readonly now: () => number = Date.now,
  ) {}

  get kind(): TransportKind {
    return this.inner.kind;
  }

  connect(roomCode: string, selfId: string): Promise<void> {
    return this.inner.connect(roomCode, selfId);
  }

  send(msg: Envelope): void {
    this.sent++;
    const t = this.now();
    this.recent.push(t);
    this.trim(t);
    this.peak = Math.max(this.peak, this.recent.length);
    // Measuring every message would double the serialization cost; sample the big ones cheaply.
    if (msg.t === 'snapshot' || msg.t === 'blob' || msg.t === 'private') {
      this.maxBytes = Math.max(this.maxBytes, JSON.stringify(msg).length);
    }
    this.inner.send(msg);
  }

  onMessage(cb: (msg: Envelope) => void): Unsubscribe {
    return this.inner.onMessage((msg) => {
      this.received++;
      cb(msg);
    });
  }

  onPresence(cb: (onlineIds: string[]) => void): Unsubscribe {
    return this.inner.onPresence(cb);
  }

  disconnect(): void {
    this.inner.disconnect();
  }

  stats(): TransportStats {
    this.trim(this.now());
    return {
      sent: this.sent,
      received: this.received,
      sentPerSecond: this.recent.length,
      peakPerSecond: this.peak,
      maxBytes: this.maxBytes,
    };
  }

  private trim(t: number): void {
    while (this.recent.length > 0 && (this.recent[0] ?? 0) <= t - 1000) this.recent.shift();
  }
}
