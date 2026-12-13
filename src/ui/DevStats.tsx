import { useRoomStore } from '../app/roomStore';

/** Development-only message counter (PLAN 4.9), to keep an eye on the realtime rate limit. */
export function DevStats() {
  const stats = useRoomStore((s) => s.stats);
  const transport = useRoomStore((s) => s.view?.transport);
  if (!import.meta.env.DEV || !stats) return null;
  return (
    <div className="num pointer-events-none fixed bottom-2 left-2 z-20 rounded-sm bg-surface px-2 py-1 text-label text-muted">
      {transport} · giden {stats.sent} · gelen {stats.received} · {stats.sentPerSecond}/sn · tepe {stats.peakPerSecond}/sn · en büyük{' '}
      {(stats.maxBytes / 1024).toFixed(1)} KB
    </div>
  );
}
