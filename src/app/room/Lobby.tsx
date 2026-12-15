import { useEffect, useState, type FC } from 'react';
import { findGame, lobbyGames } from '../../games/registry';
import { CAY_COOLDOWN_MS, type RoomApi, type RoomView } from '../../room/types';
import { Avatar } from '../../ui/Avatar';
import { IconTv, TeaGlass } from '../../ui/icons';
import { Scoreboard } from '../../ui/Scoreboard';
import { rankScores } from '../../ui/scores';
import { IkramBar } from '../../rewards/ui';
import { KupaArt } from '../../rewards/art';
import { CopyLinkButton } from './CopyLinkButton';
import { tvUrl } from './shared';

/**
 * The host's settings form. A change takes a moment to come back from the engine; until it does
 * the form shows what was just picked, so a second change made right away builds on the first
 * instead of on the old values.
 */
function HostSettings({ Form, value, onChange }: { Form: FC<{ value: unknown; onChange(v: unknown): void }>; value: unknown; onChange(v: unknown): void }) {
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
      <TeaGlass size={14} plain />
      {cooling ? 'Çaylar geliyor' : 'Çaycııı!'}
    </button>
  );
}

/** The host closes the kara tahta as a tournament: a confirm step, since the board starts over. */
function CloseTournament({ onClose }: { onClose(): void }) {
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

/** The table between games: who is here, which game is next, and the running score. */
export function Lobby({ view, api }: { view: RoomView; api: RoomApi }) {
  const pub = view.pub;
  if (!pub) return null;
  const isHost = api.host !== null;
  const host = api.host;
  const games = lobbyGames(import.meta.env.DEV);
  const selected = findGame(pub.selectedGameId);
  const online = pub.players.filter((p) => p.online).length;
  const hostName = pub.players.find((p) => p.id === pub.hostId)?.name ?? 'Masa sahibi';
  const SettingsForm = selected?.SettingsForm;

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
            <CopyLinkButton code={pub.code} small />
            <a className="btn btn--secondary btn--sm" href={tvUrl(pub.code)} target="_blank" rel="noreferrer">
              <IconTv />
              Kıraathane TV’yi aç
            </a>
          </div>
        </div>

        <ul className="rows">
          {pub.players.map((p) => (
            <li key={p.id}>
              <Avatar name={p.name} color={p.color} dim={!p.online} />
              <span className="min-w-0 flex-1 truncate">
                <span className={p.online ? '' : 'text-muted'}>{p.name}</span>
                {p.id === view.me ? <span className="text-muted"> (sen)</span> : null}
                {!p.online ? <span className="text-small text-muted"> çay almaya gitti…</span> : null}
              </span>
              {p.id === pub.hostId ? <span className="pill">Masa sahibi</span> : null}
              {host && p.id !== pub.hostId ? (
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => host.kick(p.id)}>
                  Masadan kaldır
                </button>
              ) : null}
            </li>
          ))}
        </ul>

        <div>
          <CayButton onCall={api.cay} />
        </div>

        <IkramBar pub={pub} me={view.me} api={api} />
      </section>

      <div className="flex flex-col gap-6 lg:col-span-7">
        <section className="card flex flex-col gap-6" aria-labelledby="lobby-game">
          <h2 id="lobby-game" className="text-h3">
            {isHost ? 'Sıradaki oyunu seç' : `Sıradaki oyun: ${selected?.title ?? '…'}`}
          </h2>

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
                    <span className="num shrink-0 text-small text-muted">
                      {g.minPlayers}–{g.maxPlayers} kişi
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <p>{selected?.description}</p>
          )}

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
              {pub.starting ? 'Oyun başlıyor.' : `${hostName} oyunu başlatınca burada açılacak.`}
            </p>
          )}
        </section>

        {pub.session.gamesPlayed > 0 ? (
          <section className="card flex flex-col gap-4" aria-labelledby="lobby-board">
            <h2 id="lobby-board" className="text-h3">
              Kara tahta
            </h2>
            <Scoreboard rows={rankScores(pub.players, pub.session.totals, pub.session.last?.scores)} me={view.me} />
            <p className="text-small text-muted">{pub.session.gamesPlayed} oyun oynandı. Masa sahibi turnuvayı kapatınca ilk üçe kupa ve bonus pul gider.</p>
            {host ? <CloseTournament onClose={host.closeTournament} /> : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
