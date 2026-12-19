import { useEffect, useState } from 'react';
import { IconCheck, IconCopy } from '../../ui/icons';
import { joinUrl } from './shared';

/** Copies the join link; confirms in place for two seconds. */
export function CopyLinkButton({ code, signKey, small = false }: { code: string; signKey?: JsonWebKey; small?: boolean }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl(code, signKey));
      setCopied(true);
    } catch {
      window.prompt('Bağlantıyı kopyala:', joinUrl(code, signKey));
    }
  };

  return (
    <button type="button" className={`btn btn--secondary ${small ? 'btn--sm' : ''}`} onClick={() => void copy()}>
      {copied ? <IconCheck /> : <IconCopy />}
      <span role="status">{copied ? 'Bağlantı kopyalandı' : 'Bağlantıyı kopyala'}</span>
    </button>
  );
}
