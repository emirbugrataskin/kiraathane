import { useState } from 'react';
import { findGame } from '../../games/registry';
import type { HostCommands, RoomApi, RoomView } from '../../room/types';
import { IconPause, IconPlay, IconSkip, IconStop } from '../../ui/icons';
import { Scoreboard } from '../../ui/Scoreboard';
import { rankScores } from '../../ui/scores';
import { Waiting } from '../../ui/Waiting';
import { IkramBar } from '../../rewards/ui';
import { useGameClock } from '../clock';
import { LaunchCountdown } from './LaunchCountdown';
import { toPlayerInfos } from './shared';

/** The host's extra row under the game: it changes the flow, never what the host can see. */
export function HostBar({ host, paused, canSkip }: { host: HostCommands; paused: boolean; canSkip: boolean }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <span className="label">Masa sahibi</span>
      {confirming ? (
        <div className="btn-row">
          <span className="text-small">Oyun bitsin, puanlar yazılsın mı?</span>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => {
              host.endGame();
              setConfirming(false);
            }}
          >
            Evet, bitir
          </button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setConfirming(false)}>
            Vazgeç
          </button>
        </div>
      ) : (
        <div className="btn-row">
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => (paused ? host.resume() : host.pause())}>
            {paused ? <IconPlay /> : <IconPause />}
            {paused ? 'Devam et' : 'Duraklat'}
          </button>
          {canSkip ? (
            <button type="button" className="btn btn--secondary btn--sm" disabled={paused} onClick={() => host.skip()}>
              <IconSkip />
              Turu atla
            </button>
          ) : null}
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setConfirming(true)}>
            <IconStop />
            Oyunu bitir
          </button>
        </div>
      )}
    </div>
  );
}

/** A running game: the game's own player screen in the 720px seat column. */
export function GameScreen({ view, api }: { view: RoomView; api: RoomApi }) {
  const clock = useGameClock(view);
  const pub = view.pub;
  const game = pub?.game;
  if (!pub || !game) return null;
  const module = findGame(game.id);
  if (!module || game.pub === null) {
    return <Waiting title="Bu oyun açılamadı">Sayfayı yenile. Sorun sürerse masa sahibi oyunu bitirip yeniden başlatabilir.</Waiting>;
  }

  const launching = game.launchAt !== undefined;
  // Held still for the start countdown is not a "mola".
  const paused = game.pausedAt !== null && !launching;
  const spectator = !game.participants.includes(view.me);
  const Screen = module.PlayerScreen;

  return (
    <div className="seat flex flex-col gap-6">
      {paused ? (
        <p className="ground-inverse rounded-md px-4 py-3 text-center font-medium" role="status">
          Mola: masa sahibi oyunu duraklattı.
        </p>
      ) : null}
      {spectator ? (
        <p className="text-center text-muted" role="status">
          Bu oyunu izliyorsun. Sonraki oyunda yerin hazır.
        </p>
      ) : null}
      <div className={paused ? 'pointer-events-none opacity-60' : ''} inert={paused}>
        <Screen
          pub={game.pub}
          priv={spectator ? null : (view.priv ?? null)}
          me={view.me}
          players={toPlayerInfos(pub)}
          dispatch={api.dispatchGame}
          clock={clock}
        />
      </div>
      {api.host ? <HostBar host={api.host} paused={paused} canSkip={module.skip !== undefined} /> : null}
      {launching && game.launchAt !== undefined ? (
        <LaunchCountdown launchAt={game.launchAt} clockOffset={view.clockOffset} title={module.title} />
      ) : null}
    </div>
  );
}

/** After the last round: this game's ranking, then the table's running totals. */
export function GameOver({ view, api }: { view: RoomView; api: RoomApi }) {
  const pub = view.pub;
  const game = pub?.game;
  if (!pub || !game) return null;
  const module = findGame(game.id);
  const scores = game.scores ?? {};
  const inGame = pub.players.filter((p) => game.participants.includes(p.id));
  const rows = rankScores(inGame, scores);
  const top = rows[0];
  const winners = top ? rows.filter((r) => r.score === top.score) : [];
  const hostName = pub.players.find((p) => p.id === pub.hostId)?.name ?? 'Masa sahibi';
  const Summary = module?.Summary;
  // Team games say how they ended ("köy kazandı"); everything else is won on points.
  const ending = module?.resultTitle && game.pub !== null ? module.resultTitle(game.pub) : null;

  return (
    <div className="seat flex animate-enter flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="text-h2">
          {ending !== null
            ? `${module?.title ?? 'Oyun'} bitti: ${ending}`
            : winners.length === 1 && top
              ? `${module?.title ?? 'Oyun'} bitti: ${top.player.name} kazandı`
              : `${module?.title ?? 'Oyun'} bitti: masa berabere`}
        </h1>
        {top ? (
          <p className="text-lead">
            En yüksek puan <span className="num">{top.score.toLocaleString('tr-TR')}</span>.
          </p>
        ) : null}
      </div>

      <section className="ground-inverse card" aria-label="Bu oyunun puanları">
        <Scoreboard rows={rows} me={view.me} />
      </section>

      {Summary && game.pub !== null ? <Summary pub={game.pub} players={toPlayerInfos(pub)} stage={false} me={view.me} /> : null}

      <section className="card flex flex-col gap-4" aria-labelledby="over-board">
        <h2 id="over-board" className="text-h3">
          Kara tahta
        </h2>
        <Scoreboard rows={rankScores(pub.players, pub.session.totals, scores)} me={view.me} />
      </section>

      <IkramBar pub={pub} me={view.me} api={api} suggested={top?.player.id} title={top && top.player.id !== view.me ? `${top.player.name} kazandı, bir çay ısmarla` : 'İkram et'} />

      {api.host ? (
        <div className="btn-row">
          <button type="button" className="btn btn--primary" onClick={() => api.host?.playAgain()}>
            Tekrar oyna
          </button>
          <button type="button" className="btn btn--secondary" onClick={() => api.host?.backToLobby()}>
            Masaya dön
          </button>
        </div>
      ) : (
        <p className="text-muted">{pub.screen ? 'Sıradaki oyun TV ekranından seçilecek.' : `Sıradaki oyunu ${hostName} seçecek.`}</p>
      )}
    </div>
  );
}
