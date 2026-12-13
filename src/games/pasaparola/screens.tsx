import { useEffect, useRef, useState, type FormEvent } from 'react';
import { playCorrect, playWrong } from '../../app/sound';
import { Avatar } from '../../ui/Avatar';
import { Countdown, TimeBar } from '../../ui/Countdown';
import { IconCheck } from '../../ui/icons';
import { formatScore } from '../../ui/scores';
import { SelectField } from '../../ui/SelectField';
import type { PlayerId, PlayerInfo, PlayerScreenProps, StageScreenProps } from '../types';
import {
  MAX_GUESS_LENGTH,
  WRONG_PENALTY,
  type PasaAction,
  type PasaCategory,
  type PasaPrivate,
  type PasaPublic,
  type PasaReveal,
  type PasaSettings,
} from './logic';

const rule = (pub: Pick<PasaPublic, 'letter' | 'mode'>): string => (pub.mode === 'starts' ? `${pub.letter} ile başlar` : `İçinde ${pub.letter} geçer`);

const seconds = (ms: number): string => `${(ms / 1000).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} sn`;

const signed = (n: number): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatScore(Math.abs(n))}`;

/** The letter of the question, as the round disc of the TV show. */
function Letter({ letter, size }: { letter: string; size: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--action)] font-display text-[var(--action-ink)]"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.5), lineHeight: 1 }}
    >
      {letter}
    </span>
  );
}

function Clue({ pub }: { pub: PasaPublic }) {
  return (
    <div className="flex items-start gap-4">
      <Letter letter={pub.letter} size={56} />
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
        return (
          <li key={p.id} className="pill">
            <Avatar name={p.name} color={p.color} size={18} dim={!solved && !passed} />
            <span className={solved || passed ? '' : 'text-muted'}>{p.name}</span>
            {solved ? <IconCheck className="text-accent" aria-label="bildi" /> : passed ? <span className="text-muted">pas</span> : null}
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
  return priv.status === 'passed' ? 'Pas geçtin.' : pub.reveal && pub.reveal.solved.length > 0 ? 'Süre yetmedi.' : null;
}

export function PasaPlayerScreen({ pub, priv, me, players, dispatch, clock }: PlayerScreenProps<PasaAction, PasaPublic, PasaPrivate>) {
  const status = priv?.status;
  useEffect(() => {
    if (status === 'solved') playCorrect();
  }, [status, pub.index]);

  if (pub.phase !== 'question' && pub.reveal) {
    const last = pub.index + 1 >= pub.total;
    const mine = myRevealLine(pub, priv);
    return (
      <div className="flex flex-col gap-6">
        <div key={pub.index} className="ground-inverse card flex animate-enter flex-col gap-6">
          <div className="flex items-start gap-4">
            <Letter letter={pub.letter} size={56} />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="label">
                Soru {pub.index + 1}/{pub.total} · {pub.question}
              </p>
              <h1 className="text-h2">{pub.reveal.answer}</h1>
            </div>
          </div>
          {mine ? <p className="font-medium">{mine}</p> : null}
          <RevealRows reveal={pub.reveal} players={players} me={me} />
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
      <div className="ground-inverse card flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <Clue pub={pub} />
          <Countdown deadline={pub.deadline} clock={clock} className="shrink-0 text-h3" />
        </div>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        {priv === null ? (
          <p className="text-[var(--muted)]">Cevap hakkın yok: bu oyunu izliyorsun.</p>
        ) : priv.status === 'solved' ? (
          <p className="flex items-center gap-2 font-medium" role="status">
            <IconCheck />
            Bildin: {signed(priv.gained)} puan. Diğerleri bekleniyor.
          </p>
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

/** The letters of the round in a row: done ones filled, the current one in the accent. */
function LetterRing({ pub }: { pub: PasaPublic }) {
  return (
    <ol className="flex flex-wrap gap-2" aria-label={`Soru ${pub.index + 1}/${pub.total}`}>
      {pub.letters.map((letter, i) => {
        const current = i === pub.index;
        const done = i < pub.index;
        return (
          <li
            key={i}
            aria-current={current ? 'step' : undefined}
            className={`flex h-10 w-10 items-center justify-center rounded-full border font-display text-lead leading-none ${
              current ? 'border-transparent bg-accent text-accent-ink' : done ? 'border-transparent bg-surface text-muted' : 'border-line-strong text-ink'
            }`}
          >
            {letter}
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
            <Letter letter={pub.letter} size={88} />
            <p className="text-h3 text-muted">{rule(pub)}</p>
          </div>
          <h1 className="text-h2">{pub.question}</h1>
          {pub.reveal ? (
            <p key={pub.index} className="animate-enter font-display text-tv tracking-[-0.035em] text-accent">
              {pub.reveal.answer}
            </p>
          ) : (
            <>
              <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
              <ul className="flex flex-wrap gap-3" aria-label="Kimler cevapladı">
                {inGame.map((p) => {
                  const solved = pub.solved.includes(p.id);
                  const passed = pub.passed.includes(p.id);
                  return (
                    <li key={p.id} className="flex items-center gap-3 rounded-full border border-line py-2 pl-2 pr-5 text-lead">
                      <Avatar name={p.name} color={p.color} size={36} dim={!solved && !passed} />
                      <span className={solved || passed ? '' : 'text-muted'}>{p.name}</span>
                      {solved ? <IconCheck className="text-accent" /> : passed ? <span className="text-muted">pas</span> : null}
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

const QUESTION_OPTIONS = [5, 10, 15, 20, 25].map((n) => ({ value: n, label: `${n} soru` }));
const SECOND_OPTIONS = [10, 15, 20, 30, 45].map((n) => ({ value: n, label: `${n} saniye` }));
const CATEGORY_OPTIONS: { value: PasaCategory; label: string }[] = [
  { value: 'mixed', label: 'Karışık' },
  { value: 'tech', label: 'Yazılım ve teknoloji' },
  { value: 'general', label: 'Genel kültür' },
];

export function PasaSettingsForm({ value, onChange }: { value: PasaSettings; onChange(v: PasaSettings): void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SelectField label="Soru sayısı" value={value.questions} options={QUESTION_OPTIONS} onChange={(questions) => onChange({ ...value, questions })} />
      <SelectField
        label="Soru süresi"
        value={value.secondsPerQuestion}
        options={SECOND_OPTIONS}
        onChange={(secondsPerQuestion) => onChange({ ...value, secondsPerQuestion })}
      />
      <SelectField label="Sorular" value={value.category} options={CATEGORY_OPTIONS} onChange={(category) => onChange({ ...value, category })} />
    </div>
  );
}
