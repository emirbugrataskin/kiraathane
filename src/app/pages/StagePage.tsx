import { Navigate, useParams } from 'react-router';
import { findGame } from '../../games/registry';
import { isRoomCode, sanitizeRoomCode } from '../../lib/id';
import { upperTr } from '../../lib/text';
import type { Identity } from '../../room/identity';
import type { HostCommands, RoomView } from '../../room/types';
import { CayRain } from '../../ui/CayRain';
import { Countdown } from '../../ui/Countdown';
import { QrCode } from '../../ui/QrCode';
import { TeaGlass } from '../../ui/icons';
import { Scoreboard } from '../../ui/Scoreboard';
import { rankScores } from '../../ui/scores';
import { Waiting } from '../../ui/Waiting';
import { TableDrinkScope } from '../../ui/drink';
import { tableDrink } from '../../ui/drinkCore';
import { DRINK_COPY } from '../../ui/drinkCopy';
import { RewardsLayer } from '../../rewards/RewardsLayer';
import { useGameClock } from '../clock';
import { VoteBoard } from '../room/GameVote';
import { LaunchCountdown } from '../room/LaunchCountdown';
import { RoundTable } from '../room/RoundTable';
import { ScreenControls } from '../room/ScreenControls';
import { joinUrl, toPlayerInfos } from '../room/shared';
import { useRoomStore } from '../roomStore';
import { useStageIdentity } from '../useIdentity';
import { useRoom } from '../useRoom';

/**
 * Kıraathane TV: the read-only screen someone shares on Zoom. It only ever receives the public
 * snapshot, so nothing secret can appear here. Sized to read at 1080p through a screen share.
 */
export function StagePage() {
  const params = useParams();
  const code = sanitizeRoomCode(params.code ?? '');
  const { identity, error } = useStageIdentity();

  if (!isRoomCode(code)) return <Navigate to="/" replace />;
  if (error || !identity) {
    return (
      <Frame code={code}>
        <Waiting title={error ?? 'Kıraathane TV açılıyor'} brewing={!error} />
      </Frame>
    );
  }
  return <Stage code={code} identity={identity} />;
}

function Frame({ code, children, status }: { code: string; children: React.ReactNode; status?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="awning">
        <div className="wrap flex h-[var(--nav)] items-center justify-between gap-6">
          <span className="wordmark">
            <TeaGlass size={26} tight />
            <span>Kıraathane TV</span>
          </span>
          <div className="flex items-center gap-6 text-lead">{status}</div>
          <span className="pill text-body">
            Masa <span className="num">{code}</span>
          </span>
        </div>
      </header>
      <main className="wrap flex flex-1 flex-col justify-center py-12">{children}</main>
    </div>
  );
}

function Stage({ code, identity }: { code: string; identity: Identity }) {
  useRoom(code, identity, 'stage');
  const view = useRoomStore((s) => s.view);

  if (!view?.pub) {
    return (
      <Frame code={code}>
        <Waiting title="Masa sahibi bekleniyor…">
          <span className="num">{code}</span> kodlu masa açılınca yayın burada başlar.
        </Waiting>
      </Frame>
    );
  }
  return <StageContent view={view} />;
}

/**
 * What the TV shows. With `host`, this is a TV masası: the host's own tab is the screen, and
 * the remote panel in its corner drives the game flow.
 */
export function StageContent({ view, host }: { view: RoomView; host?: HostCommands }) {
  const pub = view.pub;
  // Karışık masa: the TV wears the drink most of the table drinks; each seat keeps its own cup.
  const drink = tableDrink(pub?.players.map((p) => p.id) ?? [], pub?.drinks);
  return (
    <TableDrinkScope drink={drink}>
      <StageScreen view={view} host={host} />
    </TableDrinkScope>
  );
}

function StageScreen({ view, host }: { view: RoomView; host?: HostCommands }) {
  const clock = useGameClock(view);
  const pub = view.pub;
  if (!pub) return null;
  const game = pub.game;
  const module = game ? findGame(game.id) : undefined;
  const copy = DRINK_COPY[tableDrink(pub.players.map((p) => p.id), pub.drinks)];
  const caller = pub.cay ? (pub.players.find((p) => p.id === pub.cay?.by)?.name ?? null) : null;
  const rain = (
    <>
      <CayRain cay={pub.cay} callerName={caller} />
      <RewardsLayer pub={pub} me={view.me} stage />
      {host ? <ScreenControls view={view} host={host} /> : null}
    </>
  );

  if (!game || !module) {
    const url = joinUrl(pub.code, pub.hostSignKey);
    return (
      <Frame code={pub.code}>
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <RoundTable
              large
              players={pub.players}
              drinks={pub.drinks}
              hostId={pub.hostId}
              onKick={host?.kick}
              label={`Masada ${pub.players.length} kişi`}
              centre={
                <>
                  <span className="text-lead text-muted">Masa kodu</span>
                  <span className="rt__code text-accent">{pub.code}</span>
                  <span className="text-lead text-muted">
                    {pub.players.length === 0 ? copy.firstSeat : `Masada ${pub.players.length} kişi`}
                  </span>
                </>
              }
            />
          </div>
          <div className="flex flex-col gap-6 lg:col-span-5">
            <h1 className="text-h2">Telefonla okut ya da kodu yaz</h1>
            <div className="ground-inverse w-fit animate-pop rounded-lg p-4">
              <QrCode value={url} size={pub.votes && Object.keys(pub.votes).length > 0 ? 170 : 220} label={`${pub.code} masasına katılma bağlantısının QR kodu`} />
            </div>
            <p className="max-w-[32ch] break-all text-lead">{url.replace(/^https?:\/\//, '')}</p>
            {pub.players.length > 0 ? <VoteBoard pub={pub} /> : null}
            {pub.session.gamesPlayed > 0 ? (
              <div className="card">
                <h2 className="mb-4 text-h3">Kara tahta</h2>
                <Scoreboard rows={rankScores(pub.players, pub.session.totals, pub.session.last?.scores)} />
              </div>
            ) : null}
          </div>
        </div>
        {rain}
      </Frame>
    );
  }

  if (game.finished) {
    const inGame = pub.players.filter((p) => game.participants.includes(p.id));
    const rows = rankScores(inGame, game.scores ?? {});
    const top = rows[0];
    const winners = top ? rows.filter((r) => r.score === top.score) : [];
    const Summary = module.Summary;
    const ending = module.resultTitle && game.pub !== null ? module.resultTitle(game.pub) : null;
    return (
      <Frame code={pub.code} status={<span>{module.title}</span>}>
        <div className="mx-auto flex w-full max-w-[960px] animate-enter flex-col gap-8">
          <h1>{ending !== null ? upperTr(ending.slice(0, 1)) + ending.slice(1) : winners.length === 1 && top ? `${top.player.name} kazandı` : 'Masa berabere'}</h1>
          <div className="ground-inverse card">
            <Scoreboard rows={rows} large />
          </div>
          {Summary && game.pub !== null ? <Summary pub={game.pub} players={toPlayerInfos(pub)} stage /> : null}
        </div>
        {rain}
      </Frame>
    );
  }

  const status = game.pub !== null ? module.status?.(game.pub) : undefined;
  const Screen = module.StageScreen;
  return (
    <Frame
      code={pub.code}
      status={
        <>
          <span>{module.title}</span>
          {status?.label ? <span className="text-muted">{status.label}</span> : null}
          {game.launchAt !== undefined ? null : game.pausedAt !== null ? (
            <span className="text-accent">Mola</span>
          ) : status?.deadline != null ? (
            <Countdown deadline={status.deadline} clock={clock} className="text-h3" />
          ) : null}
        </>
      }
    >
      {game.pub !== null ? (
        <Screen pub={game.pub} players={toPlayerInfos(pub)} clock={clock} />
      ) : (
        <Waiting title="Bu oyun gösterilemiyor" />
      )}
      {game.launchAt !== undefined ? <LaunchCountdown large launchAt={game.launchAt} clockOffset={view.clockOffset} title={module.title} /> : null}
      {rain}
    </Frame>
  );
}
