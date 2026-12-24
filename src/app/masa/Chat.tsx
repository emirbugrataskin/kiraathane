import { useEffect, useRef, useState, type FormEvent } from 'react';
import { IkramArt } from '../../rewards/art';
import { findIkram, IKRAM_COOLDOWN_MS, IKRAMLAR } from '../../rewards/catalog';
import { usePara } from '../../rewards/para';
import { ParaIcon } from '../../rewards/paraUi';
import { useKese } from '../../rewards/useKese';
import { CHAT_LENGTH, OYUNCU_LAFLARI, SEYIRCI_LAFLARI, WATCHER_COOLDOWN_MS, type ChatLine, type MasaState } from '../../room/masa';
import type { PublicPlayer, RoomApi } from '../../room/types';
import { IconSend } from '../../ui/icons';

/** What was said and treated at this table, newest at the bottom. */
export function ChatLog({ chat, me }: { chat: ChatLine[]; me: string }) {
  const ref = useRef<HTMLOListElement>(null);
  const last = chat.at(-1)?.n ?? 0;
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [last]);
  return (
    <ol ref={ref} className="sohbet__liste" aria-live="polite" aria-label="Sohbet" tabIndex={0}>
      {chat.length === 0 ? <li className="sohbet__olay">Henüz laf atan yok.</li> : null}
      {chat.map((line) => {
        if (line.t === 'olay')
          return (
            <li key={line.n} className="sohbet__olay">
              {line.text}
            </li>
          );
        if (line.t === 'ikram')
          return (
            <li key={line.n} className="sohbet__olay">
              <IkramArt id={line.item} size={28} />
              {line.by === me ? `${line.to} için ${findIkram(line.item)?.accusative ?? ''} ısmarladın` : `${line.name}, ${line.to} için ${findIkram(line.item)?.accusative ?? ''} ısmarladı`}
            </li>
          );
        return (
          <li key={line.n} className={`sohbet__soz ${line.by === me ? 'sohbet__soz--ben' : ''}`}>
            {line.by === me ? null : <span className="sohbet__kim">{line.name}</span>}
            {line.text}
          </li>
        );
      })}
    </ol>
  );
}

/** One tap each: the only way a watcher can speak, a shortcut for the ones playing. */
export function Phrases({ seated, api }: { seated: boolean; api: RoomApi }) {
  const [cooling, setCooling] = useState(false);
  useEffect(() => {
    if (!cooling) return;
    const t = setTimeout(() => setCooling(false), seated ? 900 : WATCHER_COOLDOWN_MS);
    return () => clearTimeout(t);
  }, [cooling, seated]);
  return (
    <div className="flex flex-wrap gap-2">
      {(seated ? OYUNCU_LAFLARI : SEYIRCI_LAFLARI).map((text, i) => (
        <button
          key={text}
          type="button"
          className="cip cip--ince"
          disabled={cooling}
          onClick={() => {
            api.masa({ k: 'laf', i });
            setCooling(true);
          }}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function SayForm({ api }: { api: RoomApi }) {
  const [text, setText] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim() === '') return;
    api.masa({ k: 'sohbet', text });
    setText('');
  };
  return (
    <form className="flex gap-2" onSubmit={submit}>
      <input className="input min-w-0 flex-1" aria-label="Mesajın" placeholder="Laf at…" value={text} maxLength={CHAT_LENGTH} autoComplete="off" enterKeyHint="send" onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="btn btn--primary masa-gonder" aria-label="Gönder">
        <IconSend />
      </button>
    </form>
  );
}

/** Treat someone who is playing: the rival, or for a watcher either of them. */
export function IkramRow({ masa, players, me, api }: { masa: MasaState; players: PublicPlayer[]; me: string; api: RoomApi }) {
  const pul = useKese((s) => s.kese.pul);
  const para = usePara();
  const [picked, setPicked] = useState<string | null>(null);
  const [cooling, setCooling] = useState(false);
  useEffect(() => {
    if (!cooling) return;
    const t = setTimeout(() => setCooling(false), IKRAM_COOLDOWN_MS);
    return () => clearTimeout(t);
  }, [cooling]);
  const others = players.filter((p) => p.id !== me && masa.seats.includes(p.id));
  const to = others.find((p) => p.id === picked) ?? others[0];
  if (!to) return null;
  return (
    <section className="flex flex-col gap-3 border-t-2 border-line pt-3" aria-labelledby="masa-ikram">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="masa-ikram" className="text-lead">
          {others.length > 1 ? 'İkram et' : `${to.name} için ikram`}
        </h3>
        <span className="flex items-center gap-1.5 text-small font-medium">
          <ParaIcon size={18} />
          Kesende <span className="num">{pul}</span>
        </span>
      </div>
      {others.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kime?">
          {others.map((p) => (
            <button key={p.id} type="button" aria-pressed={p.id === to.id} className={`cip cip--ince ${p.id === to.id ? 'cip--on' : ''}`} onClick={() => setPicked(p.id)}>
              {p.name}
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-4 gap-2">
        {IKRAMLAR.map((item) => (
          <button
            key={item.id}
            type="button"
            className="masa-ikram"
            disabled={cooling || pul < item.price}
            title={pul < item.price ? `${item.price} ${para.kisa} gerekli` : undefined}
            onClick={() => {
              api.ikram(to.id, item.id);
              setCooling(true);
            }}
          >
            <IkramArt id={item.id} size={38} />
            <span className="masa-ikram__ad">{item.name}</span>
            <span className="num text-label">{item.price}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
