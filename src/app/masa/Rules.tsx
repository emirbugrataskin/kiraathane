import type { RegisteredGame } from '../../games/types';

/** The rules of a sit-down game, folded away until someone asks. */
export function Rules({ game }: { game: RegisteredGame }) {
  return (
    <details className="kurallar">
      <summary className="btn btn--secondary btn--sm">{game.title} nasıl oynanır?</summary>
      <ol className="mt-3 flex flex-col gap-3">
        {game.guide?.steps.map((step, i) => (
          <li key={step} className="flex items-start gap-3">
            <span className="kd-step-no text-small">{i + 1}</span>
            <span className="pt-1.5">{step}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
