import { kartAdi, rankOf, rankText, turOf, type Tur } from './kartlar';

const SHAPES: Record<Tur, string> = {
  kupa: 'M0 9C-12 0-9-9-4.500-9-1.500-9 0-6 0-4.500 0-6 1.500-9 4.500-9 9-9 12 0 0 9z',
  karo: 'M0-10 7.500 0 0 10-7.500 0z',
  maca: 'M0-10C12-1 9 6 4.500 6 2.500 6 1.200 5 .8 3.500L2.500 10h-5L-.8 3.500C-1.200 5-2.500 6-4.500 6-9 6-12-1 0-10z',
  sinek: 'M0-10a4.500 4.500 0 0 1 3.700 7A4.600 4.600 0 1 1 1 3.800L2.500 10h-5L-1 3.800A4.600 4.600 0 1 1-3.700-3 4.500 4.500 0 0 1 0-10z',
};

/** A playing card, 60 by 86, drawn like the rest of the table: ink outline, flat colours. */
export function KartG({ card }: { card: number | null }) {
  if (card === null) {
    return (
      <g className="kart-arka">
        <rect x="1.500" y="1.500" width="57" height="83" rx="8" className="kart__zemin" />
        <rect x="7" y="7" width="46" height="72" rx="4" className="kart-arka__ic" />
        <path className="kart-arka__desen" d="M7 25 25 7M7 43 43 7M7 61 53 15M7 79 53 33M25 79l28-28M43 79l10-10M53 25 35 7M53 43 17 7M53 61 7 15M53 79 7 33M35 79 7 51M17 79 7 69" />
        <circle cx="30" cy="43" r="11" className="kart-arka__tabak" />
        <circle cx="30" cy="43" r="6" className="kart-arka__cay" />
      </g>
    );
  }
  const tur = turOf(card);
  const face = rankOf(card) > 10;
  return (
    <g className={`kart-on kart-on--${tur === 'kupa' || tur === 'karo' ? 'al' : 'kara'}`}>
      <rect x="1.500" y="1.500" width="57" height="83" rx="8" className="kart__zemin" />
      <text x="6" y="22" className="kart__sayi">
        {rankText(card)}
      </text>
      <path d={SHAPES[tur]} transform="translate(14 33) scale(.72)" />
      {face ? <rect x="24" y="37" width="29" height="41" rx="5" className="kart__resim" /> : null}
      <path d={SHAPES[tur]} transform={face ? 'translate(38.500 62) scale(1.150)' : 'translate(36 58) scale(1.900)'} />
      {face ? <path className="kart__tac" d={rankOf(card) === 11 ? 'M31 46h15l-2-5H33z' : rankOf(card) === 12 ? 'M31 47l-1-7 5 3 3.500-5 3.500 5 5-3-1 7z' : 'M30 47l-1-9 5 4 4.500-7 4.500 7 5-4-1 9z'} /> : null}
    </g>
  );
}

export function Kart({ card, className = '' }: { card: number | null; className?: string }) {
  return (
    <svg viewBox="0 0 60 86" className={`kart ${className}`} role="img" aria-label={card === null ? 'Kapalı kâğıt' : kartAdi(card)}>
      <KartG card={card} />
    </svg>
  );
}

/** A suit's sign on its own. */
export function TurIsareti({ tur, size }: { tur: Tur; size: number }) {
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden="true" className="shrink-0">
      <path d={SHAPES[tur]} fill={tur === 'kupa' || tur === 'karo' ? '#d1252c' : 'var(--masa-ink)'} />
    </svg>
  );
}
