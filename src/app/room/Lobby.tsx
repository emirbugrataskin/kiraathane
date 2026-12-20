import { useEffect, useState, type FC } from 'react';
import { defaultPlayTime, formatPlayTime } from '../../games/recommend';
import { findGame, lobbyGames } from '../../games/registry';
import type { PlayTime, RegisteredGame } from '../../games/types';
import { CAY_COOLDOWN_MS, type RoomApi, type RoomView } from '../../room/types';
import { IconClock, IconTv } from '../../ui/icons';
import { DrinkCup } from '../../ui/cups';
import { useDrink } from '../../ui/drinkCore';
import { Scoreboard } from '../../ui/Scoreboard';
import { rankScores } from '../../ui/scores';
import { IkramBar } from '../../rewards/ui';
import { KupaArt } from '../../rewards/art';
import { usePara } from '../../rewards/para';
import { useDrinkCopy } from '../../ui/drinkCopy';
import { CopyLinkButton } from './CopyLinkButton';
import { PlayerVote, VoterFaces, VoteSummary } from './GameVote';
import { tallyVotes } from './voteTally';
import { MyName } from './MyName';
import { QrJoinToggle } from './QrJoin';
import { RoundTable } from './RoundTable';
import { tvUrl } from './shared';

/**
 * The host's settings form. A change takes a moment to come back from the engine; until it does
 * the form shows what was just picked, so a second change made right away builds on the first
 * instead of on the old values.
 */
export function HostSettings({ Form, value, onChange }: { Form: FC<{ value: unknown; onChange(v: unknown): void }>; value: unknown; onChange(v: unknown): void }) {
  const [draft, setDraft] = useState<{ base: unknown; value: unknown } | null>(null);
  const shown = draft !== null && draft.base === value ? draft.value : value;
  return (
    <Form
      value={shown}
      onChange={(next) => {
        setDraft({ base: value, value: next });
        onChange(next);
      }}
    />
  );
}

function CayButton({ onCall }: { onCall(): void }) {
  const [cooling, setCooling] = useState(false);
  const copy = useDrinkCopy();
  const drink = useDrink();
  useEffect(() => {
    if (!cooling) return;
    const timer = setTimeout(() => setCooling(false), CAY_COOLDOWN_MS);
    return () => clearTimeout(timer);
  }, [cooling]);
  return (
    <button
      type="button"
      className="btn btn--secondary btn--sm"
      disabled={cooling}
      onClick={() => {
        onCall();
        setCooling(true);
      }}
    >
      <span className="inline-block w-4" aria-hidden="true">
        <DrinkCup drink={drink} />
      </span>
      {cooling ? copy.calling : copy.call}
    </button>
  );
}

/** The host closes the kara tahta as a tournament: a confirm step, since the board starts over. */
export function CloseTournament({ onClose }: { onClose(): void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
      <span className="flex -space-x-2" aria-hidden="true">
        <KupaArt id="demlik" size={36} />
        <KupaArt id="tabak" size={40} />
        <KupaArt id="kasik" size={36} />
      </span>
      {confirming ? (
        <div className="btn-row">
          <span className="text-small">Kupalar dağıtılsın, kara tahta silinsin mi?</span>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => {
              onClose();
              setConfirming(false);
            }}
          >
            Evet, kupaları dağıt
          </button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setConfirming(false)}>
            Vazgeç
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setConfirming(true)}>
          Turnuvayı bitir
        </button>
      )}
    </div>
  );
}

export function PlayTimeLabel({ time }: { time: PlayTime | null }) {
  if (!time) return null;
  return (
    <span className="flex items-center gap-1.5 text-small text-muted" title="Bu masa ve ayarlarla tahmini süre">
      <IconClock width={16} height={16} />
      <span className="num">~{formatPlayTime(time)}</span>
    </span>
  );
}

/** The rules of the picked game, folded away until someone asks. Everyone at the table sees it. */
function HowToPlay({ game }: { game: RegisteredGame }) {
  const [open, setOpen] = useState(false);
  const steps = game.guide?.steps ?? [];
  return (
    <div className="border-t border-line pt-6">
      <button type="button" className="btn btn--secondary btn--sm" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Kuralları gizle' : `${game.title} nasıl oynanır?`}
      </button>
      {open ? (
        <ol className="kd-stagger mt-4 flex flex-col gap-3">
          {steps.map((step, i) => (
            <li key={step} className="flex items-start gap-3" style={{ '--i': i } as React.CSSProperties}>
              <span className="kd-step-no text-small">{i + 1}</span>
              <span className="pt-1.5">{step}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

/** The table between games: who is here, which game is next, and the running score. */
export function Lobby({ view, api }: { view: RoomView; api: RoomApi }) {
  const pub = view.pub;
  const para = usePara();
  if (!pub) return null;
  const isHost = api.host !== null;
  const host = api.host;
  const games = lobbyGames(import.meta.env.DEV);
  const selected = findGame(pub.selectedGameId);
  const online = pub.players.filter((p) => p.online).length;
  const hostName = pub.players.find((p) => p.id === pub.hostId)?.name ?? 'Masa sahibi';
  const SettingsForm = selected?.SettingsForm;
  const selectedTime = selected?.estimateMinutes && pub.settings !== null ? selected.estimateMinutes(pub.settings, Math.max(online, selected.minPlayers)) : null;

  const tally = tallyVotes(pub);
  const tooFew = selected ? online < selected.minPlayers : true;
  const tooMany = selected ? online > selected.maxPlayers : false;
  const startHint = !selected
    ? 'Bir oyun seç.'
    : tooFew
      ? `${selected.title} için en az ${selected.minPlayers} kişi gerekli.`
      : tooMany
        ? `${selected.title} en fazla ${selected.maxPlayers} kişiyle oynanır.`
        : null;

  return (
    <div className="grid animate-enter gap-12 lg:grid-cols-12 lg:gap-6">
      <section className="flex flex-col gap-8 lg:col-span-5" aria-labelledby="lobby-people">
        <div className="flex flex-col gap-4">
          <h1 id="lobby-people" className="text-h2">
            Masada {pub.players.length} kişi var
          </h1>
          <p className="text-lead">
            Masa kodu <span className="num text-accent">{pub.code}</span>. Kodu ya da bağlantıyı ekibinle paylaş.
          </p>
          <div className="btn-row">
            <CopyLinkButton code={pub.code} signKey={pub.hostSignKey} small />
            <a className="btn btn--secondary btn--sm" href={tvUrl(pub.code, pub.hostSignKey)} target="_blank" rel="noreferrer">
              <IconTv />
              Kıraathane TV’yi aç
            </a>
            <QrJoinToggle code={pub.code} signKey={pub.hostSignKey} />
          </div>
        </div>

        <RoundTable
          players={pub.players}
          drinks={pub.drinks}
          me={view.me}
          hostId={pub.hostId}
          onKick={host ? host.kick : undefined}
          label={`Masada ${pub.players.length} kişi`}
          centre={
            <>
              <span className="text-small text-muted">Masa kodu</span>
              <span className="rt__code">{pub.code}</span>
              {selected ? (
                <span className="text-small text-muted">
                  Sıradaki: <b className="font-semibold text-ink">{selected.title}</b>
                </span>
              ) : null}
            </>
          }
        />
        {host && pub.players.length > 1 ? <p className="-mt-4 text-center text-small text-muted">Birini masadan kaldırmak için sandalyesine dokun.</p> : null}
        {/* On a phone the vote comes right under the table, before treats and the rest. */}
        {isHost ? null : <PlayerVote pub={pub} me={view.me} api={api} className="lg:hidden" />}

        <MyName players={pub.players} me={view.me} api={api} />

        <div>
          <CayButton onCall={api.cay} />
        </div>

        <IkramBar pub={pub} me={view.me} api={api} />
      </section>

      <div className="flex flex-col gap-6 lg:col-span-7">
        {isHost ? null : <PlayerVote pub={pub} me={view.me} api={api} className="max-lg:hidden" />}
        <section className="card flex flex-col gap-6" aria-labelledby="lobby-game">
          <h2 id="lobby-game" className="text-h3">
            {isHost ? 'Sıradaki oyunu seç' : `Sıradaki oyun: ${selected?.title ?? '…'}`}
          </h2>

          {isHost ? <VoteSummary pub={pub} onPick={host?.selectGame} /> : null}

          {isHost ? (
            <div role="radiogroup" aria-labelledby="lobby-game" className="rows">
              {games.map((g) => {
                const checked = g.id === pub.selectedGameId;
                return (
                  <label key={g.id} className="cursor-pointer">
                    <input
                      type="radio"
                      name="game"
                      className="size-5 shrink-0 accent-accent"
                      checked={checked}
                      onChange={() => host?.selectGame(g.id)}
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium">{g.title}</span>
                      <span className="text-small text-muted">{g.description}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1 text-small text-muted">
                      {tally.byGame.has(g.id) ? (
                        <span className="flex items-center gap-2" aria-label={`${tally.byGame.get(g.id)?.length ?? 0} oy`}>
                          <VoterFaces voters={tally.byGame.get(g.id) ?? []} size={22} max={4} />
                          <span key={tally.byGame.get(g.id)?.length} className="vote-count vote-count--on num">
                            {tally.byGame.get(g.id)?.length}
                          </span>
                        </span>
                      ) : null}
                      <span className="num">
                        {g.minPlayers}–{g.maxPlayers} kişi
                      </span>
                      <PlayTimeLabel time={checked ? selectedTime : defaultPlayTime(g, Math.max(online, 1))} />
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p>{selected?.description}</p>
              <PlayTimeLabel time={selectedTime} />
            </div>
          )}

          {selected?.guide ? <HowToPlay key={selected.id} game={selected} /> : null}

          {isHost && selected && SettingsForm ? (
            <fieldset className="flex flex-col gap-4 border-t border-line pt-6">
              <legend className="sr-only">{selected.title} ayarları</legend>
              <HostSettings key={selected.id} Form={SettingsForm} value={pub.settings} onChange={(v) => host?.setSettings(selected.id, v)} />
            </fieldset>
          ) : null}

          {isHost ? (
            <div className="flex flex-col gap-3 border-t border-line pt-6">
              <button
                type="button"
                className="btn btn--primary"
                disabled={pub.starting || startHint !== null}
                onClick={() => host?.startGame()}
              >
                {pub.starting ? 'Sorular geliyor' : selected ? `${selected.title} oyununu başlat` : 'Oyunu başlat'}
              </button>
              {startHint ? <p className="text-small text-muted">{startHint}</p> : null}
            </div>
          ) : (
            <p className="border-t border-line pt-6 text-muted">
              {pub.starting
                ? 'Oyun başlıyor.'
                : pub.screen
                  ? 'Oyun TV ekranından başlatılınca burada açılacak.'
                  : `${hostName} oyunu başlatınca burada açılacak.`}
            </p>
          )}
        </section>

        {pub.session.gamesPlayed > 0 ? (
          <section className="card flex flex-col gap-4" aria-labelledby="lobby-board">
            <h2 id="lobby-board" className="text-h3">
              Kara tahta
            </h2>
            <Scoreboard rows={rankScores(pub.players, pub.session.totals, pub.session.last?.scores)} me={view.me} />
            <p className="text-small text-muted">{pub.session.gamesPlayed} oyun oynandı. Masa sahibi turnuvayı kapatınca ilk üçe kupa ve bonus {para.kisa} gider.</p>
            {host ? <CloseTournament onClose={host.closeTournament} /> : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
