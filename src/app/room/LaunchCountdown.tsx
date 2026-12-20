import { useEffect, useMemo } from 'react';
import type { Clock } from '../../games/types';
import { Mascot } from '../../ui/Mascot';
import { DrinkCup } from '../../ui/cups';
import { useDrink } from '../../ui/drinkCore';
import { useDrinkCopy } from '../../ui/drinkCopy';
import { OkeyTile } from '../../ui/okey';
import type { OkeyTone } from '../../ui/okeyTone';
import { useNow } from '../clock';
import { playBeat, playGo } from '../sound';

const TONES: Record<number, OkeyTone> = { 3: 'red', 2: 'blue', 1: 'black' };
const LINES: Record<number, string> = { 1: 'Dikkat!', 0: 'Hadi bakalım!' };

/** Which beat we are on: 3, 2, 1, then 0 for the last second ("Başla!"). */
function beatOf(left: number): number {
  if (left > 3000) return 3;
  if (left > 2000) return 2;
  if (left > 1000) return 1;
  return 0;
}

/** A small tea glass that fills when its beat has passed. */
function BeatGlass({ full, i }: { full: boolean; i: number }) {
  const drink = useDrink();
  if (drink !== 'cay') {
    return (
      <span className={`launch__glass launch__cup ${full ? 'launch__glass--full launch__cup--full' : ''}`} style={{ animationDelay: `${i * 60}ms` }} aria-hidden="true">
        <DrinkCup drink={drink} />
      </span>
    );
  }
  return (
    <svg className={`launch__glass ${full ? 'launch__glass--full' : ''}`} viewBox="0 0 32 40" width="34" height="42" aria-hidden="true" style={{ animationDelay: `${i * 60}ms` }}>
      <ellipse cx="16" cy="37" rx="14" ry="3" fill="#fff" stroke="var(--color-edge)" strokeWidth="1.6" />
      <path
        className="launch__tea"
        d="M10.2 17.5h11.6c-.5 2.3-2 3.7-2 6.3 0 3.4 3 4.8 3 8.7a2 2 0 0 1-2 2h-9.6a2 2 0 0 1-2-2c0-3.9 3-5.3 3-8.7 0-2.6-1.5-4-2-6.3z"
        fill="#a3121f"
      />
      <path
        d="M9 13h14c0 5-3 6.5-3 10.8 0 3.7 3.2 5 3.2 9a2.7 2.7 0 0 1-2.7 2.7h-9A2.7 2.7 0 0 1 8.8 32.8c0-4 3.2-5.3 3.2-9C12 19.5 9 18 9 13z"
        fill="none"
        stroke="var(--color-edge)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Before a game opens: the whole screen turns into the çay ocağı for four seconds. Bardak Bey
 * counts on his finger, a big okey tile slams down with 3, 2, 1, a tea glass fills on every beat,
 * and "Başla!" stamps in as the game's clock starts. Shown on every phone and on the TV.
 */
export function LaunchCountdown({ launchAt, clockOffset, title, large = false }: { launchAt: number; clockOffset: number; title: string; large?: boolean }) {
  const clock = useMemo<Clock>(() => ({ now: () => Date.now() + clockOffset }), [clockOffset]);
  const now = useNow(clock, 100);
  const left = launchAt - now;
  const beat = beatOf(left);
  const copy = useDrinkCopy();

  useEffect(() => {
    if (left < -400) return;
    if (beat === 0) playGo();
    else playBeat();
    // Only on a new beat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat]);

  // A late snapshot can arrive after the countdown is over: then just let the game show.
  if (left < -800) return null;

  return (
    <div className={`launch ${large ? 'launch--large' : ''}`} role="dialog" aria-modal="true" aria-labelledby="launch-title">
      <div className="launch__inner">
        <div className="launch__card">
          <span className="text-small text-muted">Sıradaki oyun</span>
          <h1 id="launch-title" className="launch__title">
            {title}
          </h1>
        </div>
        <div className="launch__stage">
          <div className="launch__host">
            <span key={`b${beat}`} className="bubble launch__bubble">
              {beat === 3 || beat === 2 ? copy.countdown[beat] : LINES[beat]}
            </span>
            <Mascot size={large ? 230 : 140} mood={beat === 0 ? 'tebrikler' : 'sayiyor'} />
          </div>
          {beat > 0 ? (
            <OkeyTile key={beat} face={beat} tone={TONES[beat] ?? 'red'} height={large ? 240 : 150} className="launch__tile" />
          ) : (
            <span key="go" className="cm-stamp launch__go">
              BAŞLA!
            </span>
          )}
        </div>
        <div className="launch__glasses">
          {[3, 2, 1].map((b, i) => (
            <BeatGlass key={b} i={i} full={beat < b} />
          ))}
        </div>
        <p className="sr-only" role="status">
          {beat > 0 ? `${title} ${beat} saniye sonra başlıyor` : `${title} başladı`}
        </p>
      </div>
    </div>
  );
}
