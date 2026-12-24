import type { ReactNode } from 'react';
import { Kart } from './Kart';

/** While the deck goes round: cards or tiles riffling, and whose hands it is in. */
export function Kariliyor({ text, tas }: { text: string; /** What is shuffled, if not cards. */ tas?: ReactNode }) {
  return (
    <div className="kariliyor" role="status">
      <span className="kariliyor__deste" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} style={{ animationDelay: `${i * 130}ms` }}>
            {tas ?? <Kart card={null} />}
          </span>
        ))}
      </span>
      <span className="font-bold">{text}</span>
    </div>
  );
}
