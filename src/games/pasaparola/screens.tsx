import { useEffect, useRef, useState, type FormEvent } from 'react';
import { playCorrect, playWrong } from '../../app/sound';
import { Avatar } from '../../ui/Avatar';
import { Countdown, TimeBar } from '../../ui/Countdown';
import { IconCheck } from '../../ui/icons';
import { formatScore } from '../../ui/scores';
import { OkeyTile } from '../../ui/okey';
import { okeyTone } from '../../ui/okeyTone';
import { CayMoment } from '../../ui/CayMoment';
import { SelectField } from '../../ui/SelectField';
import { AwayHint, LeftBadge, LeftList, LeftNotice } from '../shared/AwayNotice';
import { useAwayGuard } from '../shared/awayGuard';
import { CATEGORY_LABELS, DIFFICULTY_OPTIONS, QUESTION_CATEGORIES } from '../shared/questionBank';
import { upperTr } from '../../lib/text';
import type { PlayerId, PlayerInfo, PlayerScreenProps, StageScreenProps } from '../types';
import {
  FULL_ROUND,
  MAX_GUESS_LENGTH,
  WRONG_PENALTY,
  type PasaAction,
  type PasaCategory,
  type PasaMark,
  type PasaPrivate,
  type PasaPublic,
  type PasaReveal,
  type PasaSettings,
} from './logic';

const rule = (pub: Pick<PasaPublic, 'letter' | 'mode'>): string => (pub.mode === 'starts' ? `${pub.letter} ile başlar` : `İçinde ${pub.letter} geçer`);

const seconds = (ms: number): string => `${(ms / 1000).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} sn`;

const signed = (n: number): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatScore(Math.abs(n))}`;

/** The letter of the question, as an okey tile in the colour it has in the row. */
function Letter({ letter, index, size }: { letter: string; index: number; size: number }) {
  return <OkeyTile face={letter} tone={okeyTone(index)} height={size} className="okey--current" />;
}

/** The answer with the letter of the question marked in it: the first one, or the one inside. */
function Answer({ pub, answer }: { pub: Pick<PasaPublic, 'letter' | 'mode'>; answer: string }) {
  const chars = Array.from(answer);
  const at = pub.mode === 'starts' ? 0 : chars.findIndex((ch) => upperTr(ch) === pub.letter);
  if (at < 0 || upperTr(chars[at] ?? '') !== pub.letter) return <>{answer}</>;
  return (
    <>
      {chars.slice(0, at).join('')}
      <span className="underline decoration-[0.08em] underline-offset-[0.14em]">{chars[at]}</span>
      {chars.slice(at + 1).join('')}
    </>
  );
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The heart in the tile's dimple says how the letter went. */
const MARK_DIMPLE: Record<PasaMark, string> = {
  right: 'var(--color-mint)',
  wrong: 'var(--color-danger)',
  passed: 'var(--color-tea)',
  away: '#d8d0b4',
  left: 'var(--color-danger)',
};
const MARK_TEXT: Record<PasaMark, string> = { right: 'bildin', wrong: 'bilemedin', passed: 'pas', away: 'masada değildin', left: 'sekmeden çıktın' };

/**
 * Your own row of okey tiles: the heart in a played tile's dimple turns mint for right, red for
 * wrong and tea for a pass; a passed tile is turned face down.
 */
function MyRing({ pub, marks }: { pub: PasaPublic; marks: readonly PasaMark[] }) {
  // On a phone the whole alphabet is one sliding row (it used to take three rows and push the
  // answer box under the keyboard): keep the current letter in the middle of it.
  const strip = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = strip.current;
    const tile = el?.querySelector<HTMLElement>('[aria-current="step"]') ?? el?.children[Math.min(pub.index, el.children.length - 1)];
    if (!el || !(tile instanceof HTMLElement) || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: tile.offsetLeft - el.clientWidth / 2 + tile.offsetWidth / 2, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [pub.index]);
  return (
    <ol ref={strip} className="pasa-strip" aria-label="Harflerin">
      {pub.letters.map((letter, i) => {
        const mark = marks[i];
        const current = i === pub.index && mark === undefined;
        return (
          <li key={i} aria-current={current ? 'step' : undefined} className="flex">
            <OkeyTile
              face={letter}
              tone={okeyTone(i)}
              height={36}
              state={current ? 'current' : mark === 'passed' || mark === 'left' ? 'blank' : mark ? 'done' : undefined}
              dimple={mark ? MARK_DIMPLE[mark] : undefined}
              result={mark === 'right' ? 'right' : mark === 'wrong' || mark === 'left' ? 'wrong' : undefined}
            />
            <span className="sr-only">
              {letter}
              {mark ? `: ${MARK_TEXT[mark]}` : ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Clue({ pub }: { pub: PasaPublic }) {
  return (
    <div className="flex items-start gap-4">
      <Letter letter={pub.letter} index={pub.index} size={72} />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="label">
          Soru {pub.index + 1}/{pub.total} · {rule(pub)}
        </p>
        <h1 className="text-h3">{pub.question}</h1>
      </div>
    </div>
  );
}

function AnswerForm({ pub, priv, dispatch }: { pub: PasaPublic; priv: PasaPrivate; dispatch(action: PasaAction): void }) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const feedback = priv.feedback;
  const feedbackN = feedback?.n ?? 0;
  const feedbackKind = feedback?.kind;

  useEffect(() => {
    if (feedbackN > 0 && feedbackKind === 'wrong') playWrong();
  }, [feedbackN, feedbackKind]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const guess = text.trim();
    if (guess === '') return;
    dispatch({ type: 'guess', text: guess });
    setText('');
    input.current?.focus();
  };

  return (
    <div className="flex flex-col gap-3">
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={submit}>
        <div key={feedbackN} className={`min-w-0 flex-1 ${feedback?.kind === 'wrong' ? 'animate-shake' : ''}`}>
          <label htmlFor="pasa-answer" className="sr-only">
            Cevabın ({rule(pub)})
          </label>
          <input
            id="pasa-answer"
            ref={input}
            className="input"
            value={text}
            maxLength={MAX_GUESS_LENGTH}
            onChange={(e) => setText(e.target.value)}
            placeholder={`${rule(pub)}…`}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            autoFocus
          />
        </div>
        <button type="submit" className="btn btn--primary" disabled={text.trim() === ''}>
          Cevapla
        </button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="min-h-6 text-small" role="status">
          {feedback?.kind === 'wrong' ? (
            <span className="text-[var(--bad)]">
              “{feedback.text}” değil. Yanlış cevap {WRONG_PENALTY} puan götürür.
            </span>
          ) : feedback?.kind === 'close' ? (
            <span>“{feedback.text}” çok yakın: yazımını kontrol et, puanın gitmedi.</span>
          ) : (
            <span className="text-[var(--muted)]">Erken cevap daha çok puan. Yanlış cevap {WRONG_PENALTY} puan götürür.</span>
          )}
        </p>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => dispatch({ type: 'pass' })}>
          Pas geç
        </button>
      </div>
      {pub.index < 2 ? <AwayHint /> : null}
    </div>
  );
}

/** Who is done with the current question, without saying what they wrote. */
function Progress({ pub, players }: { pub: PasaPublic; players: PlayerInfo[] }) {
  const inGame = players.filter((p) => p.id in pub.scores);
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Kimler cevapladı">
      {inGame.map((p) => {
        const solved = pub.solved.includes(p.id);
        const passed = pub.passed.includes(p.id);
        const left = pub.left.includes(p.id);
        return (
          <li key={p.id} className="pill">
            <Avatar name={p.name} color={p.color} size={18} dim={!solved && !passed} />
            <span className={solved || passed ? '' : 'text-muted'}>{p.name}</span>
            {solved ? <IconCheck className="text-accent" aria-label="bildi" /> : left ? <LeftBadge /> : passed ? <span className="text-muted">pas</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

/** The answer and who got it, fastest first. */
function RevealRows({ reveal, players, me, large = false }: { reveal: PasaReveal; players: PlayerInfo[]; me?: PlayerId; large?: boolean }) {
  const byId = new Map(players.map((p) => [p.id, p]));
  if (reveal.solved.length === 0) {
    return <p className={large ? 'text-h3 text-[var(--muted)]' : 'text-[var(--muted)]'}>Bu soruyu bilen çıkmadı.</p>;
  }
  return (
    <ol className={`rows ${large ? 'text-lead' : ''}`}>
      {reveal.solved.map((row, i) => {
        const p = byId.get(row.id);
        if (!p) return null;
        return (
          <li key={row.id}>
            <span className="num w-6 shrink-0 text-[var(--muted)]">{i + 1}</span>
            <Avatar name={p.name} color={p.color} size={large ? 36 : 28} />
            <span className="min-w-0 flex-1 truncate">
              {p.name}
              {p.id === me ? <span className="text-[var(--muted)]"> (sen)</span> : null}
            </span>
            <span className="num text-small text-[var(--muted)]">{seconds(row.ms)}</span>
            <span className="num w-20 shrink-0 text-right">+{formatScore(row.points + row.bonus)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function myRevealLine(pub: PasaPublic, priv: PasaPrivate | null): string | null {
  if (!priv) return null;
  if (priv.status === 'solved') return `Bildin: bu sorudan ${signed(priv.gained)} puan.`;
  if (priv.gained < 0) return `Bilemedin: yanlış cevaplar ${signed(priv.gained)} puan.`;
  if (priv.left) return 'Sekmeden çıktığın için bu soru yandı.';
  return priv.status === 'passed' ? 'Pas geçtin.' : pub.reveal && pub.reveal.solved.length > 0 ? 'Süre yetmedi.' : null;
}

export function PasaPlayerScreen({ pub, priv, me, players, dispatch, clock }: PlayerScreenProps<PasaAction, PasaPublic, PasaPrivate>) {
  const status = priv?.status;
  useEffect(() => {
    if (status === 'solved') playCorrect();
  }, [status, pub.index]);
  // Leaving to look the answer up burns the question (see shared/awayGuard).
  useAwayGuard(pub.phase === 'question' && status === 'thinking', () => dispatch({ type: 'left' }));

  if (pub.phase !== 'question' && pub.reveal) {
    const last = pub.index + 1 >= pub.total;
    const mine = myRevealLine(pub, priv);
    return (
      <div className="flex flex-col gap-6">
        {priv ? <MyRing pub={pub} marks={priv.marks} /> : null}
        <div key={pub.index} className="ground-inverse card flex animate-enter flex-col gap-6">
          <div className="flex items-start gap-4">
            <Letter letter={pub.letter} index={pub.index} size={72} />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="label">
                Soru {pub.index + 1}/{pub.total} · {rule(pub)}
              </p>
              <h1 className="text-h2">
                <Answer pub={pub} answer={pub.reveal.answer} />
              </h1>
              <p className="text-[var(--muted)]">{pub.question}</p>
            </div>
          </div>
          {priv ? <CayMoment key={`t${pub.index}`} win={priv.status === 'solved'} /> : null}
          {mine ? <p className="font-medium">{mine}</p> : null}
          <RevealRows reveal={pub.reveal} players={players} me={me} />
          <LeftList ids={pub.left} names={new Map(players.map((p) => [p.id, p.name]))} />
        </div>
        {pub.phase === 'reveal' ? (
          <p className="text-center text-muted">
            {last ? 'Sonuçlar' : 'Sıradaki soru'} <Countdown deadline={pub.deadline} clock={clock} /> sonra.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {priv ? <MyRing pub={pub} marks={priv.marks} /> : null}
      <div className="ground-inverse card flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <Clue pub={pub} />
          <Countdown deadline={pub.deadline} clock={clock} className="shrink-0 text-lead sm:text-h3" />
        </div>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        {priv === null ? (
          <p className="text-[var(--muted)]">Cevap hakkın yok: bu oyunu izliyorsun.</p>
        ) : priv.status === 'solved' ? (
          <p className="flex items-center gap-2 font-medium" role="status">
            <IconCheck />
            Bildin: {signed(priv.gained)} puan. Diğerleri bekleniyor.
          </p>
        ) : priv.left ? (
          <LeftNotice />
        ) : priv.status === 'passed' ? (
          <p className="font-medium" role="status">
            Pas geçtin. Cevap süre dolunca açılacak.
          </p>
        ) : (
          <AnswerForm key={pub.index} pub={pub} priv={priv} dispatch={dispatch} />
        )}
      </div>
      <Progress pub={pub} players={players} />
    </div>
  );
}

/** The letters of the round as a row of okey tiles: played ones fade, the current one lifts. */
function LetterRing({ pub }: { pub: PasaPublic }) {
  // The whole alphabet has to sit on one line of the TV.
  const dense = pub.letters.length > 24;
  return (
    <ol className={`flex flex-wrap pt-3 ${dense ? 'gap-1.5' : 'gap-2'}`} aria-label={`Soru ${pub.index + 1}/${pub.total}`}>
      {pub.letters.map((letter, i) => {
        const current = i === pub.index;
        const done = i < pub.index;
        return (
          <li key={i} aria-current={current ? 'step' : undefined} className="flex">
            <OkeyTile face={letter} tone={okeyTone(i)} height={dense ? 44 : 58} state={current ? 'current' : done ? 'done' : undefined} />
            <span className="sr-only">{letter}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function PasaStageScreen({ pub, players, clock }: StageScreenProps<PasaPublic>) {
  const inGame = players.filter((p) => p.id in pub.scores);
  const leaders = [...inGame].sort((a, b) => (pub.scores[b.id] ?? 0) - (pub.scores[a.id] ?? 0)).slice(0, 5);

  return (
    <div className="flex flex-col gap-10">
      <LetterRing pub={pub} />
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-6">
        <div className="flex flex-col gap-6 lg:col-span-8">
          <div className="flex items-center gap-5">
            <Letter letter={pub.letter} index={pub.index} size={112} />
            <p className="text-h3 text-muted">{rule(pub)}</p>
          </div>
          <h1 className="text-h2">{pub.question}</h1>
          {pub.reveal ? (
            <p key={pub.index} className="animate-enter font-display text-tv tracking-[-0.035em] text-accent">
              <Answer pub={pub} answer={pub.reveal.answer} />
            </p>
          ) : (
            <>
              <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
              <ul className="flex flex-wrap gap-3" aria-label="Kimler cevapladı">
                {inGame.map((p) => {
                  const solved = pub.solved.includes(p.id);
                  const passed = pub.passed.includes(p.id);
                  const left = pub.left.includes(p.id);
                  return (
                    <li key={p.id} className="flex items-center gap-3 rounded-full border border-line py-2 pl-2 pr-5 text-lead">
                      <Avatar name={p.name} color={p.color} size={36} dim={!solved && !passed} />
                      <span className={solved || passed ? '' : 'text-muted'}>{p.name}</span>
                      {solved ? <IconCheck className="text-accent" /> : left ? <LeftBadge large /> : passed ? <span className="text-muted">pas</span> : null}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
        <div className="lg:col-span-4">
          {pub.reveal ? (
            <div key={pub.index} className="ground-inverse card animate-enter">
              <RevealRows reveal={pub.reveal} players={players} large />
              <LeftList ids={pub.left} names={new Map(players.map((p) => [p.id, p.name]))} large />
            </div>
          ) : (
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
          )}
        </div>
      </div>
    </div>
  );
}

const QUESTION_OPTIONS = [
  { value: FULL_ROUND, label: `Bütün alfabe (${FULL_ROUND} harf)` },
  ...[20, 15, 10].map((n) => ({ value: n, label: `Kısa tur: ${n} harf` })),
];
const SECOND_OPTIONS = [10, 15, 20, 30, 45].map((n) => ({ value: n, label: `${n} saniye` }));
const CATEGORY_OPTIONS: { value: PasaCategory; label: string }[] = [
  { value: 'mixed', label: 'Karışık' },
  ...QUESTION_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] })),
];

export function PasaSettingsForm({ value, onChange }: { value: PasaSettings; onChange(v: PasaSettings): void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField label="Tur" value={value.questions} options={QUESTION_OPTIONS} onChange={(questions) => onChange({ ...value, questions })} />
      <SelectField
        label="Soru süresi"
        value={value.secondsPerQuestion}
        options={SECOND_OPTIONS}
        onChange={(secondsPerQuestion) => onChange({ ...value, secondsPerQuestion })}
      />
      <SelectField label="Kategori" value={value.category} options={CATEGORY_OPTIONS} onChange={(category) => onChange({ ...value, category })} />
      <SelectField label="Zorluk" value={value.difficulty} options={DIFFICULTY_OPTIONS} onChange={(difficulty) => onChange({ ...value, difficulty })} />
    </div>
  );
}
