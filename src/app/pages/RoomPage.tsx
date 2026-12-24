import { Link, Navigate, useParams } from 'react-router';
import { findGame } from '../../games/registry';
import { isRoomCode, sanitizeRoomCode } from '../../lib/id';
import { HostStorage } from '../../room/hostStorage';
import type { Identity } from '../../room/identity';
import type { RoomView } from '../../room/types';
import { AppHeader, SoundToggle } from '../../ui/AppHeader';
import { CayRain } from '../../ui/CayRain';
import { Countdown } from '../../ui/Countdown';
import { DevStats } from '../../ui/DevStats';
import { Notices } from '../../ui/Notices';
import { Waiting } from '../../ui/Waiting';
import { RewardsLayer } from '../../rewards/RewardsLayer';
import { KeseButton } from '../../rewards/ui';
import { useGameClock } from '../clock';
import { GameOver, GameScreen } from '../room/GameScreen';
import { Lobby } from '../room/Lobby';
import { StageContent } from './StagePage';
import { NameGate } from '../room/NameGate';
import { useRoomStore } from '../roomStore';
import { usePlayerIdentity } from '../useIdentity';
import { useRoom } from '../useRoom';
import { MasaTable } from '../masa/MasaTable';
import { usePrefs } from '../prefs';
import { MyNameProvider } from '../../ui/drink';
import { useEffect } from 'react';

export function RoomPage() {
  const params = useParams();
  const code = sanitizeRoomCode(params.code ?? '');
  const { identity, error, rename } = usePlayerIdentity();

  if (!isRoomCode(code)) return <Navigate to="/" replace />;
  if (params.code !== code) return <Navigate to={`/m/${code}`} replace />;

  if (error || !identity) {
    return (
      <Shell>
        {error ? <Waiting title="Masaya oturulamadı">{error}</Waiting> : <Waiting title="Masa hazırlanıyor" brewing />}
      </Shell>
    );
  }
  if (identity.name === '' && !isOwnScreen(code, identity)) {
    return (
      <Shell>
        <NameGate code={code} onName={rename} />
      </Shell>
    );
  }
  return <Table code={code} identity={identity} />;
}

/** A TV masası opened in this browser: its screen takes no seat, so it needs no name. */
function isOwnScreen(code: string, identity: Identity): boolean {
  const state = new HostStorage(window.localStorage).load(code);
  return state?.screen === true && state.hostId === identity.id;
}

function Shell({ children, header, actions }: { children: React.ReactNode; header?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <>
      <AppHeader
        actions={
          <>
            {actions}
            <SoundToggle />
          </>
        }
      >
        {header}
      </AppHeader>
      <main id="top" className="wrap pb-24 pt-[calc(var(--nav)+48px)]">
        {children}
      </main>
      <Notices />
      <DevStats />
    </>
  );
}

/** What the fixed bar shows about the table: its code, the game, the time left and your score. */
function TableStatus({ view }: { view: RoomView }) {
  const clock = useGameClock(view);
  const pub = view.pub;
  if (!pub) return <span className="num">{view.code}</span>;
  const game = pub.game;
  const module = game ? findGame(game.id) : undefined;
  const status = game && module && game.pub !== null && !game.finished ? module.status?.(game.pub) : undefined;
  const myScore = status?.scores?.[view.me];
  return (
    <>
      <span className="pill">
        Masa <span className="num">{pub.code}</span>
      </span>
      {module ? <span className="hidden truncate font-medium sm:inline">{module.title}</span> : null}
      {status?.label ? <span className="hidden text-muted md:inline">{status.label}</span> : null}
      {status?.deadline != null && game?.pausedAt === null && !module?.masa?.left ? <Countdown deadline={status.deadline} clock={clock} className="hidden whitespace-nowrap sm:inline" /> : null}
      {myScore !== undefined ? (
        <span className="hidden sm:inline">
          <span className="num">{myScore.toLocaleString('tr-TR')}</span> puan
        </span>
      ) : null}
    </>
  );
}

function Table({ code, identity }: { code: string; identity: Identity }) {
  useRoom(code, identity, 'player');
  const view = useRoomStore((s) => s.view);
  const api = useRoomStore((s) => s.api);
  const myDrink = usePrefs((s) => s.drink);
  const seated = view?.pub?.players.some((p) => p.id === view.me) === true;
  const tableKnows = view?.pub?.drinks?.[view.me] ?? 'cay';
  // Tell the table what we drink, so the TV can seat us with our own cup.
  useEffect(() => {
    if (api && seated && tableKnows !== myDrink) api.drink(myDrink);
  }, [api, seated, tableKnows, myDrink]);

  if (!view || !api || view.status === 'connecting') {
    return (
      <Shell>
        <Waiting title="Masaya bağlanılıyor" brewing />
      </Shell>
    );
  }

  if (view.status === 'error') {
    return (
      <Shell>
        <Waiting title="Masaya bağlanılamadı">
          <p>{view.error}</p>
          <p className="mt-4">
            <Link to="/" className="link">
              Ana sayfaya dön
            </Link>
          </p>
        </Waiting>
      </Shell>
    );
  }

  if (view.status === 'kicked') {
    return (
      <Shell>
        <Waiting title="Masadan kaldırıldın">
          <p>Masa sahibi seni bu masadan kaldırdı.</p>
          <p className="mt-4">
            <Link to="/" className="link">
              Başka bir masaya otur
            </Link>
          </p>
        </Waiting>
      </Shell>
    );
  }

  const pub = view.pub;
  if (!pub || (view.status === 'searching' && !pub.masa)) {
    return (
      <Shell header={<span className="num">{code}</span>}>
        <Waiting title="Masa sahibi bekleniyor…">
          <p>
            <span className="num">{code}</span> kodlu masadan henüz ses yok. Kod doğruysa masa sahibi sayfayı açınca oyun burada
            başlar.
          </p>
          <p className="mt-4">
            <Link to="/" className="link">
              Kodu değiştir
            </Link>
          </p>
        </Waiting>
      </Shell>
    );
  }

  // TV masası: this tab is the table's screen, with the host's remote in a corner.
  if (view.role === 'host' && pub.screen && api.host) {
    return (
      <>
        <StageContent view={view} host={api.host} />
        <Notices />
      </>
    );
  }

  const caller = pub.cay ? (pub.players.find((p) => p.id === pub.cay?.by)?.name ?? null) : null;
  const game = pub.game;

  const myName = pub.players.find((p) => p.id === view.me)?.name ?? identity.name;
  return (
    <MyNameProvider name={myName}>
    <Shell header={<TableStatus view={view} />} actions={<KeseButton />}>
      {view.role !== 'host' && !view.hostOnline && !pub.masa?.closed ? (
        <p className="ground-inverse seat mb-6 rounded-md px-4 py-3 text-center font-medium" role="status">
          {pub.screen ? 'TV ekranı bekleniyor…' : 'Masa sahibi bekleniyor…'} Bağlantısı gelince oyun kaldığı yerden sürer.
        </p>
      ) : null}
      {pub.masa ? <MasaTable view={view} api={api} /> : !game ? <Lobby view={view} api={api} /> : game.finished ? <GameOver view={view} api={api} /> : <GameScreen view={view} api={api} />}
      <CayRain cay={pub.cay} callerName={caller} />
      <RewardsLayer pub={pub} me={view.me} />
    </Shell>
    </MyNameProvider>
  );
}
