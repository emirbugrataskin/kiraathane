import { useEffect, useRef, useState } from 'react';
import { playCay } from '../app/sound';
import type { CayEvent } from '../room/types';
import { DrinkCup } from './cups';
import { useDrink } from './drinkCore';
import { useDrinkCopy } from './drinkCopy';

interface Drop {
  key: string;
  left: number;
  delay: number;
  size: number;
  spin: number;
}

const DROPS = 22;

function makeDrops(n: number): Drop[] {
  // Deterministic scatter from the call number: the same shower on every screen, no Math.random.
  return Array.from({ length: DROPS }, (_, i) => {
    const a = Math.sin((n + 1) * 97.13 + i * 12.9898) * 43758.5453;
    const b = Math.sin((n + 1) * 31.7 + i * 78.233) * 12345.678;
    const fa = a - Math.floor(a);
    const fb = b - Math.floor(b);
    return { key: `${n}-${i}`, left: fa * 100, delay: fb * 0.9, size: 22 + Math.round(fb * 18), spin: Math.round(fa * 240 - 120) };
  });
}

/**
 * "Çaycııı!": a short shower of cups on everyone's screen (each screen rains its own drink), with a spoon-on-glass
 * sound if sound is on. Calls made before this screen opened are not replayed.
 */
export function CayRain({ cay, callerName }: { cay: CayEvent | null; callerName: string | null }) {
  const seen = useRef<number | null>(null);
  const [shower, setShower] = useState<{ n: number; drops: Drop[]; by: string | null } | null>(null);
  const n = cay?.n ?? 0;
  const drink = useDrink();
  const copy = useDrinkCopy();

  useEffect(() => {
    if (seen.current === null) {
      seen.current = n;
      return;
    }
    if (n <= seen.current) return;
    seen.current = n;
    playCay();
    const start = setTimeout(() => setShower({ n, drops: makeDrops(n), by: callerName }), 0);
    const end = setTimeout(() => setShower((s) => (s?.n === n ? null : s)), 3600);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [n, callerName]);

  if (!shower) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-hidden="true">
      {shower.drops.map((d) => (
        <span
          key={d.key}
          className="absolute top-0 animate-fall text-ink"
          style={{ left: `${d.left}%`, width: d.size + 8, animationDelay: `${d.delay}s`, ['--spin' as string]: `${d.spin}deg` }}
        >
          <DrinkCup drink={drink} />
        </span>
      ))}
      {shower.by ? (
        <p className="absolute inset-x-0 bottom-24 flex justify-center">
          <span className="ground-inverse animate-pop rounded-full px-6 py-3 font-display text-h3">{shower.by}: {copy.call}</span>
        </p>
      ) : null}
    </div>
  );
}
