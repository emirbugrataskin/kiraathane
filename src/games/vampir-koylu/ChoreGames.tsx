import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CayArt, DemlikArt, KasikArt, LokumArt, SimitArt, UcgenPeynirArt } from '../../rewards/art';
import { OkeyHeart } from '../../ui/okey';
import { CHORE_TEXT, CUPS, PAIRS, TILES, WORD_MAX, flock, grounds, seconds, shuffled, type ChoreId, type ChoreResult } from './chores';

/*
 * The five little games of the night. Each is played with one thumb, starts when the player does,
 * and can be played again and again until morning. They make no sound and send nothing: a phone
 * must not give away who is playing and who is whispering.
 */

type Report = (result: ChoreResult) => void;

function Over({ title, text, button, onAgain }: { title: string; text: string; button: string; onAgain(): void }) {
  return (
    <div className="vk-over">
      <div className="vk-over__card animate-pop" role="status">
        <span className="font-display text-h3">{title}</span>
        <span>{text}</span>
        <button type="button" className="btn btn--primary" onClick={onAgain}>
          {button}
        </button>
      </div>
    </div>
  );
}

/* ---------- Koyun say ---------- */

/** One sheep's whole crossing; the same number is in vampir.css (`vk-sheep`). */
const CROSSING_MS = 1700;

function Sheep({ black }: { black: boolean }) {
  const face = black ? '#1b1430' : '#2b2240';
  return (
    <svg width="78" height="60" viewBox="0 0 78 60" aria-hidden="true">
      <path d="M24 42v14M34 44v13M48 44v13M57 42v14" stroke={face} strokeWidth="5" strokeLinecap="round" />
      <path
        d="M12 32a10 10 0 0 1 6-15a12 12 0 0 1 18-7a12 12 0 0 1 19 4a11 11 0 0 1 9 17a10 10 0 0 1-9 15a14 14 0 0 1-19 2a13 13 0 0 1-18-3a9 9 0 0 1-6-13Z"
        fill={black ? '#4a3f63' : '#fff8ef'}
        stroke="#0e0a16"
        strokeWidth="3"
      />
      <ellipse cx="65" cy="26" rx="9" ry="11" fill={face} stroke="#0e0a16" strokeWidth="2" />
      <path d="M57 18l-7-2 4 8Z" fill={face} />
      <circle cx="67" cy="23" r="3" fill="#fff" />
      <circle cx="68" cy="23" r="1.4" fill="#000" />
    </svg>
  );
}

function Koyun({ report }: { report: Report }) {
  const [herd, setHerd] = useState<ReturnType<typeof flock>>([]);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'run' | 'over'>('idle');
  const [count, setCount] = useState(0);
  const counted = useRef(0);

  useEffect(() => {
    if (phase !== 'run') return;
    const last = herd[herd.length - 1]?.at ?? 0;
    const timer = setTimeout(() => {
      setPhase('over');
      report({ id: 'koyun', sheep: herd.length, counted: counted.current });
    }, last + CROSSING_MS + 200);
    return () => clearTimeout(timer);
  }, [phase, herd, report]);

  const start = () => {
    counted.current = 0;
    setCount(0);
    setHerd(flock(Math.random));
    setRun(run + 1);
    setPhase('run');
  };
  const off = Math.abs(herd.length - count);
  return (
    <div className="vk-chore vk-chore--meadow">
      <button
        type="button"
        className="vk-meadow"
        aria-label={`Koyun say. Şimdiye kadar ${count}`}
        disabled={phase !== 'run'}
        onClick={() => {
          counted.current += 1;
          setCount(counted.current);
        }}
      >
        <svg className="vk-meadow__fence" width="96" height="100" viewBox="0 0 96 100" aria-hidden="true">
          <g stroke="#0e0a16" strokeWidth="3" fill="#c98f52">
            <path d="M23 4h12v94H23ZM61 4h12v94H61Z" />
            <path d="M4 20h88v13H4ZM4 54h88v13H4Z" />
          </g>
        </svg>
        <span className="vk-meadow__count font-display">{count}</span>
        {phase === 'run'
          ? herd.map((s, i) => (
              <span key={`${run}-${i}`} className="vk-sheep" style={{ '--at': `${Math.round(s.at)}ms` } as CSSProperties}>
                <span>
                  <Sheep black={s.black} />
                </span>
              </span>
            ))
          : null}
      </button>
      {phase === 'idle' ? (
        <button type="button" className="btn btn--primary vk-chore__start" onClick={start}>
          Saymaya başla
        </button>
      ) : null}
      {phase === 'over' ? (
        <Over
          title={`${herd.length} koyun atladı`}
          text={off === 0 ? `Sen de ${count} saydın. Uykun hâlâ yok.` : count < herd.length ? `Sen ${count} saydın. ${off} koyun gözünden kaçtı.` : `Sen ${count} saydın. ${off} koyunu rüyanda gördün.`}
          button="Yeniden say"
          onAgain={start}
        />
      ) : null}
    </div>
  );
}

/* ---------- Cezve nöbeti ---------- */

type Brew = 'foamy' | 'flat' | 'spilled';
const BREW_TEXT: Record<Brew, string> = { foamy: 'Köpüklü', flat: 'Köpüksüz', spilled: 'Taştı' };
/** The dashed line: from here to the brim is a good pull. */
const FOAM_LINE = 0.7;

function Cezve({ report }: { report: Report }) {
  const [level, setLevel] = useState(0);
  const [held, setHeld] = useState(false);
  const [brews, setBrews] = useState<Brew[]>([]);
  const live = useRef({ level: 0, held: false, frame: 0 });

  useEffect(() => {
    const l = live.current;
    return () => cancelAnimationFrame(l.frame);
  }, []);

  const settle = (brew: Brew) => {
    live.current.held = false;
    cancelAnimationFrame(live.current.frame);
    setHeld(false);
    const next = [...brews, brew];
    setBrews(next);
    report({ id: 'cezve', brewed: next.length, foamy: next.filter((b) => b === 'foamy').length });
  };
  const hold = () => {
    const l = live.current;
    if (l.held || brews.length >= CUPS) return;
    l.held = true;
    l.level = 0;
    setHeld(true);
    setLevel(0);
    // Every flame is a little different, so the hand cannot learn it by heart.
    const flame = 0.7 + Math.random() * 0.7;
    let last = performance.now();
    const step = (now: number) => {
      if (!l.held) return;
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      l.level = Math.min(1, l.level + dt * flame * (0.22 + l.level * 0.75));
      setLevel(l.level);
      if (l.level >= 1) settle('spilled');
      else l.frame = requestAnimationFrame(step);
    };
    l.frame = requestAnimationFrame(step);
  };
  const release = () => {
    if (live.current.held) settle(live.current.level >= FOAM_LINE ? 'foamy' : 'flat');
  };

  const last = brews[brews.length - 1];
  const spilled = !held && last === 'spilled';
  const over = brews.length >= CUPS;
  const message = held
    ? 'Kabarıyor…'
    : last === undefined
      ? 'Basılı tut, köpük çizgiye gelince bırak.'
      : { foamy: 'Tam kıvamında, bol köpüklü.', flat: 'Erken çektin, köpüğü az kaldı.', spilled: 'Taştı! Ocak battı.' }[last];
  return (
    <div className="vk-chore vk-chore--stove">
      <svg className="vk-stove" viewBox="0 16 344 240" aria-hidden="true">
        <path d="M0 236H344V270H0Z" fill="#1b1430" />
        <path d="M92 226h160v12H92Z" fill="#0e0a16" />
        {held ? (
          <g className="vk-stove__flame">
            <path d="M122 226q-6-20 10-34q0 14 10 16q4-14 0-22q22 14 22 24q8-4 8-18q20 16 14 34Z" fill="#ff8c78" />
            <path d="M142 226q-2-12 8-18q4 8 10 8q6-2 6-10q12 10 8 20Z" fill="#ffc94d" />
          </g>
        ) : null}
        <g className={held && level > FOAM_LINE ? 'vk-stove__rattle' : undefined}>
          <path d="M236 122L324 78L330 92L242 146Z" fill="#6b3a1c" stroke="#0e0a16" strokeWidth="4" strokeLinejoin="round" />
          <g transform={`translate(0 118) scale(1 ${(0.12 + level * 0.88).toFixed(3)}) translate(0 -118)`}>
            <path d="M112 120Q104 78 132 70Q142 32 172 34Q202 32 212 70Q240 78 232 120Z" fill="#a8693c" stroke="#0e0a16" strokeWidth="3" />
            <path d="M126 108Q124 88 142 82Q150 52 172 50" stroke="#d9a877" strokeWidth="7" strokeLinecap="round" fill="none" />
          </g>
          <path d="M112 118H232L250 196Q252 210 236 210H108Q92 210 94 196Z" fill="#c8733a" stroke="#0e0a16" strokeWidth="4" strokeLinejoin="round" />
          <path d="M106 112H238V126H106Z" fill="#e8b48a" stroke="#0e0a16" strokeWidth="4" />
          <path d="M118 142L108 188" stroke="#f2cfae" strokeWidth="8" strokeLinecap="round" />
        </g>
        {spilled ? (
          <g fill="#6b3a1c">
            <path d="M100 122Q92 168 84 224H112Q104 176 122 128ZM222 126Q244 176 240 224H268Q256 168 244 122Z" />
            <path d="M52 234q40-14 120-12t124 12q-60 14-124 12t-120-12Z" />
          </g>
        ) : null}
        <path d="M58 59H286" stroke="#ffc94d" strokeWidth="4" strokeDasharray="10 8" />
      </svg>
      <p className="text-center font-medium" aria-live="polite">
        {message}
      </p>
      <ol className="vk-brews" aria-label="Pişen kahveler">
        {Array.from({ length: CUPS }, (_, i) => {
          const brew = brews[i];
          return (
            <li key={i} data-brew={brew}>
              {brew ? BREW_TEXT[brew] : `${i + 1}. kahve`}
            </li>
          );
        })}
      </ol>
      {over ? (
        <button
          key="again"
          type="button"
          className="btn btn--primary"
          onClick={() => {
            setBrews([]);
            setLevel(0);
          }}
        >
          Yeni cezve koy
        </button>
      ) : (
        <button
          key="hold"
          type="button"
          className="btn btn--primary vk-hold"
          data-held={held}
          onPointerDown={hold}
          onPointerUp={release}
          onPointerLeave={release}
          onPointerCancel={release}
          onBlur={release}
          onKeyDown={(e) => {
            if (e.key !== ' ' && e.key !== 'Enter') return;
            e.preventDefault();
            hold();
          }}
          onKeyUp={release}
          onContextMenu={(e) => e.preventDefault()}
        >
          {held ? 'Bırak!' : 'Ocağı yak: basılı tut'}
        </button>
      )}
    </div>
  );
}

/* ---------- Istakayı diz ---------- */

const TONES = ['#b85200', '#d1352b', '#2563c9', '#1f1a17'];
const newTiles = () => shuffled(Array.from({ length: TILES }, (_, i) => i + 1), Math.random);

function Istaka({ report }: { report: Report }) {
  const [tiles, setTiles] = useState(newTiles);
  const [next, setNext] = useState(1);
  const [wrong, setWrong] = useState({ tile: 0, n: 0 });
  const [tenths, setTenths] = useState(0);
  const began = useRef(0);

  const tap = (tile: number, at: number) => {
    if (tile < next) return;
    if (tile !== next) {
      setWrong({ tile, n: wrong.n + 1 });
      return;
    }
    if (tile === 1) began.current = at;
    setNext(tile + 1);
    if (tile === TILES) {
      const took = Math.max(1, Math.round((at - began.current) / 100));
      setTenths(took);
      report({ id: 'istaka', tenths: took });
    }
  };
  return (
    <div className="vk-chore vk-chore--rack">
      <div className="vk-grid">
        {tiles.map((tile) => (
          <button
            key={wrong.tile === tile ? `${tile}-${wrong.n}` : tile}
            type="button"
            className={`vk-tile ${wrong.tile === tile ? 'animate-shake' : ''}`}
            data-done={tile < next}
            aria-disabled={tile < next}
            style={{ color: TONES[(tile - 1) % TONES.length] }}
            onClick={(e) => tap(tile, e.timeStamp)}
          >
            {tile}
            <OkeyHeart />
          </button>
        ))}
      </div>
      <p className="text-center font-medium">
        Sıradaki taş: <span className="num">{Math.min(next, TILES)}</span>
      </p>
      {next > TILES ? (
        <Over
          title={`${seconds(tenths)} saniye`}
          text="Istaka tamam. Taşlar yine karışsın mı?"
          button="Taşları karıştır"
          onAgain={() => {
            setTiles(newTiles());
            setNext(1);
          }}
        />
      ) : null}
    </div>
  );
}

/* ---------- Kendi falına bak ---------- */

function Fal({ report }: { report: Report }) {
  const [cup, setCup] = useState(() => grounds(Math.random));
  const [words, setWords] = useState<string[]>([]);
  const [text, setText] = useState('');
  const over = words.length >= CUPS;
  return (
    <div className="vk-chore">
      <svg className="vk-cup" viewBox="-2 0 224 198" role="img" aria-label="Dibinde telve kalmış kahve fincanı">
        <path d="M182 74q18-2 16 22t-26 24" fill="none" stroke="#0e0a16" strokeWidth="13" />
        <path d="M182 74q18-2 16 22t-26 24" fill="none" stroke="#fff" strokeWidth="6" />
        <circle cx="100" cy="99" r="93" fill="#fff" stroke="#0e0a16" strokeWidth="4" />
        <circle cx="100" cy="99" r="84" fill="none" stroke="#2fa3a0" strokeWidth="5" strokeDasharray="12 7" />
        <circle cx="100" cy="99" r="74" fill="#efdcc3" stroke="#0e0a16" strokeWidth="3" />
        <path key={cup} className="animate-enter" d={cup} fill="#4a2a18" />
      </svg>
      <p className="text-center text-small">
        <strong>{Math.min(CUPS, words.length + 1)}. fincan</strong> · {words.length > 0 ? words.join(', ') : 'Henüz bir şey görmedin.'}
      </p>
      <form
        className="mt-auto flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const word = text.replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr');
          if (word === '' || over) return;
          const next = [...words, word];
          setWords(next);
          setText('');
          setCup(grounds(Math.random));
          report({ id: 'fal', words: next });
        }}
      >
        <input className="input min-w-0 flex-1" value={text} maxLength={WORD_MAX} placeholder="Bir kuş mu?" aria-label="Fincanda gördüğün şey" autoComplete="off" enterKeyHint="send" onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn btn--primary" disabled={text.trim() === ''}>
          Gördüm
        </button>
      </form>
      {over ? (
        <Over
          title="Fal çıktı"
          text={`${words.join(', ')}. Hayırdır inşallah.`}
          button="Yeni fincan kapat"
          onAgain={() => {
            setWords([]);
            setCup(grounds(Math.random));
          }}
        />
      ) : null}
    </div>
  );
}

/* ---------- İkramları eşle ---------- */

const TREATS: readonly { name: string; art: ReactNode }[] = [
  { name: 'Çay', art: <CayArt size={52} /> },
  { name: 'Simit', art: <SimitArt size={52} /> },
  { name: 'Üçgen peynir', art: <UcgenPeynirArt size={52} /> },
  { name: 'Lokum', art: <LokumArt size={52} /> },
  { name: 'Demlik', art: <DemlikArt size={52} /> },
  { name: 'Çay kaşığı', art: <KasikArt size={52} /> },
];
const newCards = () => shuffled(Array.from({ length: PAIRS * 2 }, (_, i) => i % PAIRS), Math.random);

function Ikram({ report }: { report: Report }) {
  const [cards, setCards] = useState(newCards);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  useEffect(() => {
    if (open.length < 2) return;
    const timer = setTimeout(() => setOpen([]), 750);
    return () => clearTimeout(timer);
  }, [open]);

  const turn = (i: number) => {
    const card = cards[i];
    if (card === undefined || open.length === 2 || open.includes(i) || found.includes(card)) return;
    const first = open[0];
    if (first === undefined) {
      setOpen([i]);
      return;
    }
    setMoves(moves + 1);
    if (cards[first] !== card) {
      setOpen([first, i]);
      return;
    }
    setOpen([]);
    const pairs = [...found, card];
    setFound(pairs);
    if (pairs.length === PAIRS) report({ id: 'ikram', moves: moves + 1 });
  };
  return (
    <div className="vk-chore">
      <div className="vk-grid">
        {cards.map((card, i) => {
          const up = open.includes(i) || found.includes(card);
          const treat = TREATS[card];
          return (
            <button key={i} type="button" className="vk-flip" data-up={up} data-found={found.includes(card)} aria-label={up ? treat?.name : `${i + 1}. kart, kapalı`} onClick={() => turn(i)}>
              {up ? (
                <span className="animate-pop">{treat?.art}</span>
              ) : (
                <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
                  <path d="M20 3L37 20L20 37L3 20Z" fill="none" stroke="#9f86f5" strokeWidth="3" />
                  <path d="M20 12L28 20L20 28L12 20Z" fill="#9f86f5" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-center font-medium">
        Hamle: <span className="num">{moves}</span>
      </p>
      {found.length === PAIRS ? (
        <Over
          title="Altı çift tamam"
          text={`${moves} hamlede buldun.`}
          button="Kartları dağıt"
          onAgain={() => {
            setCards(newCards());
            setFound([]);
            setMoves(0);
          }}
        />
      ) : null}
    </div>
  );
}

const GAMES: Record<ChoreId, (props: { report: Report }) => ReactNode> = { koyun: Koyun, cezve: Cezve, istaka: Istaka, fal: Fal, ikram: Ikram };

/** Tonight's chore. `report` must be stable; it is called whenever there is a result to keep. */
export function ChoreGame({ id, report }: { id: ChoreId; report: Report }) {
  const Game = GAMES[id];
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-h3">{CHORE_TEXT[id].title}</h1>
        <p className="text-small text-muted">{CHORE_TEXT[id].rule}</p>
      </div>
      <Game report={report} />
    </>
  );
}
