import { useEffect, useState } from 'react';
import { findGame, lobbyGames } from '../../games/registry';
import type { HostCommands, RoomView } from '../../room/types';
import { IconTv } from '../../ui/icons';
import { HostBar } from './GameScreen';
import { VoteSummary } from './GameVote';
import { tallyVotes } from './voteTally';
import { CloseTournament, HostSettings, PlayTimeLabel } from './Lobby';

type Phase = 'lobby' | 'running' | 'over';

function phaseOf(view: RoomView): Phase {
  const game = view.pub?.game;
  if (!game) return 'lobby';
  return game.finished ? 'over' : 'running';
}

function FullScreenButton() {
  const [full, setFull] = useState(() => document.fullscreenElement !== null);
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  if (!document.fullscreenEnabled) return null;
  return (
    <button
      type="button"
      className="btn btn--secondary btn--sm"
      onClick={() => void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined)}
    >
      {full ? 'Tam ekrandan çık' : 'Tam ekran'}
    </button>
  );
}

/**
 * The remote of a TV masası: this tab shows the TV, and the host drives the game flow from this
 * panel in its corner. The host has no seat, so there is nothing to answer here: only choose,
 * start, pause and wrap up. It folds away while a game runs so the screen stays clean.
 */
export function ScreenControls({ view, host }: { view: RoomView; host: HostCommands }) {
  const phase = phaseOf(view);
  const [open, setOpen] = useState(phase !== 'running');
  const [seenPhase, setSeenPhase] = useState(phase);
  if (seenPhase !== phase) {
    setSeenPhase(phase);
    setOpen(phase !== 'running');
  }

  useEffect(() => {
    if (!open) return;
    document.body.classList.add('has-remote');
    return () => document.body.classList.remove('has-remote');
  }, [open]);

  const pub = view.pub;
  if (!pub) return null;

  if (!open) {
    return (
      <button type="button" className="remote__toggle btn btn--secondary" aria-expanded={false} onClick={() => setOpen(true)}>
        <IconTv />
        Yönetici paneli
      </button>
    );
  }

  const selected = findGame(pub.selectedGameId);
  const online = pub.players.filter((p) => p.online).length;
  const SettingsForm = selected?.SettingsForm;
  const time = selected?.estimateMinutes && pub.settings !== null ? selected.estimateMinutes(pub.settings, Math.max(online, selected.minPlayers)) : null;
  const startHint = !selected
    ? 'Bir oyun seç.'
    : online < selected.minPlayers
      ? `${selected.title} için en az ${selected.minPlayers} kişi gerekli (masada ${online}).`
      : online > selected.maxPlayers
        ? `${selected.title} en fazla ${selected.maxPlayers} kişiyle oynanır.`
        : null;
  const game = pub.game;
  const module = game ? findGame(game.id) : undefined;
  const tally = tallyVotes(pub);
  const votesFor = (id: string) => {
    const n = tally.byGame.get(id)?.length ?? 0;
    return n > 0 ? ` · ${n} oy` : '';
  };

  return (
    <section className="remote flex flex-col gap-5 p-5" aria-labelledby="remote-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="remote-title" className="text-h3">
          Yönetici paneli
        </h2>
        <button type="button" className="btn btn--secondary btn--sm" aria-expanded={true} onClick={() => setOpen(false)}>
          Gizle
        </button>
      </div>

      {phase === 'lobby' ? (
        <>
          <div className="field">
            <label htmlFor="remote-game">Sıradaki oyun</label>
            <select id="remote-game" className="input" value={pub.selectedGameId} disabled={pub.starting} onChange={(e) => host.selectGame(e.target.value)}>
              {lobbyGames(import.meta.env.DEV).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.minPlayers}–{g.maxPlayers} kişi){votesFor(g.id)}
                </option>
              ))}
            </select>
            <PlayTimeLabel time={time} />
          </div>
          <VoteSummary pub={pub} onPick={host.selectGame} />
          {selected && SettingsForm ? (
            <fieldset className="flex flex-col gap-4 border-t border-line pt-4">
              <legend className="sr-only">{selected.title} ayarları</legend>
              <HostSettings key={selected.id} Form={SettingsForm} value={pub.settings} onChange={(v) => host.setSettings(selected.id, v)} />
            </fieldset>
          ) : null}
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <button type="button" className="btn btn--primary" disabled={pub.starting || startHint !== null} onClick={() => host.startGame()}>
              {pub.starting ? 'Sorular geliyor' : selected ? `${selected.title} oyununu başlat` : 'Oyunu başlat'}
            </button>
            <p className="text-small text-muted">
              {startHint ?? 'Bu ekran oyuna katılmaz. Sen de oynayacaksan telefonundan QR kodu okut.'}
            </p>
          </div>
          {pub.session.gamesPlayed > 0 ? <CloseTournament onClose={host.closeTournament} /> : null}
        </>
      ) : phase === 'running' && game ? (
        <HostBar host={host} paused={game.pausedAt !== null && game.launchAt === undefined} canSkip={module?.skip !== undefined} />
      ) : (
        <div className="btn-row">
          <button type="button" className="btn btn--primary" onClick={() => host.playAgain()}>
            Tekrar oyna
          </button>
          <button type="button" className="btn btn--secondary" onClick={() => host.backToLobby()}>
            Masaya dön
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <FullScreenButton />
        {phase === 'lobby' && pub.players.length > 0 ? <span className="text-small text-muted">Birini kaldırmak için masadaki sandalyesine dokun.</span> : null}
      </div>
    </section>
  );
}
