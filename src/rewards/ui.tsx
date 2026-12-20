import { useEffect, useRef, useState } from 'react';
import type { PlayerId } from '../games/types';
import type { PublicRoomState, RoomApi } from '../room/types';
import { Avatar } from '../ui/Avatar';
import { IconX } from '../ui/icons';
import { IkramArt, KupaArt } from './art';
import { usePara } from './para';
import { ParaIcon } from './paraUi';
import { IKRAM_COOLDOWN_MS, IKRAMLAR, KUPALAR, type IkramId } from './catalog';
import { useKese } from './useKese';

const fmt = (n: number) => n.toLocaleString('tr-TR');

/** Where flying pul land: the kese button in the header. */
export const KESE_BUTTON_ID = 'kese-button';

/** The header's kese: pul count with a little bump whenever it changes. Opens the kese sheet. */
export function KeseButton() {
  const pul = useKese((s) => s.kese.pul);
  const para = usePara();
  const [open, setOpen] = useState(false);
  const last = useRef(pul);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (pul === last.current) return;
    last.current = pul;
    const t = setTimeout(() => setBump((b) => b + 1), 0);
    return () => clearTimeout(t);
  }, [pul]);
  return (
    <>
      <button
        id={KESE_BUTTON_ID}
        type="button"
        className="btn btn--secondary btn--sm"
        aria-label={`Kesem: ${fmt(pul)} ${para.ad}`}
        onClick={() => setOpen(true)}
      >
        <span key={bump} className={bump > 0 ? 'inline-flex animate-bump' : 'inline-flex'}>
          <ParaIcon size={22} />
        </span>
        <span className="num">{fmt(pul)}</span>
        <span className="hidden sm:inline">{para.kisa}</span>
      </button>
      {open ? <KeseSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** Everything in the kese: pul, the trophy shelf, treats received and the latest lines. */
export function KeseSheet({ onClose }: { onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const kese = useKese((s) => s.kese);
  const para = usePara();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="kese-title" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="animate-float">
              <ParaIcon size={64} />
            </span>
            <div>
              <h2 id="kese-title" className="text-h3">
                Kesen
              </h2>
              <p className="text-lead">
                <span className="num text-accent">{fmt(kese.pul)}</span> {para.ad}
              </p>
            </div>
          </div>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => ref.current?.close()} aria-label="Keseyi kapat">
            <IconX />
          </button>
        </div>

        <section className="flex flex-col gap-3" aria-labelledby="kese-kupa">
          <h3 id="kese-kupa" className="label">
            Kupa rafı
          </h3>
          <ul className="grid grid-cols-3 gap-3">
            {KUPALAR.map((k) => {
              const n = kese.kupa[k.id];
              return (
                <li key={k.id} className={`flex flex-col items-center gap-1 rounded-md border border-line p-3 text-center ${n ? '' : 'opacity-40 grayscale'}`}>
                  <KupaArt id={k.id} size={56} />
                  <span className="text-small">{k.name}</span>
                  <span className="num text-small text-muted">× {n}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="kese-ikram">
          <h3 id="kese-ikram" className="label">
            Sana ısmarlananlar
          </h3>
          <ul className="grid grid-cols-4 gap-3">
            {IKRAMLAR.map((i) => (
              <li key={i.id} className={`flex flex-col items-center gap-1 text-center ${kese.alinan[i.id] ? '' : 'opacity-40'}`}>
                <IkramArt id={i.id} size={40} />
                <span className="text-small">
                  {i.name} <span className="num text-muted">× {kese.alinan[i.id]}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="kese-log">
          <h3 id="kese-log" className="label">
            Son hareketler
          </h3>
          {kese.log.length === 0 ? (
            <p className="text-small text-muted">
              Hoş geldin {para.senin} kesende. Oyun bitirdikçe {para.kisa} kazanırsın; masadakilere çay, simit ısmarlayabilirsin.
            </p>
          ) : (
            <ul className="rows text-small">
              {kese.log.slice(0, 8).map((line, i) => (
                <li key={`${line.at}-${i}`}>
                  <span className="min-w-0 flex-1">{line.text}</span>
                  {line.pul !== 0 ? (
                    <span className={`num ${line.pul > 0 ? 'text-accent' : 'text-muted'}`}>
                      {line.pul > 0 ? '+' : '−'}
                      {fmt(Math.abs(line.pul))}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="text-small text-muted">
          Oyun bitince 1. <span className="num">10</span>, 2. <span className="num">6</span>, 3. <span className="num">4</span>, diğerleri{' '}
          <span className="num">2</span> {para.kisa} alır. Masa sahibi turnuvayı kapatınca ilk üçe kupa ve bonus {para.kisa}.
        </p>
      </div>
    </dialog>
  );
}

/**
 * Treat someone at the table. Pick a person, then a treat: it flies onto everyone's screen and
 * the price comes out of your kese.
 */
export function IkramBar({ pub, me, api, suggested, title = 'İkram et' }: { pub: PublicRoomState; me: PlayerId; api: RoomApi; suggested?: PlayerId; title?: string }) {
  const pul = useKese((s) => s.kese.pul);
  const para = usePara();
  const others = pub.players.filter((p) => p.id !== me);
  const [picked, setPicked] = useState<PlayerId | null>(null);
  const [sent, setSent] = useState<IkramId | null>(null);
  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(null), IKRAM_COOLDOWN_MS);
    return () => clearTimeout(t);
  }, [sent]);

  if (others.length === 0) return null;
  const fallback = suggested && suggested !== me && others.some((p) => p.id === suggested) ? suggested : (others.find((p) => p.online) ?? others[0])?.id;
  const to = picked && others.some((p) => p.id === picked) ? picked : fallback;
  const toName = others.find((p) => p.id === to)?.name ?? '';

  return (
    <section className="card flex flex-col gap-4" aria-labelledby="ikram-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ikram-title" className="text-h3">
          {title}
        </h2>
        <span className="flex items-center gap-2 text-small text-muted">
          <ParaIcon size={18} />
          Kesende <span className="num text-ink">{fmt(pul)}</span> {para.kisa}
        </span>
      </div>
      <div role="radiogroup" aria-label="Kime ısmarlıyorsun?" className="flex flex-wrap gap-2">
        {others.map((p) => {
          const on = p.id === to;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPicked(p.id)}
              className={`pill gap-2 pl-1 transition-colors ${on ? 'border-accent bg-accent text-accent-ink' : ''}`}
            >
              <Avatar name={p.name} color={p.color} size={24} dim={!p.online} />
              {p.name}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {IKRAMLAR.map((item) => {
          const short = pul < item.price;
          return (
            <button
              key={item.id}
              type="button"
              className="ikram-tile"
              disabled={!to || short || sent !== null}
              title={short ? `${item.name} için ${item.price} ${para.kisa} gerekli` : undefined}
              onClick={() => {
                if (!to) return;
                api.ikram(to, item.id);
                setSent(item.id);
              }}
            >
              <IkramArt id={item.id} size={48} />
              <span className="font-medium">{item.name}</span>
              <span className="flex items-center gap-1 text-small text-muted">
                <span className="num">{item.price}</span> {para.kisa}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-small text-muted" role="status">
        {sent ? `${toName} için ${IKRAMLAR.find((i) => i.id === sent)?.accusative ?? ''} yolda.` : `Seçtiğin ikram ${toName} ve bütün masanın ekranına düşer.`}
      </p>
    </section>
  );
}
