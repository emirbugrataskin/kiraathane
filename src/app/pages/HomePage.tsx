import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { defaultPlayTime, formatPlayTime } from '../../games/recommend';
import { DEFAULT_GAME_ID, findGame, PLANNED_GAMES } from '../../games/registry';
import { ROOM_CODE_LENGTH, sanitizeRoomCode } from '../../lib/id';
import { supabaseConfigProblems, transportKind } from '../../net';
import { listHostedTables } from '../../room/hostStorage';
import { cleanName } from '../../room/identity';
import { MAX_NAME_LENGTH } from '../../room/types';
import { AppHeader, SoundToggle } from '../../ui/AppHeader';
import { Mascot } from '../../ui/Mascot';
import { IconArrow, IconClock, IconTv } from '../../ui/icons';
import { Waiting } from '../../ui/Waiting';
import { checkConnection, type ConnectionResult } from '../connectionCheck';
import { createTable } from '../openTable';
import { SalonStrip } from '../masa/SalonStrip';
import { useDrinkCopy } from '../../ui/drinkCopy';
import { usePlayerIdentity } from '../useIdentity';


export function HomePage() {
  const navigate = useNavigate();
  const { identity, error, rename } = usePlayerIdentity();
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<{ field: 'name' | 'code'; text: string } | null>(null);
  const copy = useDrinkCopy();
  /** The one brand line of the page, in the mascot's own voice; a different one on each visit. */
  const [pick] = useState(() => Math.random());
  const slogan = copy.slogans[Math.floor(pick * copy.slogans.length)] ?? copy.slogans[0];
  const [check, setCheck] = useState<ConnectionResult | 'running' | null>(null);

  const name = nameDraft ?? identity?.name ?? '';
  const [openedAt] = useState(() => Date.now());
  const hosted = useMemo(
    () => (identity ? listHostedTables(window.localStorage, identity.id, openedAt) : []),
    [identity, openedAt],
  );
  const ready = PLANNED_GAMES.filter((g) => findGame(g.id));

  if (error) {
    return (
      <>
        <AppHeader />
        <main className="wrap pt-[calc(var(--nav)+48px)]">
          <Waiting title="Kıraathane açılamadı">{error}</Waiting>
        </main>
      </>
    );
  }

  const requireName = async (): Promise<boolean> => {
    const cleaned = cleanName(name);
    if (cleaned === '') {
      setProblem({ field: 'name', text: 'Adını yaz: masadakiler seni bu adla görecek.' });
      document.getElementById('home-name')?.focus();
      return false;
    }
    await rename(cleaned);
    return true;
  };

  const openTable = async () => {
    if (!identity || !(await requireName())) return;
    void navigate(`/m/${createTable(identity, name, DEFAULT_GAME_ID)}`);
  };

  // A TV masası needs no name: this screen takes no seat, people join from their phones.
  const openScreen = () => {
    if (!identity) return;
    void navigate(`/m/${createTable(identity, name, DEFAULT_GAME_ID, undefined, { screen: true })}`);
  };

  const sitDown = async (event: FormEvent) => {
    event.preventDefault();
    if (code.length !== ROOM_CODE_LENGTH) {
      setProblem({ field: 'code', text: 'Masa kodu dört harftir. Masa sahibinden kodu iste.' });
      document.getElementById('home-code')?.focus();
      return;
    }
    if (!(await requireName())) return;
    void navigate(`/m/${code}`);
  };

  const runCheck = async () => {
    setCheck('running');
    setCheck(await checkConnection());
  };

  return (
    <>
      <AppHeader
        actions={
          <>
            <Link to="/oyunlar" className="btn btn--secondary btn--sm max-sm:hidden">
              Oyunlar
            </Link>
            <Link to="/salon" className="btn btn--secondary btn--sm">
              Salon
            </Link>
            <SoundToggle />
          </>
        }
      />
      <main id="top" className="pt-[var(--nav)]">
        <section className="wrap grid min-h-[calc(100vh-var(--nav))] items-center gap-12 py-12 lg:grid-cols-12 lg:gap-6">
          <div className="flex animate-enter flex-col gap-6 lg:col-span-7">
            <div className="flex items-end gap-4">
              <Mascot size={110} />
              <p className="bubble mb-10 text-lead">{slogan}</p>
            </div>
            <h1>Ekibinle {copy.mola} oynanan parti oyunları</h1>
            <p className="max-w-[52ch] text-lead">
              Hesap açmadan, kurulum yapmadan oynanır: bir kişi masa açar, diğerleri dört harfli kodla oturur.
            </p>
            <p className="text-muted">
              {ready.length > 0
                ? `${PLANNED_GAMES.length} oyundan ${ready.length} tanesi hazır: ${ready.map((g) => g.title).join(' ve ')}.`
                : `${PLANNED_GAMES.length} oyun planlandı; ilk ikisi Pasaparola ve Tahmin Pokeri.`}
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="card flex flex-col gap-6">
              <div className="field">
                <label htmlFor="home-name">Adın</label>
                <input
                  id="home-name"
                  className="input"
                  value={name}
                  maxLength={MAX_NAME_LENGTH}
                  autoComplete="nickname"
                  autoFocus
                  aria-invalid={problem?.field === 'name'}
                  aria-describedby={problem?.field === 'name' ? 'home-name-error' : undefined}
                  onChange={(e) => {
                    setNameDraft(e.target.value);
                    setProblem(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && code === '') void openTable();
                  }}
                />
                {problem?.field === 'name' ? (
                  <p id="home-name-error" className="field__error">
                    {problem.text}
                  </p>
                ) : null}
              </div>

              <button type="button" className="btn btn--primary btn--wide" disabled={!identity} onClick={() => void openTable()}>
                Masa aç
              </button>
              <div className="-mt-3 flex flex-col gap-2">
                <button type="button" className="btn btn--secondary btn--wide" disabled={!identity} onClick={openScreen}>
                  <IconTv />
                  TV masası aç
                </button>
                <p className="text-small text-muted">Bu ekranı televizyona yansıt: masa burada görünür, herkes telefonundan katılır, bu ekran oyuna katılmaz.</p>
              </div>

              <form className="flex flex-col gap-3 border-t border-line pt-6" onSubmit={(e) => void sitDown(e)} noValidate>
                <div className="field">
                  <label htmlFor="home-code">Masa kodu</label>
                  <div className="flex items-center gap-3">
                    <input
                      id="home-code"
                      className="input num flex-1 uppercase tracking-[0.2em]"
                      value={code}
                      inputMode="text"
                      autoCapitalize="characters"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="KXPR"
                      aria-invalid={problem?.field === 'code'}
                      aria-describedby={problem?.field === 'code' ? 'home-code-error' : undefined}
                      onChange={(e) => {
                        setCode(sanitizeRoomCode(e.target.value));
                        setProblem(null);
                      }}
                    />
                    <button type="submit" className="btn btn--secondary" disabled={!identity}>
                      Masaya otur
                    </button>
                  </div>
                  {problem?.field === 'code' ? (
                    <p id="home-code-error" className="field__error">
                      {problem.text}
                    </p>
                  ) : null}
                </div>
              </form>

              {hosted.length > 0 ? (
                <p className="border-t border-line pt-6 text-small text-muted">
                  Açık masan var:{' '}
                  {hosted.slice(0, 3).map((t, i) => (
                    <span key={t.code}>
                      {i > 0 ? ', ' : ''}
                      <button type="button" className="link num" onClick={() => void navigate(`/m/${t.code}`)}>
                        {t.code}
                      </button>
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
          </div>
        </section>

        <SalonStrip />

        <section className="wrap pb-24" aria-labelledby="home-games">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 id="home-games">Oyunlar</h2>
            <Link to="/oyunlar" className="btn btn--secondary">
              Hangi oyunu oynasak?
              <IconArrow />
            </Link>
          </div>
          <ul className="rows kd-stagger mt-12">
            {PLANNED_GAMES.map((planned, i) => {
              const game = findGame(planned.id);
              const time = game ? defaultPlayTime(game, game.guide?.bestPlayers[0] ?? game.minPlayers) : null;
              return (
                <li key={planned.id} className="flex-wrap sm:flex-nowrap" style={{ '--i': i } as React.CSSProperties}>
                  {game ? (
                    <Link to={`/oyunlar/${game.id}`} className="link min-w-0 flex-1 font-medium sm:w-44 sm:flex-none">
                      {planned.title}
                    </Link>
                  ) : (
                    <span className="min-w-0 flex-1 font-medium sm:w-44 sm:flex-none">{planned.title}</span>
                  )}
                  <span className="flex shrink-0 items-center gap-2 text-small text-muted sm:order-last sm:w-28">
                    {time ? (
                      <>
                        <IconClock width={16} height={16} />
                        <span className="num">~{formatPlayTime(time)}</span>
                      </>
                    ) : null}
                  </span>
                  <span className="pill sm:order-last">{game ? 'Hazır' : 'Yolda'}</span>
                  <span className="w-full min-w-0 sm:w-auto sm:flex-1">{planned.summary}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-6 text-small">
          <p className="max-w-[72ch]">
            {transportKind === 'supabase'
              ? 'Çoklu cihaz açık: masalar Supabase Realtime üzerinden bağlanıyor.'
              : supabaseConfigProblems.length > 0
                ? `Supabase ayarı hatalı, yerel moda düşüldü: ${supabaseConfigProblems.map((p) => p.message).join(' ')}`
                : 'Çoklu cihaz için Supabase ayarlanmamış: masalar şimdilik sadece bu tarayıcının sekmeleri arasında çalışır.'}
          </p>
          <div className="flex items-center gap-4">
            {check !== null && check !== 'running' ? (
              <span role="status" className={check.ok ? 'text-accent' : 'text-danger'}>
                {check.message}
              </span>
            ) : null}
            <button type="button" className="btn btn--secondary btn--sm" disabled={check === 'running'} onClick={() => void runCheck()}>
              {check === 'running' ? 'Bağlantı deneniyor' : 'Bağlantıyı dene'}
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
