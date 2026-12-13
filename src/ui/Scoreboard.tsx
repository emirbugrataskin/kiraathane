import type { PlayerId } from '../games/types';
import { Avatar } from './Avatar';
import { formatScore, type ScoreRow } from './scores';

/** "Kara tahta": a ranked list of players and points. Build the rows with `rankScores`. */
export function Scoreboard({ rows, me, large = false }: { rows: ScoreRow[]; me?: PlayerId; large?: boolean }) {
  return (
    <ol className={`rows ${large ? 'text-h3' : 'text-body'}`}>
      {rows.map((row) => (
        <li key={row.player.id}>
          <span className="num w-8 shrink-0 text-[var(--muted)]">{row.place}</span>
          <Avatar name={row.player.name} color={row.player.color} size={large ? 40 : 28} dim={!row.player.online} />
          <span className="min-w-0 flex-1 truncate">
            {row.player.name}
            {row.player.id === me ? <span className="text-[var(--muted)]"> (sen)</span> : null}
          </span>
          {row.delta !== undefined && row.delta !== 0 ? (
            <span className={`num text-small ${row.delta > 0 ? 'text-[var(--action)]' : 'text-[var(--bad)]'}`}>
              {row.delta > 0 ? '+' : '−'}
              {formatScore(Math.abs(row.delta))}
            </span>
          ) : null}
          <span className="num w-24 shrink-0 text-right">{formatScore(row.score)}</span>
        </li>
      ))}
    </ol>
  );
}
