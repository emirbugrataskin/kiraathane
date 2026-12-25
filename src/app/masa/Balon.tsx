import { useEffect, useState } from 'react';
import { lafMood, lafText } from '../../room/laflar';
import type { Soz } from '../../room/masa';
import type { Drink } from '../../room/types';
import { Mascot } from '../../ui/Mascot';

/** How long a bubble stays up; `balon-git` in masa.css ends with it. */
const BALON_MS = 3_800;

/**
 * A line popping out of whoever said it, with the mascot of their drink pulling the face that goes
 * with it. Screen readers hear lines from the chat panel instead, so this is only for the eyes.
 */
export function Balon({ line, drink, showOld = false, withName = false }: { line: Soz | undefined; drink: Drink; showOld?: boolean; withName?: boolean }) {
  const n = line?.n ?? 0;
  // What was said before I came stays quiet, unless the speaker is still waiting for company.
  const [seen, setSeen] = useState(showOld ? 0 : n);
  useEffect(() => {
    if (n <= seen) return;
    const t = setTimeout(() => setSeen(n), BALON_MS);
    return () => clearTimeout(t);
  }, [n, seen]);
  if (!line || n <= seen) return null;
  const mood = lafMood(line.laf);
  return (
    <span key={n} className={`balon balon--${mood}`} aria-hidden="true">
      <span className="balon__soz">
        {withName ? <b className="balon__kim">{line.name}</b> : null}
        {lafText(line.laf, line.sayi)}
      </span>
      <Mascot size={44} mood={mood} drink={drink} name={line.name} className="balon__yuz" />
    </span>
  );
}
