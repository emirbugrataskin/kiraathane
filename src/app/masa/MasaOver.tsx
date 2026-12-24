import type { MasaSpec } from '../../games/types';
import { IkramArt } from '../../rewards/art';
import { findIkram } from '../../rewards/catalog';
import { usePara } from '../../rewards/para';
import { hasFreeSeat, isSeated, type MasaState } from '../../room/masa';
import type { PublicRoomState, RoomApi } from '../../room/types';
import { Mascot } from '../../ui/Mascot';
import { CopyLinkButton } from '../room/CopyLinkButton';

/** The end of a game: who won, who pays for the tea, and another round. */
export function MasaOver({ pub, masa, me, spec, title, api }: { pub: PublicRoomState; masa: MasaState; me: string; spec: MasaSpec<unknown>; title: string; api: RoomApi }) {
  const para = usePara();
  const game = pub.game;
  if (!game || game.pub === null) return null;
  const nameOf = (id: string) => pub.players.find((p) => p.id === id)?.name ?? 'Rakip';
  const scores = game.scores ?? {};
  const top = Math.max(...game.participants.map((id) => scores[id] ?? 0));
  const winners = game.participants.filter((id) => (scores[id] ?? 0) === top);
  const winner = winners.length === 1 ? winners[0] : undefined;
  const losers = game.participants.filter((id) => id !== winner);
  const ending = spec.ending(game.pub);
  const seated = isSeated(masa, me);
  const free = hasFreeSeat(masa);
  const asked = masa.again.includes(me);
  const rivalAsked = masa.again.find((id) => id !== me);
  const waitingFor = masa.seats.filter((id) => id !== null && id !== me && !masa.again.includes(id)).map((id) => nameOf(id ?? ''));
  const board = game.participants.map((id) => pub.session.totals[id] ?? 0);
  const iWon = winner === me;
  // The one who looks at the screen and lost sees their own cup tip over.
  const big = winner ?? game.participants[0] ?? me;

  return (
    <div className="bitis" role="status">
      <div className="bitis__sahne" aria-hidden="true">
        <Mascot size={150} mood={winner === undefined ? 'selam' : 'tebrikler'} drink={pub.drinks?.[big] ?? 'cay'} name={nameOf(big)} />
        {losers[0] ? (
          <span className={winner === undefined ? '' : 'bitis__yenilen'}>
            <Mascot size={winner === undefined ? 150 : 100} mood={winner === undefined ? 'selam' : 'hayaksi'} drink={pub.drinks?.[winner === undefined ? (game.participants[1] ?? me) : losers[0]] ?? 'cay'} name={nameOf(losers[0])} />
          </span>
        ) : null}
        {ending ? <span className={`cm-stamp bitis__damga ${winner !== undefined && seated && !iWon ? 'cm-stamp--lose' : ''}`}>{ending.stamp}</span> : null}
      </div>
      <h2 className="text-h2">
        {winner === undefined ? (losers.length > winners.length ? `${winners.map(nameOf).join(' ve ')} birinci` : `${title} berabere bitti`) : iWon ? 'Kazandın!' : `${nameOf(winner)} kazandı`}
        {pub.session.gamesPlayed > 1 ? <span className="bitis__skor num"> {board.join('–')}</span> : null}
      </h2>
      {ending ? <p>{ending.text}</p> : null}

      {masa.stake && winner !== undefined && losers[0] ? (
        <div className="bitis__hesap">
          <IkramArt id="cay" size={56} />
          <p>
            <b>Çaylar {losers.map(nameOf).join(' ve ')} hesabına.</b>
            <br />
            Hesap kesildi: {findIkram('cay')?.price ?? 2} {para.kisa}, çay {iWon ? 'senin önünde' : `${nameOf(winner)} masasında`}.
          </p>
        </div>
      ) : null}

      {seated && !free ? (
        <div className="flex w-full max-w-[420px] flex-col gap-3">
          {rivalAsked && !asked ? <p className="font-bold">{nameOf(rivalAsked)} rövanş istiyor!</p> : null}
          <button type="button" className={`btn btn--primary btn--wide ${rivalAsked && !asked ? 'bitis__davet' : ''}`} disabled={asked} onClick={() => api.masa({ k: 'rovans' })}>
            {asked ? `${waitingFor.join(', ') || 'Rakip'} bekleniyor…` : 'Rövanş'}
          </button>
          {masa.queue.length > 0 ? (
            <button type="button" className="btn masa-btn masa-btn--quiet btn--wide" onClick={() => api.masa({ k: 'kalk' })}>
              Sıradakine yer ver ({nameOf(masa.queue[0] ?? '')})
            </button>
          ) : null}
        </div>
      ) : seated ? (
        <div className="flex flex-col items-center gap-2">
          <p className="font-bold">Karşın boş. Yeni rakip bekleniyor…</p>
          <CopyLinkButton code={pub.code} signKey={pub.hostSignKey} small />
        </div>
      ) : null}
    </div>
  );
}
