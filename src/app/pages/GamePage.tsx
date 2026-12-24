import { useState, type FC } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { FAMILIARITY_LABELS, formatPlayTime } from '../../games/recommend';
import { findGame } from '../../games/registry';
import type { Familiarity, RegisteredGame } from '../../games/types';
import { AppHeader, SoundToggle } from '../../ui/AppHeader';
import { IconArrow, IconClock } from '../../ui/icons';
import { GameFacts } from '../discover/GameFacts';
import { OpenTableButton } from '../discover/OpenTableButton';
import { Stepper } from '../discover/Stepper';

const FIT_WORDS = ['Zorlanır', 'Olur', 'İyi gider', 'Tam ona göre'] as const;

/** #/oyunlar/:id — one game looked at closely: rules, who it suits, and its settings to try out. */
export function GamePage() {
  const { id = '' } = useParams();
  const game = findGame(id);
  if (!game || game.debug) return <Navigate to="/oyunlar" replace />;
  // Sit-down games are set up in the Salon, where their rules are too.
  if (game.masa) return <Navigate to={`/salon/kur?oyun=${game.id}`} replace />;
  return <GameDetail key={game.id} game={game} />;
}

function GameDetail({ game }: { game: RegisteredGame }) {
  const guide = game.guide;
  const best = guide?.bestPlayers ?? [game.minPlayers, game.maxPlayers];
  const [players, setPlayers] = useState(Math.max(game.minPlayers, Math.min(game.maxPlayers, Math.round((best[0] + best[1]) / 2))));
  const [settings, setSettings] = useState<unknown>(() => game.parseSettings(game.defaultSettings));
  const time = game.estimateMinutes?.(settings, players);
  const SettingsForm = game.SettingsForm as FC<{ value: unknown; onChange(v: unknown): void }> | undefined;

  return (
    <>
      <AppHeader actions={<SoundToggle />} />
      <main id="top" className="wrap pb-24 pt-[calc(var(--nav)+32px)]">
        <Link to="/oyunlar" className="link text-small">
          Bütün oyunlar
        </Link>
        <div className="mt-8 grid gap-12 lg:grid-cols-12 lg:gap-6">
          <div className="flex animate-enter flex-col gap-10 lg:col-span-7">
            <div className="flex flex-col gap-4">
              <h1>{game.title}</h1>
              <p className="max-w-[56ch] text-lead">{guide?.tagline ?? game.description}</p>
              <GameFacts game={game} players={players} />
            </div>

            {guide ? (
              <section aria-labelledby="how" className="flex flex-col gap-6">
                <h2 id="how" className="text-h3">
                  Nasıl oynanır
                </h2>
                <ol className="kd-stagger flex flex-col gap-4">
                  {guide.steps.map((step, i) => (
                    <li key={step} className="flex items-start gap-4" style={{ '--i': i + 1 } as React.CSSProperties}>
                      <span className="kd-step-no">{i + 1}</span>
                      <span className="pt-1.5">{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="max-w-[60ch] text-muted">{game.description}</p>
              </section>
            ) : (
              <p>{game.description}</p>
            )}

            {guide ? (
              <section aria-labelledby="who" className="flex flex-col gap-6">
                <h2 id="who" className="text-h3">
                  Hangi ekibe uygun
                </h2>
                <ul className="rows">
                  {(Object.keys(guide.familiarity) as Familiarity[]).map((level, i) => (
                    <li key={level} className="flex-wrap">
                      <span className="w-40 shrink-0">Tanışıklık {FAMILIARITY_LABELS[level].toLocaleLowerCase('tr')}</span>
                      <span className="kd-meter min-w-24 flex-1" style={{ '--i': i } as React.CSSProperties} aria-hidden="true">
                        <span style={{ width: `${Math.max(8, (guide.familiarity[level] / 3) * 100)}%` }} />
                      </span>
                      <span className="w-28 shrink-0 text-right text-small text-muted">{FIT_WORDS[guide.familiarity[level]]}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-muted">
                  En keyifli hâli{' '}
                  <span className="num">
                    {best[0]}–{best[1]}
                  </span>{' '}
                  kişiyle. {guide.pitch}
                </p>
              </section>
            ) : null}
          </div>

          <aside className="lg:col-span-5">
            <div className="card flex animate-enter flex-col gap-6 lg:sticky lg:top-[calc(var(--nav)+24px)]" style={{ animationDelay: '120ms' }}>
              <h2 className="text-h3">Ayarları dene</h2>
              <p className="-mt-3 text-small text-muted">Süre, seçtiğin ayarlara ve kişi sayısına göre hesaplanır. Masayı bu ayarlarla açabilirsin.</p>
              <Stepper label="Kaç kişi oynayacak?" value={players} min={game.minPlayers} max={game.maxPlayers} unit="kişi" onChange={setPlayers} />
              {time ? (
                <div className="flex items-center gap-4 border-y border-line py-4">
                  <IconClock width={28} height={28} className="text-accent" />
                  <div className="flex flex-col">
                    <span className="label">Tahmini süre</span>
                    <span key={formatPlayTime(time)} className="kd-bump stat num">
                      {formatPlayTime(time)}
                    </span>
                  </div>
                </div>
              ) : null}
              {SettingsForm ? (
                <fieldset className="flex flex-col gap-4">
                  <legend className="sr-only">{game.title} ayarları</legend>
                  <SettingsForm value={settings} onChange={(v) => setSettings(game.parseSettings(v))} />
                </fieldset>
              ) : null}
              <div className="border-t border-line pt-6">
                <OpenTableButton gameId={game.id} settings={settings} />
              </div>
              <Link to="/oyunlar" className="btn btn--secondary btn--sm self-start">
                Hangi oyunu oynasak?
                <IconArrow />
              </Link>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
