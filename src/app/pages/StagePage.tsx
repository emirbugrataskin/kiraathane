import { Navigate, useParams } from 'react-router';
import { findGame } from '../../games/registry';
import { isRoomCode, sanitizeRoomCode } from '../../lib/id';
import { upperTr } from '../../lib/text';
import type { Identity } from '../../room/identity';
import type { RoomView } from '../../room/types';
import { Avatar } from '../../ui/Avatar';
import { CayRain } from '../../ui/CayRain';
import { Countdown } from '../../ui/Countdown';
import { QrCode } from '../../ui/QrCode';
import { TeaGlass } from '../../ui/icons';
import { Scoreboard } from '../../ui/Scoreboard';
import { rankScores } from '../../ui/scores';
import { Waiting } from '../../ui/Waiting';
import { RewardsLayer } from '../../rewards/RewardsLayer';
import { useGameClock } from '../clock';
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
        <Waiting title={error ?? 'Kıraathane TV açılıyor'} />
      </Frame>
    );
  }
  return <Stage code={code} identity={identity} />;
}

function Frame({ code, children, status }: { code: string; children: React.ReactNode; status?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <div className="wrap flex h-[var(--nav)] items-center justify-between gap-6">
          <span className="wordmark">
            <TeaGlass size={20} />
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

function StageContent({ view }: { view: RoomView }) {
  const clock = useGameClock(view);
  const pub = view.pub;
  if (!pub) return null;
  const game = pub.game;
  const module = game ? findGame(game.id) : undefined;
  const caller = pub.cay ? (pub.players.find((p) => p.id === pub.cay?.by)?.name ?? null) : null;
  const rain = (
    <>
      <CayRain cay={pub.cay} callerName={caller} />
      <RewardsLayer pub={pub} me={view.me} stage />
    </>
  );

  if (!game || !module) {
    const url = joinUrl(pub.code);
    return (
      <Frame code={pub.code}>
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-6">
          <div className="flex flex-col gap-8 lg:col-span-7">
            <h1 className="text-h2">Telefonla okut ya da kodu yaz</h1>
            <div className="flex flex-wrap items-center gap-10">
              <div className="ground-inverse animate-pop rounded-lg p-4">
                <QrCode value={url} size={260} label={`${pub.code} masasına katılma bağlantısının QR kodu`} />
              </div>
              <div className="flex flex-col gap-4">
                <p className="num text-tv leading-none tracking-[0.12em] text-accent">{pub.code}</p>
                <p className="max-w-[32ch] break-all text-lead">{url.replace(/^https?:\/\//, '')}</p>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-6 lg:col-span-5">
            <h2 className="text-h3">Masada {pub.players.length} kişi var</h2>
            <ul className="flex flex-wrap gap-3">
              {pub.players.map((p) => (
                <li key={p.id} className="flex animate-pop items-center gap-3 rounded-full border border-line py-2 pl-2 pr-5 text-lead">
                  <Avatar name={p.name} color={p.color} size={36} dim={!p.online} />
                  <span className={p.online ? '' : 'text-muted'}>{p.name}</span>
                </li>
              ))}
            </ul>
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
          {game.pausedAt !== null ? (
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
      {rain}
    </Frame>
  );
}
