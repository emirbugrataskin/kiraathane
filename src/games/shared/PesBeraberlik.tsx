import { useState } from 'react';

/** Under a board: give up (asked twice), and offer, accept or turn down a draw. */
export function PesBeraberlik({ offer, me, rival, onPes, onDraw }: { offer: string | null; me: string; rival: string; onPes(): void; onDraw(accept: boolean): void }) {
  const [asking, setAsking] = useState(false);
  if (offer !== null && offer !== me) {
    return (
      <div className="btn-row justify-center" role="status">
        <span className="font-medium">{rival} beraberlik teklif etti.</span>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => onDraw(true)}>
          Kabul et
        </button>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => onDraw(false)}>
          Oynayalım
        </button>
      </div>
    );
  }
  if (asking) {
    return (
      <div className="btn-row justify-center">
        <span className="font-medium">Oyunu bırakıyor musun?</span>
        <button type="button" className="btn btn--secondary btn--sm" onClick={onPes}>
          Evet, pes
        </button>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setAsking(false)}>
          Vazgeç
        </button>
      </div>
    );
  }
  return (
    <div className="btn-row justify-center">
      <button type="button" className="btn btn--secondary btn--sm" onClick={() => setAsking(true)}>
        Pes et
      </button>
      <button type="button" className="btn btn--secondary btn--sm" disabled={offer === me} onClick={() => onDraw(true)}>
        {offer === me ? 'Beraberlik teklif edildi' : 'Beraberlik teklif et'}
      </button>
    </div>
  );
}

/** Only giving up, for games without a draw. */
export function PesDugmesi({ onPes }: { onPes(): void }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="btn-row justify-center">
      {asking ? <span className="font-medium">Oyunu bırakıyor musun?</span> : null}
      <button type="button" className="btn btn--secondary btn--sm" onClick={() => (asking ? onPes() : setAsking(true))}>
        {asking ? 'Evet, pes' : 'Pes et'}
      </button>
      {asking ? (
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setAsking(false)}>
          Vazgeç
        </button>
      ) : null}
    </div>
  );
}
