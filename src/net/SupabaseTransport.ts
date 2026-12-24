import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseConfig } from './config';
import { parseEnvelope, type Envelope } from './protocol';
import { borrowClient } from './supabaseClient';
import { Emitter, type Transport, type Unsubscribe } from './transport';

const EVENT = 'm';
const CONNECT_TIMEOUT_MS = 12_000;

/**
 * Supabase Realtime transport: one channel per table (`room:<CODE>`), Broadcast for messages
 * and Presence for the online list. No database tables are involved.
 */
export class SupabaseTransport implements Transport {
  readonly kind = 'supabase' as const;

  private client: SupabaseClient | null = null;
  private giveBack: (() => void) | null = null;
  private channel: RealtimeChannel | null = null;
  private joined = false;
  private selfId = '';
  private readonly messages = new Emitter<Envelope>();
  private readonly presence = new Emitter<string[]>();

  constructor(private readonly config: SupabaseConfig) {}

  connect(roomCode: string, selfId: string): Promise<void> {
    this.disconnect();
    this.selfId = selfId;

    const topic = `room:${roomCode}`;
    const { client, giveBack } = borrowClient(this.config, topic);
    this.giveBack = giveBack;
    const channel = client.channel(topic, {
      config: { broadcast: { self: false, ack: false }, presence: { key: selfId } },
    });
    this.client = client;
    this.channel = channel;

    channel.on('broadcast', { event: EVENT }, (message) => {
      const msg = parseEnvelope(message.payload);
      if (msg) this.messages.emit(msg);
    });
    channel.on('presence', { event: 'sync' }, () => {
      this.presence.emit(Object.keys(channel.presenceState()).sort());
    });

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error('Supabase Realtime bağlantısı zaman aşımına uğradı.'));
      }, CONNECT_TIMEOUT_MS);

      channel.subscribe((status, err) => {
        if (this.channel !== channel) return;
        if (status === 'SUBSCRIBED') {
          this.joined = true;
          // Presence has to be re-announced after every (re)join.
          void channel.track({ id: this.selfId });
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve();
          }
          return;
        }
        // CHANNEL_ERROR / TIMED_OUT / CLOSED: the client retries on its own; we just stop sending.
        this.joined = false;
        if (!settled && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`Supabase Realtime kanalına girilemedi (${status}${err ? `: ${err.message}` : ''}).`));
        }
      });
    });
  }

  send(msg: Envelope): void {
    // Sending before the join completes would silently fall back to a slow REST call.
    // Dropping is fine: hellos are retried and snapshots are re-sent periodically.
    if (!this.channel || !this.joined) return;
    void this.channel.send({ type: 'broadcast', event: EVENT, payload: msg });
  }

  onMessage(cb: (msg: Envelope) => void): Unsubscribe {
    return this.messages.on(cb);
  }

  onPresence(cb: (onlineIds: string[]) => void): Unsubscribe {
    return this.presence.on(cb);
  }

  disconnect(): void {
    const client = this.client;
    const channel = this.channel;
    const giveBack = this.giveBack;
    this.giveBack = null;
    this.client = null;
    this.channel = null;
    this.joined = false;
    if (client && channel) {
      void client.removeChannel(channel).finally(() => giveBack?.());
    }
  }
}
