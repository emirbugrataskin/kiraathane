import { useEffect } from 'react';
import { useRoomStore, type Notice } from '../app/roomStore';
import { IconX } from './icons';

function NoticeItem({ notice }: { notice: Notice }) {
  const dismiss = useRoomStore((s) => s.dismiss);
  useEffect(() => {
    const timer = setTimeout(() => dismiss(notice.id), 8000);
    return () => clearTimeout(timer);
  }, [notice.id, dismiss]);
  return (
    <div className="ground-inverse flex animate-enter items-start gap-3 rounded-md px-4 py-3 text-body shadow-[0_8px_24px_rgb(0_0_0/0.25)]">
      <p className="min-w-0 flex-1">{notice.text}</p>
      <button type="button" aria-label="Kapat" onClick={() => dismiss(notice.id)} className="-m-1 rounded-sm p-1">
        <IconX />
      </button>
    </div>
  );
}

/** Short messages for the person at this screen (for example why a game could not start). */
export function Notices() {
  const notices = useRoomStore((s) => s.notices);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-20 flex flex-col items-center gap-2 px-6">
      {notices.map((n) => (
        <div key={n.id} className="pointer-events-auto w-full max-w-[560px]">
          <NoticeItem notice={n} />
        </div>
      ))}
    </div>
  );
}
