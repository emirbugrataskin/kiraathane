import { randomRoomCode } from '../lib/id';
import { createTransport } from '../net';

export interface ConnectionResult {
  ok: boolean;
  /** Round trip of one message between two connections, in milliseconds. */
  latencyMs: number | null;
  message: string;
}

/**
 * Open two connections on a throwaway channel and pass one message between them. This is the
 * exact path a game uses, so if it works here, a table will work too.
 */
export async function checkConnection(timeoutMs = 10_000): Promise<ConnectionResult> {
  const a = createTransport();
  const b = createTransport();
  const room = `TEST${randomRoomCode()}`;
  try {
    await Promise.all([a.connect(room, 'check-a'), b.connect(room, 'check-b')]);
    const started = performance.now();
    const latencyMs = await new Promise<number>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Mesaj karşı tarafa ulaşmadı (zaman aşımı).')), timeoutMs);
      b.onMessage((msg) => {
        if (msg.t !== 'action' || msg.from !== 'check-a') return;
        clearTimeout(timer);
        resolve(Math.round(performance.now() - started));
      });
      // Presence tells us the other side has really joined; then send, and retry once a second.
      const send = () => a.send({ t: 'action', from: 'check-a', seq: Date.now(), action: { k: 'cay' } });
      a.onPresence((ids) => {
        if (ids.includes('check-b')) send();
      });
      const retry = setInterval(send, 1000);
      setTimeout(() => clearInterval(retry), timeoutMs);
      send();
    });
    return { ok: true, latencyMs, message: `Bağlantı çalışıyor: mesaj ${latencyMs} ms’de ulaştı.` };
  } catch (err) {
    return { ok: false, latencyMs: null, message: err instanceof Error ? err.message : 'Bağlantı kurulamadı.' };
  } finally {
    a.disconnect();
    b.disconnect();
  }
}
