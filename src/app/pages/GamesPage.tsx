import { Link } from 'react-router';
import { findGame, PLANNED_GAMES } from '../../games/registry';
import { AppHeader, SoundToggle } from '../../ui/AppHeader';
import { IconArrow, TeaGlass } from '../../ui/icons';
import { GameFacts } from '../discover/GameFacts';
import { Recommender } from '../discover/Recommender';

/** #/oyunlar: the recommender, then every game as a card to look into without opening a table. */
export function GamesPage() {
  return (
    <>
      <AppHeader actions={<SoundToggle />} />
      <main id="top" className="pt-[var(--nav)]">
        <section className="wrap animate-enter py-12 lg:py-16">
          <Recommender />
        </section>

        <section className="wrap pb-24" aria-labelledby="all-games">
          <h2 id="all-games">Bütün oyunlar</h2>
          <p className="mt-3 max-w-[60ch] text-muted">Masa açmadan kurallara, sürelere ve ayarlara göz at.</p>
          <p className="mt-3">
            Dama gibi karşılıklı oyunlar{' '}
            <Link to="/salon" className="link">
              Salon’da
            </Link>
            .
          </p>
          <ul className="kd-stagger mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {PLANNED_GAMES.map((planned, i) => {
              const game = findGame(planned.id);
              return (
                <li key={planned.id} style={{ '--i': i } as React.CSSProperties}>
                  {game ? (
                    <Link to={`/oyunlar/${game.id}`} className="kd-tile card group flex h-full flex-col gap-4">
                      <div className="flex items-start justify-between gap-3">
                        <h3>{game.title}</h3>
                        <TeaGlass size={18} steam className="shrink-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100" />
                      </div>
                      <p className="flex-1 text-muted">{game.guide?.tagline ?? planned.summary}</p>
                      <GameFacts game={game} />
                      <span className="flex items-center gap-2 font-medium text-accent">
                        İncele
                        <IconArrow className="transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </Link>
                  ) : (
                    <div className="card flex h-full flex-col gap-4 opacity-70">
                      <div className="flex items-start justify-between gap-3">
                        <h3>{planned.title}</h3>
                        <span className="pill">Yolda</span>
                      </div>
                      <p className="flex-1 text-muted">{planned.summary}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </main>
    </>
  );
}
