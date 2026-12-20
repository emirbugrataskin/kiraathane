import { useId } from 'react';
import { useDrink } from '../ui/drinkCore';
import { CayPulu } from './art';

/** The money's drawing: a çay pulu, a cup of telve seen from above, or a roasted coffee bean. */
export function ParaIcon({ size = 24, className }: { size?: number; className?: string }) {
  const drink = useDrink();
  if (drink === 'kahve') return <TelveArt size={size} className={className} />;
  if (drink === 'filtre') return <CekirdekArt size={size} className={className} />;
  return <CayPulu size={size} className={className} />;
}

/**
 * Telve: a Türk kahvesi fincanı seen from above once it is drunk, the grounds settled into a
 * little bird the way a falcı would read it.
 */
export function TelveArt({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={className}>
      <g transform="rotate(-8 32 32)">
        <path d="M51 26c7-1 9 4 8 8s-5 6-9 5" fill="none" stroke="#2a1712" strokeWidth="4.4" strokeLinecap="round" />
        <path d="M51 26c7-1 9 4 8 8s-5 6-9 5" fill="none" stroke="#fffaf0" strokeWidth="2" strokeLinecap="round" />
        <circle cx="30" cy="32" r="25" fill="#fffaf0" stroke="#2a1712" strokeWidth="2.6" />
        <circle cx="30" cy="32" r="21.2" fill="none" stroke="#c8733a" strokeWidth="2.2" />
        <circle cx="30" cy="32" r="17.6" fill="#3b2219" />
        <path d="M17 33c4-1 6-5 10-5s6 3 9 2 5-5 8-4c-2 3-4 7-8 8s-6-1-9 0-6 3-10-1z" fill="#8a5a3c" opacity=".9" />
        <path d="M22 26c3-2 5-2 7 0M34 39c2 1 4 1 6-1" fill="none" stroke="#6b4430" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="24" cy="22.5" rx="5" ry="2.2" fill="#fff" opacity=".25" transform="rotate(-30 24 22.5)" />
      </g>
    </svg>
  );
}

/** Çekirdek: one roasted coffee bean with its S-shaped crease and a bit of oily shine. */
export function CekirdekArt({ size = 24, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={className}>
      <defs>
        <radialGradient id={`bean-${id}`} cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="#9a5a32" />
          <stop offset=".55" stopColor="#6b3a1f" />
          <stop offset="1" stopColor="#3e2113" />
        </radialGradient>
      </defs>
      <g transform="rotate(-28 32 32)">
        <ellipse cx="32" cy="32" rx="17" ry="25" fill={`url(#bean-${id})`} stroke="#2a1712" strokeWidth="2.6" />
        <path d="M32 8c-7 8 6 16 0 24s7 16 0 24" fill="none" stroke="#2a1712" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M33.5 9c-6 8 6 16 0 23" fill="none" stroke="#b9774a" strokeWidth="1.1" strokeLinecap="round" opacity=".7" />
        <ellipse cx="24" cy="20" rx="3.2" ry="7" fill="#fff" opacity=".28" />
      </g>
    </svg>
  );
}
