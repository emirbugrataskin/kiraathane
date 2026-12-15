import { useState } from 'react';
import { IconQr, IconX } from '../../ui/icons';
import { QrCode } from '../../ui/QrCode';
import { joinUrl } from './shared';

/** The table's QR code for teammates on a phone: scan it and the seat opens. */
export function QrJoinPanel({ code, size = 220 }: { code: string; size?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="ground-inverse animate-pop rounded-lg p-3">
        <QrCode value={joinUrl(code)} size={size} label={`${code} masasına katılma bağlantısının QR kodu`} />
      </div>
      <div className="flex max-w-[28ch] flex-col gap-2">
        <p className="font-medium">Telefonla katıl</p>
        <p className="text-small text-muted">Kamerayı koda tut, açılan bağlantıda adını yaz ve masaya otur.</p>
      </div>
    </div>
  );
}

/** A quiet button in the lobby that unfolds the QR code under the share buttons. */
export function QrJoinToggle({ code }: { code: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn--secondary btn--sm" aria-expanded={open} aria-controls="lobby-qr" onClick={() => setOpen(!open)}>
        {open ? <IconX /> : <IconQr />}
        {open ? 'QR kodu kapat' : 'QR kodla katıl'}
      </button>
      {open ? (
        <div id="lobby-qr" className="w-full animate-enter">
          <QrJoinPanel code={code} />
        </div>
      ) : null}
    </>
  );
}
