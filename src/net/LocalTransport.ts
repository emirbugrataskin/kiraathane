import { startTicker, type StartTicker, type StopTicker } from '../lib/ticker';
import { parseEnvelope, type Envelope } from './protocol';
import { Emitter, type Transport, type Unsubscribe } from './transport';

const HEARTBEAT_MS = 1500;
const OFFLINE_AFTER_MS = 4500;

type Wire =
  | { k: 'msg'; msg: unknown }
  | { k: 'here'; id: string; reply: boolean }
  | { k: 'bye'; id: string };

/**
 * Same-browser transport on top of `BroadcastChannel`: every tab of this browser that opens
 * the same table code is in the same room. No account, no network. This is what development
 * and tests run on, and what the deployed site falls back to when Supabase is not configured.
 *
 * Presence is a heartbeat: each tab announces itself every 1.5 s and is considered gone after
 * 4.5 s of silence (or immediately when it closes cleanly).
 */
export class LocalTransport implements Transport {
  readonly kind = 'local' as const;

  private channel: BroadcastChannel | null = null;
  private selfId = '';
  private lastSeen = new Map<string, number>();
  private lastEmitted = '';
  private stopTicker: StopTicker | null = null;
  private readonly messages = new Emitter<Envelope>();
  private readonly presence = new Emitter<string[]>();
  private readonly onPageHide = () => this.post({ k: 'bye', id: this.selfId });

  constructor(private readonly ticker: StartTicker = startTicker) {}

  connect(roomCode: string, selfId: string): Promise<void> {
    this.disconnect();
    this.selfId = selfId;
    const channel = new BroadcastChannel(`kiraathane:room:${roomCode}`);
    this.channel = channel;

    channel.onmessage = (event: MessageEvent<unknown>) => this.receive(event.data as Wire);
    this.post({ k: 'here', id: selfId, reply: true });
    this.stopTicker = this.ticker(() => {
      this.post({ k: 'here', id: this.selfId, reply: false });
      this.emitPresence();
    }, HEARTBEAT_MS);
    if (typeof window !== 'undefined') window.addEventListener('pagehide', this.onPageHide);

    this.emitPresence();
    return Promise.resolve();
  }

  send(msg: Envelope): void {
    this.post({ k: 'msg', msg });
  }

  onMessage(cb: (msg: Envelope) => void): Unsubscribe {
    return this.messages.on(cb);
  }

  onPresence(cb: (onlineIds: string[]) => void): Unsubscribe {
    return this.presence.on(cb);
  }

  disconnect(): void {
    if (this.channel) {
      this.post({ k: 'bye', id: this.selfId });
      this.channel.close();
      this.channel = null;
    }
    this.stopTicker?.();
    this.stopTicker = null;
    this.lastSeen.clear();
    this.lastEmitted = '';
    if (typeof window !== 'undefined') window.removeEventListener('pagehide', this.onPageHide);
  }

  private post(wire: Wire): void {
    try {
      this.channel?.postMessage(wire);
    } catch {
      // Channel already closed (tab is going away): nothing to do.
    }
  }

  private receive(wire: Wire): void {
    if (typeof wire !== 'object' || wire === null) return;
    if (wire.k === 'msg') {
      const msg = parseEnvelope(wire.msg);
      if (msg) this.messages.emit(msg);
      return;
    }
    if (wire.k === 'here' && typeof wire.id === 'string') {
      const isNew = !this.lastSeen.has(wire.id);
      this.lastSeen.set(wire.id, Date.now());
      // Answer a newcomer right away so it does not wait a full heartbeat to see us.
      if (wire.reply) this.post({ k: 'here', id: this.selfId, reply: false });
      if (isNew) this.emitPresence();
      return;
    }
    if (wire.k === 'bye' && typeof wire.id === 'string') {
      if (this.lastSeen.delete(wire.id)) this.emitPresence();
    }
  }

  private emitPresence(): void {
    const cutoff = Date.now() - OFFLINE_AFTER_MS;
    for (const [id, seen] of this.lastSeen) {
      if (seen < cutoff) this.lastSeen.delete(id);
    }
    const ids = [this.selfId, ...this.lastSeen.keys()].filter((id) => id !== '').sort();
    const key = ids.join('|');
    if (key === this.lastEmitted) return;
    this.lastEmitted = key;
    this.presence.emit(ids);
  }
}
