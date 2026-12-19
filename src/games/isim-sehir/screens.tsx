import { useEffect, useRef, useState } from 'react';
import { useNow } from '../../app/clock';
import { playCorrect, playIkram, playTick, playWrong } from '../../app/sound';
import { Avatar } from '../../ui/Avatar';
import { BardakBey } from '../../ui/BardakBey';
import { Countdown, TimeBar } from '../../ui/Countdown';
import { IconCheck, IconCopy } from '../../ui/icons';
import { OkeyTile } from '../../ui/okey';
import { okeyTone } from '../../ui/okeyTone';
import { formatScore } from '../../ui/scores';
import { SelectField } from '../../ui/SelectField';
import { CayMoment } from '../../ui/CayMoment';
import { Faces, Locked } from '../shared/phases';
import type { Clock, PlayerId, PlayerInfo, PlayerScreenProps, StageScreenProps } from '../types';
import { CATEGORIES, CATEGORY_HINT, CATEGORY_LABEL, PLAYABLE_LETTERS, type Category } from './content';
import {
  canStop,
  DRAW_MS,
  emptyAnswers,
  looksRight,
  MAX_ANSWER_LENGTH,
  STOP_GRACE_MS,
  type Answers,
  type Dispute,
  type Entry,
  type IsimAction,
  type IsimPrivate,
  type IsimPublic,
  type IsimSettings,
} from './logic';
import './isim-sehir.css';

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const nameOf = (players: readonly PlayerInfo[], id: PlayerId | null): string => players.find((p) => p.id === id)?.name ?? 'Biri';

/** The cloth bag the okey tiles live in, drawn with its red drawstring. */
function Torba({ size }: { size: number }) {
  return (
    <svg className="ish-torba" width={size} height={size * 0.82} viewBox="0 0 120 98" aria-hidden="true">
      <path d="M22 30c-10 18-14 40-8 54 4 9 18 12 46 12s42-3 46-12c6-14 2-36-8-54z" fill="var(--color-tea)" stroke="var(--color-edge)" strokeWidth="4" />
      <path d="M30 34c-6 14-8 30-4 42" stroke="#fff" strokeOpacity=".35" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M18 28q42 12 84 0" stroke="var(--okey-red)" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M18 28q42 12 84 0" stroke="var(--color-edge)" strokeWidth="2" fill="none" />
      <path d="M96 30c8 6 8 16 2 22M100 30c10 2 14 10 12 18" stroke="var(--okey-red)" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * The letter coming out of the bag: during the draw the tile flicks through letters, slowing down,
 * then lands on the round's letter with a bounce. Afterwards it simply sits on the bag.
 */
function LetterDraw({ pub, clock, size }: { pub: IsimPublic; clock: Clock; size: number }) {
  const drawing = pub.phase === 'draw';
  const now = useNow(clock, drawing ? 60 : 1000);
  const [reduced] = useState(prefersReducedMotion);
  const t = Math.min(1, Math.max(0, (now - pub.startedAt) / (DRAW_MS * 0.7)));
  const landed = !drawing || reduced || t >= 1;
  const flips = Math.floor(26 * (1 - (1 - t) ** 2));
  const face = landed ? pub.letter : (PLAYABLE_LETTERS[(pub.round * 7 + flips) % PLAYABLE_LETTERS.length] ?? pub.letter);

  useEffect(() => {
    if (drawing && landed) playIkram();
  }, [drawing, landed]);

  return (
    <div className="ish-draw" style={{ width: size * 1.25 }}>
      <div className={`ish-draw__tile ${landed ? 'ish-draw__tile--landed' : 'ish-draw__tile--shuffle'}`} key={landed ? 'landed' : 'shuffle'}>
        <OkeyTile face={face} tone={okeyTone(pub.round)} height={size} className={landed ? 'okey--current' : ''} />
      </div>
      <Torba size={size * 1.25} />
      <p className="sr-only" aria-live="polite">
        {landed ? `Harf: ${pub.letter}` : 'Harf çekiliyor'}
      </p>
    </div>
  );
}

/** Five little dots: how many columns someone has filled, without the words. */
function FillDots({ n, done }: { n: number; done: boolean }) {
  return (
    <span className="ish-dots" aria-label={done ? 'bitirdi' : `${n}/5 dolu`}>
      {CATEGORIES.map((c, i) => (
        <span key={c} className={i < n ? 'ish-dots__on' : ''} />
      ))}
    </span>
  );
}

/** "DUR!": the stamp slams onto the paper and Bardak Bey shouts who stopped. Used on the TV. */
function StopBanner({ pub, players, clock, large = false }: { pub: IsimPublic; players: PlayerInfo[]; clock: Clock; large?: boolean }) {
  const stopper = pub.stoppedBy;
  useEffect(() => {
    if (stopper) playWrong();
  }, [stopper]);
  if (!stopper) return null;
  return (
    <div className={`ish-stop ${large ? 'ish-stop--large' : ''}`} role="status">
      <span className="ish-dur" aria-hidden="true">
        DUR!
      </span>
      <p className={large ? 'text-h3' : 'font-medium'}>
        {nameOf(players, stopper)} bitirdi. Kalemler bırakılıyor: <Countdown deadline={pub.deadline} clock={clock} />
      </p>
    </div>
  );
}

/**
 * On the phone, "DUR!" must not get in the way of the last words: a bar pinned under the header
 * (so nothing below it moves) says what to do and drains with the seconds left. The form under
 * it stays exactly as it was, keyboard and cursor included.
 */
function StopBar({ pub, players, me, clock }: { pub: IsimPublic; players: PlayerInfo[]; me: PlayerId; clock: Clock }) {
  const stopper = pub.stoppedBy;
  const now = useNow(clock, 100);
  useEffect(() => {
    if (!stopper) return;
    playWrong();
    if (stopper !== me && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate([90, 60, 90]);
  }, [stopper, me]);
  if (!stopper) return null;
  // The fuse is the grace period (when the round ends sooner, it simply starts part-burnt).
  const ratio = Math.min(1, Math.max(0, (pub.deadline - now) / STOP_GRACE_MS));
  const done = pub.finished.includes(me);
  const title = stopper === me ? 'DUR dedin!' : `${nameOf(players, stopper)} DUR dedi!`;
  const hint = done ? 'Kâğıdın teslim edildi. Diğerleri son kelimelerini yazıyor.' : 'Yazmaya devam et, süre bitince kâğıdın toplanır.';
  return (
    <div className="ish-stopbar" role="status" aria-live="assertive">
      <div className="ish-stopbar__inner">
        <span className="ish-dur ish-dur--sm" aria-hidden="true">
          DUR!
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lead leading-tight">{title}</p>
          <p className="text-small text-[var(--muted)]">{hint}</p>
        </div>
        <Countdown deadline={pub.deadline} clock={clock} className="ish-stopbar__count" />
      </div>
      <div className="ish-stopbar__fuse" aria-hidden="true">
        <span style={{ transform: `scaleX(${ratio})` }} />
      </div>
    </div>
  );
}

function WriteForm({ pub, priv, me, dispatch }: { pub: IsimPublic; priv: IsimPrivate; me: PlayerId; dispatch(action: IsimAction): void }) {
  const [values, setValues] = useState<Answers>(() => ({ ...emptyAnswers(), ...priv.answers }));
  const sent = useRef(JSON.stringify(priv.answers));
  const done = pub.finished.includes(me);

  const flush = (v: Answers) => {
    const json = JSON.stringify(v);
    if (json === sent.current) return;
    sent.current = json;
    dispatch({ type: 'fill', answers: v });
  };

  // After "DUR!" every letter counts: send each change straight away instead of waiting for a pause.
  const hurry = pub.stoppedBy !== null;
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => flush(values), hurry ? 0 : 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- flush only reads refs and props that do not change within a round
  }, [values, done, hurry]);

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Locked>Kâğıdını teslim ettin. Diğerleri bitirince cevaplar açılacak.</Locked>
        <MyPaper answers={values} letter={pub.letter} />
      </div>
    );
  }

  const ready = canStop(values, pub.letter);
  const first = pub.stoppedBy === null;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        flush(values);
        dispatch({ type: 'stop' });
      }}
    >
      <ol className="ish-paper flex flex-col">
        {CATEGORIES.map((c, i) => {
          const text = values[c];
          const ok = looksRight(text, pub.letter);
          const wrong = text.trim() !== '' && !ok;
          return (
            <li key={c} className="ish-line">
              <label htmlFor={`ish-${c}`} className="ish-line__label">
                {CATEGORY_LABEL[c]}
              </label>
              <input
                id={`ish-${c}`}
                className={`ish-line__input ${wrong ? 'ish-line__input--wrong' : ''}`}
                value={text}
                maxLength={MAX_ANSWER_LENGTH}
                placeholder={`${pub.letter}… ${CATEGORY_HINT[c].toLocaleLowerCase('tr')}`}
                onChange={(e) => setValues({ ...values, [c]: e.target.value })}
                onBlur={() => flush(values)}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint={i === CATEGORIES.length - 1 ? 'done' : 'next'}
                autoFocus={i === 0}
                aria-invalid={wrong}
                aria-describedby={wrong ? `ish-${c}-note` : undefined}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  const nextField = CATEGORIES[i + 1];
                  if (nextField) {
                    e.preventDefault();
                    document.getElementById(`ish-${nextField}`)?.focus();
                  }
                }}
              />
              <span className="ish-line__mark" aria-hidden={!wrong}>
                {ok ? (
                  <IconCheck className="ish-line__ok" />
                ) : wrong ? (
                  <span id={`ish-${c}-note`} className="text-small text-[var(--bad)]">
                    {pub.letter} ile?
                  </span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ol>
      <button type="submit" className={`btn btn--primary ${first && ready ? 'ish-dur-btn' : ''}`} disabled={first && !ready}>
        {first ? 'DUR!' : 'Bitirdim'}
      </button>
      <p className="text-center text-small text-[var(--muted)]">
        {first
          ? ready
            ? `Hazırsın: DUR dersen diğerlerine ${STOP_GRACE_MS / 1000} saniye kalır.`
            : `Beş sütunu da ${pub.letter} ile doldurunca DUR diyebilirsin. Yazdıkların kendiliğinden kaydedilir.`
          : 'Yazdıkların kendiliğinden kaydedilir; süre bitince kâğıtlar toplanır.'}
      </p>
    </form>
  );
}

/** Your own line of the paper, read-only. */
function MyPaper({ answers, letter }: { answers: Answers; letter: string }) {
  return (
    <ol className="ish-paper flex flex-col">
      {CATEGORIES.map((c) => (
        <li key={c} className="ish-line">
          <span className="ish-line__label">{CATEGORY_LABEL[c]}</span>
          <span className={`ish-line__text ${answers[c] === '' ? 'text-[var(--muted)]' : ''}`}>{answers[c] || '—'}</span>
          <span className="ish-line__mark">{looksRight(answers[c], letter) ? <IconCheck className="ish-line__ok" /> : null}</span>
        </li>
      ))}
    </ol>
  );
}

/** Who is writing: a pill per player with their five dots. */
function Writers({ pub, players, large = false }: { pub: IsimPublic; players: PlayerInfo[]; large?: boolean }) {
  const inGame = players.filter((p) => p.id in pub.scores);
  return (
    <ul className={`flex flex-wrap ${large ? 'gap-3' : 'gap-2'}`} aria-label="Kim ne kadar yazdı">
      {inGame.map((p) => {
        const done = pub.finished.includes(p.id);
        return (
          <li key={p.id} className={large ? 'flex items-center gap-3 rounded-full border border-line py-2 pl-2 pr-5 text-lead' : 'pill'}>
            <Avatar name={p.name} color={p.color} size={large ? 36 : 18} dim={!done && (pub.filled[p.id] ?? 0) === 0} />
            <span>{p.name}</span>
            {done ? <IconCheck className="text-accent" aria-label="bitirdi" /> : <FillDots n={pub.filled[p.id] ?? 0} done={false} />}
          </li>
        );
      })}
    </ul>
  );
}

const groupByCategory = (disputes: readonly Dispute[]): [Category, Dispute[]][] =>
  CATEGORIES.flatMap((c) => {
    const list = disputes.filter((d) => d.category === c);
    return list.length > 0 ? [[c, list] as [Category, Dispute[]]] : [];
  });

/** The words the lists did not know: Geçer or Geçmez for each, your own ones excepted. */
function JudgeList({ pub, priv, me, players, dispatch }: { pub: IsimPublic; priv: IsimPrivate | null; me: PlayerId; players: PlayerInfo[]; dispatch(action: IsimAction): void }) {
  const mineCount = pub.disputes.filter((d) => d.authors.includes(me)).length;
  const toVote = pub.disputes.length - mineCount;
  const voted = pub.disputes.filter((d) => !d.authors.includes(me) && priv?.votes[d.key] !== undefined).length;
  return (
    <div className="flex flex-col gap-5">
      <p className="text-[var(--muted)]" role="status">
        {priv === null
          ? 'Masa oyluyor.'
          : toVote === 0
            ? 'Bu kelimeler senin: masa karar veriyor.'
            : `${voted}/${toVote} kelimeyi oyladın. Kararsız kalırsan çoğunluk karar verir.`}
      </p>
      {groupByCategory(pub.disputes).map(([category, list]) => (
        <section key={category} className="flex flex-col gap-2" aria-labelledby={`ish-j-${category}`}>
          <h2 id={`ish-j-${category}`} className="label">
            {CATEGORY_LABEL[category]}
          </h2>
          <ul className="flex flex-col gap-2">
            {list.map((d, i) => {
              const mine = d.authors.includes(me);
              const vote = priv?.votes[d.key];
              return (
                <li key={d.key} className="ish-judge animate-enter" style={{ animationDelay: `${i * 70}ms` }}>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="ish-judge__word">{d.text}</span>
                    <span className="flex items-center gap-2 text-small text-[var(--muted)]">
                      <Faces ids={d.authors} players={players} size={18} />
                      {mine ? 'senin cevabın' : null}
                    </span>
                  </div>
                  {mine || priv === null ? null : (
                    <div className="flex shrink-0 gap-2" role="group" aria-label={`${d.text} için oyun`}>
                      <button
                        type="button"
                        className={`ish-vote ish-vote--yes ${vote === true ? 'ish-vote--on' : ''}`}
                        aria-pressed={vote === true}
                        onClick={() => {
                          playTick();
                          dispatch({ type: 'vote', key: d.key, ok: true });
                        }}
                      >
                        Geçer
                      </button>
                      <button
                        type="button"
                        className={`ish-vote ish-vote--no ${vote === false ? 'ish-vote--on' : ''}`}
                        aria-pressed={vote === false}
                        onClick={() => {
                          playTick();
                          dispatch({ type: 'vote', key: d.key, ok: false });
                        }}
                      >
                        Geçmez
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

const VERDICT_NOTE: Partial<Record<Entry['verdict'], string>> = {
  voted: 'masa: geçer',
  rejected: 'masa: geçmez',
  letter: 'harf tutmuyor',
};

/** One answer in the reveal: struck through when it does not count, gold when it stood alone. */
function Cell({ entry, delay, large = false }: { entry: Entry; delay: number; large?: boolean }) {
  const bad = entry.verdict === 'rejected' || entry.verdict === 'letter';
  const note = VERDICT_NOTE[entry.verdict] ?? (entry.same > 1 ? `${entry.same} kişi aynı` : null);
  return (
    <span className={`ish-cell ${entry.alone ? 'ish-cell--alone' : ''} ${large ? 'ish-cell--large' : ''}`} style={{ animationDelay: `${delay}ms` }}>
      <span className={`ish-cell__text ${bad ? 'ish-cell__text--bad' : ''} ${entry.verdict === 'empty' ? 'text-[var(--muted)]' : ''}`}>
        {entry.verdict === 'empty' ? '—' : entry.text}
      </span>
      {note ? <span className="ish-cell__note">{note}</span> : null}
      <span className={`ish-cell__pts num ${entry.points === 0 ? 'ish-cell__pts--zero' : ''}`}>{entry.points > 0 ? `+${entry.points}` : '0'}</span>
      {entry.alone ? (
        <span className="ish-tek" aria-label="tek doğru cevap">
          TEK!
        </span>
      ) : null}
    </span>
  );
}

/** The column tabs above the reveal: which one is open, which are done. */
function ColumnTabs({ step }: { step: number }) {
  return (
    <ol className="flex flex-wrap gap-1.5" aria-label="Sütunlar">
      {CATEGORIES.map((c, i) => (
        <li key={c} className={`ish-tab ${i === step ? 'ish-tab--on' : i < step ? 'ish-tab--done' : ''}`} aria-current={i === step ? 'step' : undefined}>
          {CATEGORY_LABEL[c]}
        </li>
      ))}
      <li className={`ish-tab ${step >= CATEGORIES.length ? 'ish-tab--on' : ''}`}>Toplam</li>
    </ol>
  );
}

function RoundTotals({ pub, players, me, large = false }: { pub: IsimPublic; players: PlayerInfo[]; me?: PlayerId; large?: boolean }) {
  const inGame = players.filter((p) => p.id in pub.scores);
  const rows = [...inGame].sort((a, b) => (pub.roundPoints[b.id] ?? 0) - (pub.roundPoints[a.id] ?? 0) || (pub.scores[b.id] ?? 0) - (pub.scores[a.id] ?? 0));
  return (
    <ol className={`rows ${large ? 'text-lead' : ''}`}>
      {rows.map((p, i) => (
        <li key={p.id} className="animate-enter" style={{ animationDelay: `${i * 90}ms` }}>
          <Avatar name={p.name} color={p.color} size={large ? 36 : 28} />
          <span className="min-w-0 flex-1 truncate">
            {p.name}
            {p.id === me ? <span className="text-[var(--muted)]"> (sen)</span> : null}
          </span>
          <span className="num ish-bump font-bold" style={{ animationDelay: `${300 + i * 90}ms` }}>
            +{formatScore(pub.roundPoints[p.id] ?? 0)}
          </span>
          <span className="num w-20 shrink-0 text-right">{formatScore(pub.scores[p.id] ?? 0)}</span>
        </li>
      ))}
    </ol>
  );
}

/** The best paper of the round (ties included) gets Bardak Bey's tavşan kanı moment. */
function topOfRound(pub: IsimPublic, me: PlayerId): boolean {
  const mine = pub.roundPoints[me] ?? 0;
  return mine > 0 && Object.values(pub.roundPoints).every((p) => p <= mine);
}

/** Phone reveal: one column at a time, everyone's answer in it. */
function ColumnReveal({ pub, players, me }: { pub: IsimPublic; players: PlayerInfo[]; me: PlayerId }) {
  const results = pub.results;
  const category = CATEGORIES[pub.revealStep];
  const mine = category && results ? results[me]?.[category] : undefined;
  const alone = mine?.alone ?? false;
  const scored = (mine?.points ?? 0) > 0;
  const moment = `${pub.round}-${pub.revealStep}`;
  useEffect(() => {
    if (alone) playCorrect();
    else if (scored) playTick();
  }, [alone, scored, moment]);

  if (!results) return null;
  const inGame = players.filter((p) => p.id in results);
  return (
    <div className="flex flex-col gap-5">
      <ColumnTabs step={pub.revealStep} />
      {category ? (
        <div key={`${pub.round}-${category}`} className="ish-paper ish-paper--reveal flex flex-col gap-1 animate-enter">
          <h2 className="text-h3">
            {CATEGORY_LABEL[category]} <span className="text-[var(--muted)]">· {pub.letter}</span>
          </h2>
          <ul className="flex flex-col">
            {inGame.map((p, i) => {
              const entry = results[p.id]?.[category];
              if (!entry) return null;
              return (
                <li key={p.id} className="ish-row">
                  <Avatar name={p.name} color={p.color} size={24} />
                  <span className="ish-row__name">{p.id === me ? 'Sen' : p.name}</span>
                  <Cell entry={entry} delay={i * 140} />
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div key={`${pub.round}-total`} className="card flex flex-col gap-3 animate-enter">
          <h2 className="text-h3">Turun puanları</h2>
          {topOfRound(pub, me) ? <CayMoment win /> : null}
          <RoundTotals pub={pub} players={players} me={me} />
        </div>
      )}
    </div>
  );
}

export function IsimPlayerScreen({ pub, priv, me, players, dispatch, clock }: PlayerScreenProps<IsimAction, IsimPublic, IsimPrivate>) {
  if (pub.phase === 'draw') {
    return (
      <div className="flex flex-col items-center gap-6 py-6">
        <p className="label">
          Tur {pub.round + 1}/{pub.rounds}
        </p>
        <LetterDraw pub={pub} clock={clock} size={120} />
        <p className="text-h3 text-center">Torbadan harf çekiliyor…</p>
      </div>
    );
  }

  if (pub.phase === 'write') {
    return (
      // No key on purpose: a remount here would close the phone's keyboard and drop the last letters.
      <div className={`flex flex-col gap-5 ${pub.stoppedBy ? 'ish-write--stopped' : ''}`}>
        <div className="flex items-center gap-4">
          <OkeyTile face={pub.letter} tone={okeyTone(pub.round)} height={64} className="okey--current" />
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="label">
              Tur {pub.round + 1}/{pub.rounds}
            </p>
            <h1 className="text-h3">{pub.letter} harfiyle doldur</h1>
          </div>
          <Countdown deadline={pub.deadline} clock={clock} className="shrink-0 text-lead" />
        </div>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        <StopBar pub={pub} players={players} me={me} clock={clock} />
        {priv === null ? (
          <p className="text-[var(--muted)]">Bu turu izliyorsun.</p>
        ) : (
          <WriteForm key={pub.round} pub={pub} priv={priv} me={me} dispatch={dispatch} />
        )}
        <Writers pub={pub} players={players} />
      </div>
    );
  }

  if (pub.phase === 'judge') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex items-start gap-4">
          <BardakBey size={84} className="shrink-0" />
          <div className="bubble animate-speech">Bunlar listemde yok. Masa ne diyor, geçer mi?</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-h3">İtiraz masası · {pub.letter}</h1>
          <Countdown deadline={pub.deadline} clock={clock} className="shrink-0 text-lead" />
        </div>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        <JudgeList pub={pub} priv={priv} me={me} players={players} dispatch={dispatch} />
      </div>
    );
  }

  return <ColumnReveal pub={pub} players={players} me={me} />;
}

/** The TV's paper: every player a row, the columns opening one by one, then the round's totals. */
function StagePaper({ pub, players }: { pub: IsimPublic; players: PlayerInfo[] }) {
  const results = pub.results;
  if (!results) return null;
  const inGame = players.filter((p) => p.id in results);
  const showTotal = pub.revealStep >= CATEGORIES.length;
  return (
    <div className="ish-paper ish-paper--stage">
      <table className="ish-table">
        <thead>
          <tr>
            <th scope="col" className="sr-only">
              Oyuncu
            </th>
            {CATEGORIES.map((c, i) => (
              <th key={c} scope="col" className={i === pub.revealStep ? 'ish-th--on' : i > pub.revealStep ? 'ish-th--later' : ''}>
                {CATEGORY_LABEL[c]}
              </th>
            ))}
            <th scope="col" className={showTotal ? 'ish-th--on' : 'ish-th--later'}>
              Tur
            </th>
          </tr>
        </thead>
        <tbody>
          {inGame.map((p, row) => (
            <tr key={p.id}>
              <th scope="row">
                <span className="flex items-center gap-2">
                  <Avatar name={p.name} color={p.color} size={30} />
                  <span className="truncate">{p.name}</span>
                </span>
              </th>
              {CATEGORIES.map((c, i) => {
                const entry = results[p.id]?.[c];
                return (
                  <td key={c}>
                    {entry && i <= pub.revealStep ? <Cell key={`${pub.round}-${c}`} entry={entry} delay={i === pub.revealStep ? row * 140 : 0} large /> : <span className="ish-hidden" aria-label="kapalı" />}
                  </td>
                );
              })}
              <td>
                {showTotal ? (
                  <span className="num ish-bump text-h3" style={{ animationDelay: `${row * 110}ms` }}>
                    +{formatScore(pub.roundPoints[p.id] ?? 0)}
                  </span>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StageScores({ pub, players }: { pub: IsimPublic; players: PlayerInfo[] }) {
  const inGame = players.filter((p) => p.id in pub.scores);
  const leaders = [...inGame].sort((a, b) => (pub.scores[b.id] ?? 0) - (pub.scores[a.id] ?? 0)).slice(0, 5);
  return (
    <div className="card flex flex-col gap-2">
      <h2 className="text-h3">Öndekiler</h2>
      <ol className="rows text-lead">
        {leaders.map((p, i) => (
          <li key={p.id}>
            <span className="num w-6 shrink-0 text-muted">{i + 1}</span>
            <Avatar name={p.name} color={p.color} size={32} />
            <span className="min-w-0 flex-1 truncate">{p.name}</span>
            <span className="num">{formatScore(pub.scores[p.id] ?? 0)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function IsimStageScreen({ pub, players, clock }: StageScreenProps<IsimPublic>) {
  if (pub.phase === 'reveal' || pub.phase === 'done') {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-5">
          <OkeyTile face={pub.letter} tone={okeyTone(pub.round)} height={84} />
          <div className="flex flex-col">
            <p className="label">
              Tur {pub.round + 1}/{pub.rounds}
            </p>
            <h1 className="text-h2">Kâğıtlar açılıyor</h1>
          </div>
        </div>
        <StagePaper pub={pub} players={players} />
      </div>
    );
  }

  if (pub.phase === 'judge') {
    return (
      <div className="flex flex-col gap-8">
        <div className="flex items-end gap-6">
          <BardakBey size={150} className="shrink-0" />
          <div className="speech speech--large animate-speech">
            <p className="text-h3">Bunlar listemde yok. Telefonlardan oylayın: geçer mi, geçmez mi?</p>
          </div>
          <Countdown deadline={pub.deadline} clock={clock} className="ml-auto shrink-0 text-h2" />
        </div>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {pub.disputes.map((d, i) => (
            <div key={d.key} className="ish-judge ish-judge--stage animate-enter" style={{ animationDelay: `${i * 90}ms` }}>
              <span className="label">{CATEGORY_LABEL[d.category]}</span>
              <span className="ish-judge__word">{d.text}</span>
              <span className="flex items-center justify-between gap-2 text-small text-muted">
                <Faces ids={d.authors} players={players} size={24} />
                <span>{(pub.votedBy[d.key] ?? []).length} oy</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-8 ${pub.stoppedBy ? 'ish-quake' : ''}`} key={pub.stoppedBy ?? 'writing'}>
      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="flex items-center gap-8 lg:col-span-8">
          <LetterDraw pub={pub} clock={clock} size={150} />
          <div className="flex min-w-0 flex-col gap-3">
            <p className="label">
              Tur {pub.round + 1}/{pub.rounds}
            </p>
            <h1 className="text-h2">{pub.phase === 'draw' ? 'Torbadan harf çekiliyor…' : `${pub.letter} harfiyle yazın!`}</h1>
            <ul className="flex flex-wrap gap-2" aria-label="Sütunlar">
              {CATEGORIES.map((c, i) => (
                <li key={c} className="ish-tab ish-tab--big animate-enter" style={{ animationDelay: `${i * 80}ms` }}>
                  {CATEGORY_LABEL[c]}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="lg:col-span-4">
          <StageScores pub={pub} players={players} />
        </div>
      </div>
      {pub.phase === 'write' ? (
        <>
          <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
          {pub.stoppedBy ? (
            <div className="flex items-end gap-6">
              <BardakBey size={130} className="shrink-0" />
              <StopBanner pub={pub} players={players} clock={clock} large />
            </div>
          ) : null}
          <Writers pub={pub} players={players} large />
        </>
      ) : null}
    </div>
  );
}

/**
 * After the game: the words the table taught the lists. Copying gives the JSON lines to paste
 * into `public/content/isim-sehir.json`, so the next game knows them without a vote.
 */
export function IsimSummary({ pub, stage }: { pub: IsimPublic; players: PlayerInfo[]; stage: boolean }) {
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  if (pub.learned.length === 0) return null;
  const byCategory = groupWords(pub.learned);
  const copy = () => {
    const json = Object.fromEntries(byCategory.map(([c, words]) => [c, words]));
    navigator.clipboard.writeText(JSON.stringify(json, null, 1)).then(
      () => setCopied('done'),
      () => setCopied('failed'),
    );
  };
  return (
    <section className={stage ? 'flex flex-col gap-4' : 'card flex flex-col gap-4'} aria-labelledby="ish-learned">
      <h2 id="ish-learned" className="text-h3">
        Masanın öğrettiği kelimeler
      </h2>
      <p className="text-[var(--muted)]">Bunları masa oylayıp kabul etti. Listeye eklenirse bir dahaki oyunda oylamaya gerek kalmaz.</p>
      <dl className="flex flex-col gap-2">
        {byCategory.map(([c, words]) => (
          <div key={c} className="flex flex-wrap items-baseline gap-2">
            <dt className="label w-20 shrink-0">{CATEGORY_LABEL[c]}</dt>
            {words.map((w) => (
              <dd key={w} className="pill">
                {w}
              </dd>
            ))}
          </div>
        ))}
      </dl>
      {stage ? null : (
        <button type="button" className="btn btn--secondary self-start" onClick={copy}>
          {copied === 'done' ? <IconCheck /> : <IconCopy />}
          {copied === 'done' ? 'Kopyalandı' : copied === 'failed' ? 'Kopyalanamadı' : 'Listeye eklemek için kopyala'}
        </button>
      )}
    </section>
  );
}

function groupWords(words: readonly { category: Category; text: string }[]): [Category, string[]][] {
  return CATEGORIES.flatMap((c) => {
    const list = [...new Set(words.filter((w) => w.category === c).map((w) => w.text))];
    return list.length > 0 ? [[c, list] as [Category, string[]]] : [];
  });
}

const ROUND_OPTIONS = [3, 5, 8, 10].map((n) => ({ value: n, label: `${n} tur` }));
const SECOND_OPTIONS = [60, 90, 120, 180].map((n) => ({ value: n, label: n < 120 ? `${n} saniye` : `${n / 60} dakika` }));

export function IsimSettingsForm({ value, onChange }: { value: IsimSettings; onChange(v: IsimSettings): void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField label="Tur" value={value.rounds} options={ROUND_OPTIONS} onChange={(rounds) => onChange({ ...value, rounds })} />
      <SelectField
        label="Yazma süresi"
        value={value.secondsPerRound}
        options={SECOND_OPTIONS}
        onChange={(secondsPerRound) => onChange({ ...value, secondsPerRound })}
      />
    </div>
  );
}
