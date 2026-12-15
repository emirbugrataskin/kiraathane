import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { formatPlayTime, planBreak, recommendGames, type Recommendation, type RecommendQuery } from '../../games/recommend';
import { GAMES } from '../../games/registry';
import type { Familiarity } from '../../games/types';
import { IconArrow, IconClock } from '../../ui/icons';
import { GameFacts } from './GameFacts';
import { OpenTableButton } from './OpenTableButton';
import { Chips, Stepper } from './Stepper';

const MINUTE_OPTIONS = [10, 15, 20, 30, 45].map((m) => ({ value: m, label: `${m} dk` }));
const FAMILIARITY_OPTIONS: { value: Familiarity; label: string; hint: string }[] = [
  { value: 'az', label: 'Az', hint: 'Yeni tanışıyoruz, buzları kırmak lazım.' },
  { value: 'orta', label: 'Orta', hint: 'Birlikte çalışıyoruz ama herkesi yakından tanımıyoruz.' },
  { value: 'cok', label: 'Çok', hint: 'Birbirimizin iç şakalarını bile biliyoruz.' },
];
/** The best a game can score in `recommendGames`: familiarity 3, fits the clock, best table size. */
const MAX_SCORE = 3 * 10 + 12 + 5;
const BREW_MS = 650;

const match = (r: Recommendation) => Math.max(8, Math.min(100, Math.round((r.score / MAX_SCORE) * 100)));

/** A tea glass whose tea keeps rising and falling: "the suggestion is brewing". */
function BrewingGlass() {
  return (
    <svg width={56} height={70} viewBox="0 0 32 40" fill="none" aria-hidden="true">
      <path
        className="kd-brew-tea"
        d="M10.2 17.5h11.6c-.5 2.3-2 3.7-2 6.3 0 3.4 3 4.8 3 8.7a2 2 0 0 1-2 2h-9.6a2 2 0 0 1-2-2c0-3.9 3-5.3 3-8.7 0-2.6-1.5-4-2-6.3z"
        fill="var(--color-tea)"
      />
      <path
        d="M9 13h14c0 5-3 6.5-3 10.8 0 3.7 3.2 5 3.2 9a2.7 2.7 0 0 1-2.7 2.7h-9A2.7 2.7 0 0 1 8.8 32.8c0-4 3.2-5.3 3.2-9C12 19.5 9 18 9 13z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M5 38.5h22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** "Hangi oyunu oynasak?": three questions on the left, a brewed suggestion on the right. */
export function Recommender() {
  const [query, setQuery] = useState<RecommendQuery>({ players: 6, minutes: 20, familiarity: 'orta' });
  const key = `${query.players}-${query.minutes}-${query.familiarity}`;
  const [brewed, setBrewed] = useState(key);
  useEffect(() => {
    const timer = setTimeout(() => setBrewed(key), BREW_MS);
    return () => clearTimeout(timer);
  }, [key]);
  const brewing = brewed !== key;

  const recs = useMemo(() => recommendGames(GAMES, query), [query]);
  const plan = useMemo(() => planBreak(recs, query.minutes), [recs, query.minutes]);
  const [top, ...rest] = recs;

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-6">
      <div className="flex flex-col gap-6 lg:col-span-5">
        <div className="flex flex-col gap-4">
          <h1>Hangi oyunu oynasak?</h1>
          <p className="text-lead">Üç soruya cevap ver, çay demlenene kadar size uygun oyunu bulalım.</p>
        </div>
        <form className="card flex flex-col gap-8" onSubmit={(e) => e.preventDefault()} aria-label="Oyun tavsiyesi">
          <Stepper label="Kaç kişisiniz?" value={query.players} min={2} max={30} unit="kişi" onChange={(players) => setQuery({ ...query, players })} />
          <Chips label="Ne kadar vaktiniz var?" name="minutes" value={query.minutes} options={MINUTE_OPTIONS} onChange={(minutes) => setQuery({ ...query, minutes })} />
          <Chips
            label="Ekip birbirini ne kadar tanıyor?"
            name="familiarity"
            value={query.familiarity}
            options={FAMILIARITY_OPTIONS}
            onChange={(familiarity) => setQuery({ ...query, familiarity })}
          />
        </form>
      </div>

      <section className="flex flex-col gap-6 lg:col-span-7" aria-live="polite" aria-busy={brewing} aria-label="Önerilen oyunlar">
        {brewing ? (
          <div className="card flex min-h-[420px] flex-col items-center justify-center gap-4 text-center" role="status">
            <BrewingGlass />
            <p className="text-lead">Öneriniz demleniyor…</p>
          </div>
        ) : !top ? (
          <div className="card animate-enter">
            <h2 className="text-h3">Bu kadar kişiye uygun oyun yok</h2>
            <p className="mt-2 text-muted">Kişi sayısını değiştirip yeniden dene.</p>
          </div>
        ) : (
          <div key={brewed} className="kd-stagger flex flex-col gap-6">
            <article className="ground-inverse card flex flex-col gap-6" style={{ '--i': 0 } as React.CSSProperties}>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <p className="label">Önerimiz · {match(top)}% uyum</p>
                <p className="text-small text-muted">
                  {query.players} kişi · {query.minutes} dk · tanışıklık {FAMILIARITY_OPTIONS.find((f) => f.value === query.familiarity)?.label.toLocaleLowerCase('tr')}
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <h2>{top.game.title}</h2>
                <p className="text-lead">{top.game.guide?.tagline}</p>
              </div>
              <div className="kd-meter" aria-hidden="true">
                <span style={{ width: `${match(top)}%` }} />
              </div>
              <GameFacts game={top.game} players={query.players} />
              <ul className="flex flex-col gap-2">
                {top.reasons.map((reason) => (
                  <li key={reason} className="flex gap-3">
                    <span aria-hidden="true" className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-[var(--ink)]" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-4">
                <OpenTableButton gameId={top.game.id} />
                <Link className="btn btn--secondary" to={`/oyunlar/${top.game.id}`}>
                  Nasıl oynanır
                  <IconArrow />
                </Link>
              </div>
            </article>

            {plan.length > 1 ? (
              <article className="card flex flex-col gap-4" style={{ '--i': 1 } as React.CSSProperties}>
                <h3>{query.minutes} dakikalık mola planı</h3>
                <ol className="flex flex-wrap items-center gap-3">
                  {plan.map((r, i) => (
                    <li key={r.game.id} className="flex animate-pop items-center gap-3" style={{ animationDelay: `${300 + i * 140}ms` }}>
                      {i > 0 ? <IconArrow className="text-muted" /> : null}
                      <Link to={`/oyunlar/${r.game.id}`} className="pill gap-2">
                        <span className="font-medium">{r.game.title}</span>
                        <span className="num text-muted">~{Math.round((r.time.min + r.time.max) / 2)} dk</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </article>
            ) : null}

            {rest.length > 0 ? (
              <article className="card flex flex-col gap-2" style={{ '--i': 2 } as React.CSSProperties}>
                <h3 className="mb-2">Bunlar da olur</h3>
                <ul className="rows">
                  {rest.map((r, i) => (
                    <li key={r.game.id} className="flex-wrap">
                      <Link to={`/oyunlar/${r.game.id}`} className="link min-w-0 flex-1 font-medium">
                        {r.game.title}
                      </Link>
                      <span className="flex items-center gap-2 text-small text-muted">
                        <IconClock width={16} height={16} />
                        <span className="num">~{formatPlayTime(r.time)}</span>
                        {r.fitsTime ? null : <span>· molaya uzun</span>}
                      </span>
                      <span className="kd-meter w-24" aria-label={`${match(r)}% uyum`} style={{ '--i': i + 3 } as React.CSSProperties}>
                        <span style={{ width: `${match(r)}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              </article>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
