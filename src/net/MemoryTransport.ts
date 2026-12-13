import { parseEnvelope, type Envelope } from './protocol';
import { Emitter, type Transport, type Unsubscribe } from './transport';

/**
 * In-process transport for tests: a hub plays the role of the realtime server.
 * Messages are JSON round-tripped and delivered asynchronously, like on a real wire, so
 * tests catch anything that is not serializable or that relies on synchronous delivery.
 */
export class MemoryHub {
  private rooms = new Map<string, Set<MemoryTransport>>();
  /** Every envelope that crossed the wire, for assertions about what an eavesdropper sees. */
  readonly log: Envelope[] = [];

  transport(): MemoryTransport {
    return new MemoryTransport(this);
  }

  join(room: string, t: MemoryTransport): void {
    const members = this.rooms.get(room) ?? new Set<MemoryTransport>();
    members.add(t);
    this.rooms.set(room, members);
    this.syncPresence(room);
  }

  leave(room: string, t: MemoryTransport): void {
    const members = this.rooms.get(room);
    if (!members?.delete(t)) return;
    this.syncPresence(room);
  }

  broadcast(room: string, sender: MemoryTransport, msg: Envelope): void {
    const wire = JSON.stringify(msg);
    const parsedForLog = parseEnvelope(JSON.parse(wire));
    if (parsedForLog) this.log.push(parsedForLog);
    for (const member of this.rooms.get(room) ?? []) {
      if (member === sender) continue;
      queueMicrotask(() => {
        const parsed = parseEnvelope(JSON.parse(wire));
        if (parsed) member.deliver(parsed);
      });
    }
  }

  private syncPresence(room: string): void {
    const members = [...(this.rooms.get(room) ?? [])];
    const ids = members.map((m) => m.selfId).sort();
    for (const member of members) queueMicrotask(() => member.deliverPresence(ids));
  }
}

export class MemoryTransport implements Transport {
  readonly kind = 'memory' as const;
  selfId = '';
  private room: string | null = null;
  private readonly messages = new Emitter<Envelope>();
  private readonly presence = new Emitter<string[]>();

  constructor(private readonly hub: MemoryHub) {}

  connect(roomCode: string, selfId: string): Promise<void> {
    this.disconnect();
    this.room = roomCode;
    this.selfId = selfId;
    this.hub.join(roomCode, this);
    return Promise.resolve();
  }

  send(msg: Envelope): void {
    if (this.room !== null) this.hub.broadcast(this.room, this, msg);
  }

  onMessage(cb: (msg: Envelope) => void): Unsubscribe {
    return this.messages.on(cb);
  }

  onPresence(cb: (onlineIds: string[]) => void): Unsubscribe {
    return this.presence.on(cb);
  }

  disconnect(): void {
    if (this.room === null) return;
    const room = this.room;
    this.room = null;
    this.hub.leave(room, this);
  }

  deliver(msg: Envelope): void {
    if (this.room !== null) this.messages.emit(msg);
  }

  deliverPresence(ids: string[]): void {
    if (this.room !== null) this.presence.emit(ids);
  }
}
