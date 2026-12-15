import type { RegisteredGame } from '../../games/types';
import { formatPlayTime, defaultPlayTime } from '../../games/recommend';
import { IconClock, IconPeople } from '../../ui/icons';

/** The facts a player checks before picking a game: how many people, how long, what kind. */
export function GameFacts({ game, players, tags = true }: { game: RegisteredGame; players?: number; tags?: boolean }) {
  const best = game.guide?.bestPlayers;
  const time = defaultPlayTime(game, players ?? best?.[0] ?? game.minPlayers);
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Oyun bilgileri">
      <li className="pill gap-2">
        <IconPeople width={16} height={16} />
        <span className="num">
          {game.minPlayers}–{game.maxPlayers}
        </span>{' '}
        kişi
      </li>
      {time ? (
        <li className="pill gap-2" title="Varsayılan ayarlarla tahmini oyun süresi">
          <IconClock width={16} height={16} />
          <span className="num">~{formatPlayTime(time)}</span>
        </li>
      ) : null}
      {tags
        ? game.guide?.tags.map((tag) => (
            <li key={tag} className="pill text-muted">
              {tag}
            </li>
          ))
        : null}
    </ul>
  );
}
