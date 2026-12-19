import { useId, type CSSProperties } from 'react';
import { findGame, lobbyGames } from '../../games/registry';
import type { PlayerId } from '../../games/types';
import type { PublicPlayer, PublicRoomState, RoomApi } from '../../room/types';
import { Avatar } from '../../ui/Avatar';
import { BardakBey } from '../../ui/BardakBey';
import { tallyVotes } from './voteTally';

/** The faces of everyone who voted for a game; each one pops in as the vote arrives. */
export function VoterFaces({ voters, size = 24, max = 8 }: { voters: PublicPlayer[]; size?: number; max?: number }) {
  if (voters.length === 0) return null;
  const shown = voters.slice(0, max);
  return (
    <span className="vote-faces" title={voters.map((v) => v.name).join(', ')}>
      {shown.map((v) => (
        <span key={v.id} className="vote-face">
          <Avatar name={v.name} color={v.color} size={size} />
        </span>
      ))}
      {voters.length > max ? <span className="vote-face vote-face--more num">+{voters.length - max}</span> : null}
    </span>
  );
}

function voteCount(n: number): string {
  return n === 0 ? 'oy yok' : `${n} oy`;
}

/**
 * "Ne oynayalım?": every player picks the game they would like next; everyone sees the votes
 * land live. The host still decides and starts the game.
 */
export function PlayerVote({ pub, me, api, className = '' }: { pub: PublicRoomState; me: PlayerId; api: RoomApi; className?: string }) {
  const titleId = useId();
  const games = lobbyGames(import.meta.env.DEV);
  const tally = tallyVotes(pub);
  const mine = pub.votes?.[me] ?? null;
  const online = pub.players.filter((p) => p.online).length;

  return (
    <section className={`card flex flex-col gap-5 ${className}`} aria-labelledby={titleId}>
      <div className="flex items-center gap-3">
        <BardakBey size={64} mood="dusunuyor" className="shrink-0" />
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="text-h3">
            Ne oynayalım?
          </h2>
          <p className="text-small text-muted">Gönlündeki oyuna dokun, masa oyları canlı görsün. Son karar yöneticide.</p>
        </div>
      </div>
      <div className="vote-grid" role="group" aria-labelledby={titleId}>
        {games.map((g, i) => {
          const voters = tally.byGame.get(g.id) ?? [];
          const picked = mine === g.id;
          const leading = tally.leaders.includes(g.id);
          const fits = online >= g.minPlayers && online <= g.maxPlayers;
          return (
            <button
              key={g.id}
              type="button"
              className={`vote-tile ${leading ? 'vote-tile--lead' : ''} ${fits ? '' : 'vote-tile--off'}`}
              style={{ '--i': i } as CSSProperties}
              aria-pressed={picked}
              aria-label={`${g.title}, ${voteCount(voters.length)}${picked ? ', senin oyun' : ''}${g.id === pub.selectedGameId ? ', yönetici seçti' : ''}`}
              onClick={() => api.vote(picked ? null : g.id)}
            >
              {leading ? <span className="vote-ribbon">Masanın gözdesi</span> : null}
              <span className="font-display text-lead font-bold leading-tight">{g.title}</span>
              <span className="text-small text-muted">
                <span className="num">
                  {g.minPlayers}–{g.maxPlayers}
                </span>{' '}
                kişi{g.id === pub.selectedGameId ? ' · yönetici seçti' : ''}
              </span>
              <span className="mt-auto flex min-h-7 items-center justify-between gap-2 pt-2">
                <VoterFaces voters={voters} size={22} max={5} />
                {voters.length > 0 ? (
                  <span key={voters.length} className="vote-count vote-count--on num">
                    {voters.length}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      {mine ? <p className="text-small text-muted">Oyunu geri almak için aynı karta tekrar dokun.</p> : null}
    </section>
  );
}

/** The host's view of the votes: who wants what, and a one-tap way to pick the favourite. */
export function VoteSummary({ pub, onPick }: { pub: PublicRoomState; onPick?: (gameId: string) => void }) {
  const tally = tallyVotes(pub);
  if (tally.total === 0) {
    return <p className="text-small text-muted">Masadakiler telefonlarından oy verince burada görünecek.</p>;
  }
  const lead = tally.leaders.map((id) => findGame(id)?.title ?? id);
  const selectedLeads = tally.leaders.includes(pub.selectedGameId);
  const single = tally.leaders.length === 1 ? tally.leaders[0] : undefined;
  return (
    <div className="vote-summary" role="status">
      <BardakBey size={52} mood={selectedLeads ? 'masallah' : 'dusunuyor'} className="shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-display font-bold">
          {selectedLeads ? 'Masa da bunu istiyor!' : `Masanın gözdesi: ${lead.join(', ')}`}
        </span>
        <span className="text-small text-muted">
          {tally.total} kişi oy verdi{tally.leaders.length > 1 ? ', oylar berabere' : `, en çok ${tally.top} oy`}.
        </span>
      </div>
      {!selectedLeads && single && onPick ? (
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => onPick(single)}>
          Gözdeyi seç
        </button>
      ) : null}
    </div>
  );
}

/** Kıraathane TV: the votes as a little leaderboard, bars growing as votes come in. */
export function VoteBoard({ pub }: { pub: PublicRoomState }) {
  const tally = tallyVotes(pub);
  const rows = [...tally.byGame].sort((a, b) => b[1].length - a[1].length).slice(0, 3);
  return (
    <section className="card flex flex-col gap-4" aria-labelledby="tv-vote">
      <div className="flex items-center gap-3">
        <BardakBey size={72} mood={rows.length > 0 ? 'sayiyor' : 'dusunuyor'} className="shrink-0" />
        <div>
          <h2 id="tv-vote" className="text-h3">
            Ne oynayalım?
          </h2>
          <p className="text-muted">{rows.length > 0 ? `${tally.total} oy geldi. Son söz yöneticide.` : 'Telefonundan gönlündeki oyuna dokun.'}</p>
        </div>
      </div>
      {rows.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {rows.map(([id, voters]) => (
            <li key={id} className="vote-bar">
              <span className="flex items-center gap-3">
                <span className="min-w-0 flex-1 truncate font-display text-lead font-bold">
                  {findGame(id)?.title ?? id}
                  {tally.leaders.includes(id) ? <span className="vote-ribbon vote-ribbon--inline">gözde</span> : null}
                </span>
                <VoterFaces voters={voters} size={26} max={6} />
                <span key={voters.length} className="vote-count vote-count--on num">
                  {voters.length}
                </span>
              </span>
              <span className="vote-bar__track">
                <span className="vote-bar__fill" style={{ width: `${(voters.length / Math.max(1, tally.top)) * 100}%` }} />
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
