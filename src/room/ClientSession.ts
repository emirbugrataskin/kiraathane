import { decryptJson, deriveSharedKey, encryptJson, importVerifyKey, keyFingerprint, keyHint, verifyText } from '../net/crypto';
import { isRecord } from '../lib/storage';
import { cleanLine } from '../lib/text';
import { parseSnapshotBody, type Envelope, type PlayerId } from '../net/protocol';
import type { Transport } from '../net/transport';
import { NO_COLOR_PREFERENCE } from './colors';
import type { Identity } from './identity';
import { MAX_NAME_LENGTH, parsePublicRoomState, type PublicRoomState, type RoomApi, type RoomStatus, type RoomView, type WireAction } from './types';

export interface ClientSessionOptions {
  code: string;
  identity: Identity;
  /** `stage` is the read-only Kıraathane TV: it gets snapshots but never private data. */
  role: 'player' | 'stage';
  transport: Transport;
  onView(view: RoomView): void;
  now?: () => number;
  /** How often to repeat the hello while the host has not acknowledged us. */
  helloRetryMs?: number;
  /** The host key hint from the join link (`?k=`); without it the first signed host is trusted. */
  hostKeyHint?: string;
}

/**
 * A player's (or the TV's) connection to a table. It never decides anything: it announces
 * itself, sends actions, and renders whatever the host publishes.
 */
export class ClientSession {
  private readonly code: string;
  private identity: Identity;
  private readonly role: 'player' | 'stage';
  private readonly transport: Transport;
  private readonly onView: (view: RoomView) => void;
  private readonly now: () => number;
  private readonly helloRetryMs: number;

  private status: RoomStatus = 'connecting';
  private error: string | null = null;
  private disposed = false;

  private hostId: PlayerId | null = null;
  /** The host's signing key, pinned from the first validly signed snapshot. */
  private hostSign: { fp: string; key: CryptoKey } | null = null;
  /** From the join link: the start of the host's signing key (see keyHint). */
  private readonly hostKeyHint: string | undefined;
  private renameSent = false;
  private pub: PublicRoomState | null = null;
  private pubRev = -1;
  private priv: unknown = null;
  private privRev = -1;
  /** A private view that arrived before the snapshot it belongs to. */
  private pendingPriv: { rev: number; value: unknown } | null = null;
  /** A private message that arrived before we knew the host's public key. */
  private earlyPrivate: Extract<Envelope, { t: 'private' }> | null = null;

  private onlineIds: string[] = [];
  private clockOffset: number | null = null;
  private seq = 0;
  private sharedKey: { hostKey: string; key: Promise<CryptoKey> } | null = null;
  private queue: Promise<void> = Promise.resolve();
  private outbox: Promise<void> = Promise.resolve();
  private retryTimer: ReturnType<typeof setInterval> | null = null;
  private unsubscribe: (() => void)[] = [];

  constructor(options: ClientSessionOptions) {
    this.code = options.code;
    this.identity = options.identity;
    this.role = options.role;
    this.transport = options.transport;
    this.onView = options.onView;
    this.now = options.now ?? Date.now;
    this.helloRetryMs = options.helloRetryMs ?? 2000;
    this.hostKeyHint = options.hostKeyHint;
  }

  readonly api: RoomApi = {
    dispatchGame: (action) => {
      const game = this.pub?.game;
      if (this.role !== 'player' || !game) return;
      this.sendAction({ k: 'game', gameId: game.id, a: action });
    },
    cay: () => {
      if (this.role === 'player') this.sendAction({ k: 'cay' });
    },
    ikram: (to, item) => {
      if (this.role === 'player') this.sendAction({ k: 'ikram', to, item });
    },
    vote: (gameId) => {
      if (this.role === 'player') this.sendAction({ k: 'oy', gameId });
    },
    drink: (drink) => {
      if (this.role === 'player') this.sendAction({ k: 'icecek', drink });
    },
    masa: (action) => {
      if (this.role === 'player') this.sendAction(action);
    },
    rename: (name) => {
      const clean = cleanLine(name, MAX_NAME_LENGTH);
      if (this.role !== 'player' || clean === '' || clean === this.identity.name) return;
      // A hello with the new name, proven with our key: the host renames the seat it already knows.
      this.identity = { ...this.identity, name: clean };
      this.renameSent = false;
      this.sendHello();
    },
    host: null,
  };

  async start(): Promise<void> {
    this.emitView();
    this.unsubscribe.push(
      this.transport.onMessage((msg) => this.enqueue(() => this.handle(msg))),
      this.transport.onPresence((ids) => {
        this.onlineIds = ids;
        this.emitView();
      }),
    );
    try {
      await this.transport.connect(this.code, this.identity.id);
    } catch (err) {
      if (this.disposed) return;
      this.status = 'error';
      this.error = err instanceof Error ? err.message : 'Bağlantı kurulamadı.';
      this.emitView();
      return;
    }
    if (this.disposed) return;

    this.status = 'searching';
    this.emitView();
    this.sendHello();
    this.retryTimer = setInterval(() => {
      if (this.needsHello()) this.sendHello();
    }, this.helloRetryMs);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.retryTimer !== null) clearInterval(this.retryTimer);
    for (const off of this.unsubscribe) off();
    this.transport.disconnect();
  }

  /** Resolves once every message received so far has been processed (used by tests). */
  idle(): Promise<void> {
    return this.queue.then(() => this.outbox);
  }

  // ---------------------------------------------------------------------------------------------

  private enqueue(job: () => void | Promise<void>): void {
    this.queue = this.queue.then(async () => {
      if (this.disposed) return;
      try {
        await job();
      } catch (err) {
        console.error('[kiraathane] client session job failed', err);
      }
    });
  }

  private sendHello(): void {
    const hello = {
      t: 'hello' as const,
      from: this.identity.id,
      name: this.identity.name,
      color: NO_COLOR_PREFERENCE,
      pubKey: this.identity.publicJwk,
      role: this.role,
    };
    const hostPubKey = this.pub?.hostPubKey;
    if (this.role !== 'player' || !hostPubKey) {
      this.transport.send(hello);
      return;
    }
    // Once we know the host, prove the hello is ours: only then may it rename our seat.
    this.outbox = this.outbox
      .then(async () => {
        const proof = await encryptJson(await this.keyWithHost(hostPubKey), { n: this.identity.name, c: this.code });
        if (!this.disposed) this.transport.send({ ...hello, proof });
      })
      .catch(() => {
        if (!this.disposed) this.transport.send(hello);
      });
  }

  /** The host does not know us yet, or a private message for us got lost on the way. */
  private needsHello(): boolean {
    const pub = this.pub;
    if (!pub) return true;
    if (this.role === 'stage') return false;
    const me = this.identity.id;
    if (pub.kicked.includes(me)) return false;
    if (!pub.players.some((p) => p.id === me)) return true;
    const expected = pub.privRevs[me] ?? 0;
    return expected > this.privRev && expected > (this.pendingPriv?.rev ?? -1);
  }

  private handle(msg: Envelope): void | Promise<void> {
    if (msg.t === 'snapshot') return this.onSnapshot(msg);
    if (msg.t === 'private') return this.onPrivate(msg);
  }

  private async onSnapshot(msg: Extract<Envelope, { t: 'snapshot' }>): Promise<void> {
    // The first host we hear on this code is the host; later impostors are ignored.
    if (this.hostId !== null && msg.from !== this.hostId) return;
    const body = parseSnapshotBody(msg.body);
    if (!body) return;
    const pub = parsePublicRoomState(body.public);
    if (!pub || pub.code !== this.code || pub.hostId !== msg.from) return;

    // Anyone on the channel can write `from: <host>`; only the host can sign. The first valid
    // signature pins the key, after which a snapshot signed with any other key is dropped.
    // Opened from the table's own link or QR: only the host whose key matches the link's hint.
    if (this.hostKeyHint && keyHint(pub.hostSignKey) !== this.hostKeyHint) return;
    const fp = keyFingerprint(pub.hostSignKey);
    if (this.hostSign && this.hostSign.fp !== fp) return;
    let key = this.hostSign?.key;
    if (!key) {
      try {
        key = await importVerifyKey(pub.hostSignKey);
      } catch {
        return;
      }
    }
    if (!(await verifyText(key, msg.body, msg.sig))) return;
    if (!this.hostSign) this.hostSign = { fp, key };
    this.hostId = msg.from;
    const rev = body.rev;
    const hostNow = body.hostNow;

    // A message can only arrive late, never early, so the largest offset seen is the best estimate.
    const measured = hostNow - this.now();
    this.clockOffset = this.clockOffset === null ? measured : Math.max(this.clockOffset, measured);

    if (rev < this.pubRev) return;
    if (rev > this.pubRev) {
      this.pub = pub;
      this.pubRev = rev;
    }

    if (this.pendingPriv && this.pendingPriv.rev <= this.pubRev) {
      this.priv = this.pendingPriv.value;
      this.privRev = this.pendingPriv.rev;
      this.pendingPriv = null;
    }
    // The snapshot is sent before the private views of the same revision (those are encrypted
    // first), so the news that the game is over gets here ahead of the emptied private view.
    if (!this.pub?.game) this.priv = null;

    const me = this.identity.id;
    if (pub.kicked.includes(me)) this.status = 'kicked';
    else if (this.role === 'stage' || pub.players.some((p) => p.id === me)) this.status = 'joined';
    else this.status = 'searching';
    this.emitView();

    // Seated under another name (we renamed ourselves): the first hello could not prove our key
    // yet, now that we know the host it can. Once per session is enough.
    const seat = pub.players.find((p) => p.id === me);
    if (seat && this.role === 'player' && !this.renameSent && seat.name !== this.identity.name.trim()) {
      this.renameSent = true;
      this.sendHello();
    }

    const early = this.earlyPrivate;
    if (early) {
      this.earlyPrivate = null;
      return this.onPrivate(early);
    }
  }

  private async onPrivate(msg: Extract<Envelope, { t: 'private' }>): Promise<void> {
    if (this.role !== 'player' || msg.to !== this.identity.id) return;
    if (this.hostId !== null && msg.from !== this.hostId) return;
    if (!this.pub) {
      this.earlyPrivate = msg;
      return;
    }
    if (msg.rev <= this.privRev) return;

    let value: unknown;
    try {
      // The revision is inside the ciphertext too: an old private cannot pose as a newer one.
      const body = await decryptJson(await this.keyWithHost(this.pub.hostPubKey), { iv: msg.iv, data: msg.data });
      if (!isRecord(body) || body.r !== msg.rev) return;
      value = body.v;
    } catch {
      return;
    }
    if (msg.rev <= this.privRev) return;

    if (msg.rev <= this.pubRev) {
      // A private view only means something inside a game; one that arrives late stays out.
      this.priv = this.pub.game ? value : null;
      this.privRev = msg.rev;
      this.emitView();
    } else if (!this.pendingPriv || msg.rev > this.pendingPriv.rev) {
      // Hold it back until the matching snapshot arrives, so the two never disagree on screen.
      this.pendingPriv = { rev: msg.rev, value };
    }
  }

  private sendAction(action: WireAction): void {
    // Time-based, so the numbering keeps increasing across page reloads.
    this.seq = Math.max(this.seq + 1, this.now());
    const seq = this.seq;
    const from = this.identity.id;

    // Always encrypted: that is how the host knows the action is really ours (see protocol.ts).
    const hostPubKey = this.pub?.hostPubKey;
    if (!hostPubKey) return;
    // Chained so actions leave in the order they were made, even though encryption is async.
    this.outbox = this.outbox
      .then(async () => {
        const enc = await encryptJson(await this.keyWithHost(hostPubKey), { s: seq, a: action });
        if (!this.disposed) this.transport.send({ t: 'action', from, seq, enc });
      })
      .catch((err: unknown) => {
        console.error('[kiraathane] could not send action', err);
      });
  }

  private keyWithHost(hostPubKey: JsonWebKey): Promise<CryptoKey> {
    const hostKey = `${hostPubKey.x ?? ''}.${hostPubKey.y ?? ''}`;
    if (this.sharedKey?.hostKey !== hostKey) {
      this.sharedKey = { hostKey, key: deriveSharedKey(this.identity.privateJwk, hostPubKey) };
    }
    return this.sharedKey.key;
  }

  private emitView(): void {
    if (this.disposed) return;
    this.onView({
      status: this.status,
      error: this.error,
      code: this.code,
      me: this.identity.id,
      role: this.role,
      transport: this.transport.kind,
      pub: this.pub,
      priv: this.priv,
      hostOnline: this.hostId !== null && this.onlineIds.includes(this.hostId),
      clockOffset: this.clockOffset ?? 0,
    });
  }
}
