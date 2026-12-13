import type { Envelope } from './protocol';

export type Unsubscribe = () => void;

/**
 * The only way the app talks to other participants. Two implementations:
 * `SupabaseTransport` (real devices) and `LocalTransport` (tabs of one browser, no account).
 */
export interface Transport {
  /** Human-readable kind, shown in the UI ("supabase" | "local" | "memory"). */
  readonly kind: TransportKind;
  connect(roomCode: string, selfId: string): Promise<void>;
  /** Broadcast to everyone else in the room (never echoed back to the sender). */
  send(msg: Envelope): void;
  onMessage(cb: (msg: Envelope) => void): Unsubscribe;
  /** Ids currently online in the room, including our own once connected. */
  onPresence(cb: (onlineIds: string[]) => void): Unsubscribe;
  disconnect(): void;
}

export type TransportKind = 'supabase' | 'local' | 'memory';

/** Small typed event emitter shared by the transports. */
export class Emitter<T> {
  private listeners = new Set<(value: T) => void>();

  on(cb: (value: T) => void): Unsubscribe {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  emit(value: T): void {
    for (const cb of [...this.listeners]) cb(value);
  }

  clear(): void {
    this.listeners.clear();
  }
}
