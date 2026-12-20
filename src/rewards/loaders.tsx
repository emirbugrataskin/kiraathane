import { useDrink } from '../ui/drinkCore';
import { TabakLoader } from './art';

/**
 * Loaders for each drink's world: çay's saucer turns, Türk kahvesi's cezve foams up and settles,
 * filtre's V60 lets a drop fall and the coffee below rings out. Under reduced motion each one is a
 * still drawing (rules in index.css).
 */
export function DrinkLoader({ size = 112, className }: { size?: number; className?: string }) {
  const drink = useDrink();
  if (drink === 'kahve') return <KahveLoader size={size} className={className} />;
  if (drink === 'filtre') return <FiltreLoader size={size} className={className} />;
  return <TabakLoader size={size} className={className} />;
}

/** A copper cezve on a bed of sand: the foam swells over the lip, then sinks back, over and over. */
export function KahveLoader({ size = 112, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true" focusable="false" className={`kahve-loader ${className ?? ''}`}>
      <ellipse cx="54" cy="104" rx="40" ry="7" fill="#e9c98f" />
      <path d="M22 104q8-5 16 0t16 0 16 0 16 0" stroke="#c9a46a" strokeWidth="2" strokeLinecap="round" />
      <g className="kl-steam" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity=".55">
        <path d="M44 30c-3-4 3-7 0-11" />
        <path d="M56 27c-3-4 3-7 0-11" className="kl-steam--2" />
        <path d="M68 30c-3-4 3-7 0-11" className="kl-steam--3" />
      </g>
      <g className="kl-foam">
        <path d="M34 50q0-12 22-12t22 12z" fill="#f3e3cf" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="46" cy="44" r="2.2" fill="#e3c9a6" />
        <circle cx="62" cy="42" r="1.6" fill="#e3c9a6" />
        <circle cx="68" cy="46" r="1.2" fill="#e3c9a6" />
      </g>
      <path d="M78 66l34-10" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
      <path d="M78 66l34-10" stroke="#8a4b22" strokeWidth="4.6" strokeLinecap="round" />
      <path d="M30 50h52l-3 6c-3 6 6 14 6 28 0 10-8 16-29 16s-29-6-29-16c0-14 9-22 6-28z" fill="#c8733a" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M33 62c10 3 36 3 46 0" stroke="#e5a06a" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M38 74c-2 8-1 14 3 18" stroke="#f0b98a" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      <ellipse cx="56" cy="50" rx="26" ry="3.4" fill="#d98a50" stroke="currentColor" strokeWidth="2.6" />
    </svg>
  );
}

/** A V60 on a glass server: one drop at a time falls from the cone, and a ring spreads where it lands. */
export function FiltreLoader({ size = 112, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true" focusable="false" className={`filtre-loader ${className ?? ''}`}>
      <path d="M26 20h68l-24 32H50z" fill="#fffaf0" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M44 24l11 24M60 24v24M76 24l-11 24" stroke="#e4dccb" strokeWidth="2" strokeLinecap="round" />
      <path d="M22 20h76" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      <path d="M94 24q10 4 4 14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <rect x="52" y="52" width="16" height="5" rx="1.5" fill="#fffaf0" stroke="currentColor" strokeWidth="2.6" />
      <path className="fl-drop" d="M60 62c-2 3-3 5-3 6.5a3 3 0 0 0 6 0c0-1.5-1-3.5-3-6.5z" fill="#5a2f17" />
      <path d="M34 60h52v32c0 9-6 14-15 14H49c-9 0-15-5-15-14z" fill="#fffaf0" fillOpacity=".55" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M36.5 82h47v10c0 7-5 11.5-12.5 11.5H49c-7.5 0-12.5-4.5-12.5-11.5z" fill="#5a2f17" />
      <ellipse cx="60" cy="82" rx="23.5" ry="3" fill="#8a5232" />
      <ellipse className="fl-ring" cx="60" cy="82" rx="6" ry="1.2" stroke="#d9b58a" strokeWidth="1.4" />
      <ellipse className="fl-ring fl-ring--2" cx="60" cy="82" rx="6" ry="1.2" stroke="#d9b58a" strokeWidth="1.2" />
      <path d="M40 66v14" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}
