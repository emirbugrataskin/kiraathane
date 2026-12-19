import { useEffect, useState, type FormEvent } from 'react';
import { playCorrect } from '../../app/sound';
import { Avatar } from '../../ui/Avatar';
import { Countdown, TimeBar } from '../../ui/Countdown';
import { IconCheck } from '../../ui/icons';
import { formatScore } from '../../ui/scores';
import { SelectField } from '../../ui/SelectField';
import { AwayHint, LeftBadge, LeftList, LeftNotice } from '../shared/AwayNotice';
import { useAwayGuard } from '../shared/awayGuard';
import { CATEGORY_LABELS, DIFFICULTY_OPTIONS, QUESTION_CATEGORIES } from '../shared/questionBank';
import type { PlayerId, PlayerInfo, PlayerScreenProps, StageScreenProps } from '../types';
import {
  FURTHEST_PENALTY,
  parseNumberInput,
  type Chip,
  type TahminAction,
  type TahminCategory,
  type TahminPrivate,
  type TahminPublic,
  type TahminResult,
  type TahminSettings,
} from './logic';

/** Units that are labels rather than amounts: no thousands separator ("1971", not "1.971"). */
const PLAIN_UNITS = new Set(['yıl', 'port no', 'durum kodu']);

function formatValue(value: number, unit: string): string {
  const plain = PLAIN_UNITS.has(unit);
  return value.toLocaleString('tr-TR', { maximumFractionDigits: value < 100 ? 3 : 1, useGrouping: !plain });
}

/** "27,8 milyon satır", "%78"; a year, port or status code stands alone ("1971"). */
function withUnit(value: number, unit: string): string {
  const number = formatValue(value, unit);
  if (PLAIN_UNITS.has(unit)) return number;
  return unit === '%' ? `%${number}` : `${number} ${unit}`;
}

/** The same as `withUnit`, with the figure in the tabular face. */
function Value({ value, unit }: { value: number; unit: string }) {
  const number = <span className="num">{formatValue(value, unit)}</span>;
  if (PLAIN_UNITS.has(unit)) return number;
  return unit === '%' ? <>%{number}</> : <>{number} {unit}</>;
}

const signed = (n: number): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatScore(Math.abs(n))}`;

const CHIPS: { chip: Chip; name: string }[] = [
  { chip: 1, name: 'Temkinli' },
  { chip: 2, name: 'Eminim' },
  { chip: 3, name: 'Çok eminim' },
];

function ChipPicker({ value, onChange }: { value: Chip; onChange(chip: Chip): void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-small font-medium">Güven fişin</legend>
      <div className="grid grid-cols-3 gap-2">
        {CHIPS.map(({ chip, name }) => {
          const on = value === chip;
          return (
            <label
              key={chip}
              className={`flex cursor-pointer flex-col items-center gap-1 rounded-sm border px-2 py-3 text-center transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--action)] ${
                on ? 'border-transparent bg-[var(--action)] text-[var(--action-ink)]' : 'border-[var(--line-strong)] hover:border-[var(--ink)]'
              }`}
            >
              <input type="radio" name="tahmin-chip" className="sr-only" checked={on} onChange={() => onChange(chip)} />
              <span className="num text-h3 leading-none">{chip}x</span>
              <span className="text-small">{name}</span>
            </label>
          );
        })}
      </div>
      <p className="text-small text-[var(--muted)]">
        Fiş, sıralama puanını çarpar. En uzak tahmin 2x ya da 3x fişle yapıldıysa {FURTHEST_PENALTY} × fiş puan kaybeder.
      </p>
    </fieldset>
  );
}

function GuessForm({ pub, dispatch }: { pub: TahminPublic; dispatch(action: TahminAction): void }) {
  const [text, setText] = useState('');
  const [chip, setChip] = useState<Chip>(1);
  const value = parseNumberInput(text);
  const invalid = text.trim() !== '' && value === null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (value !== null) dispatch({ type: 'guess', value, chip });
  };

  return (
    <form className="flex flex-col gap-6" onSubmit={submit}>
      <div className="field">
        <label htmlFor="tahmin-value">Tahminin ({pub.unit})</label>
        <input
          id="tahmin-value"
          className="input num"
          value={text}
          onChange={(e) => setText(e.target.value)}
          inputMode="decimal"
          autoComplete="off"
          maxLength={24}
          aria-invalid={invalid}
          aria-describedby="tahmin-hint"
          placeholder="Bir sayı yaz"
          autoFocus
        />
        <p id="tahmin-hint" className={invalid ? 'field__error' : 'text-small text-[var(--muted)]'}>
          {invalid
            ? 'Sıfırdan büyük bir sayı yaz. Örnek: 1500, 1.500 ya da 2,5'
            : value !== null
              ? `Okunan: ${withUnit(value, pub.unit)}`
              : 'Binlik için nokta, ondalık için virgül kullanabilirsin.'}
        </p>
      </div>
      <ChipPicker value={chip} onChange={setChip} />
      <button type="submit" className="btn btn--primary" disabled={value === null}>
        Tahmini kilitle
      </button>
    </form>
  );
}

interface Dot {
  result: TahminResult;
  player: PlayerInfo;
  /** 0..1 along the line. */
  x: number;
  lane: number;
  /** Pinned to an edge because the guess is off the chart. */
  off: boolean;
}

/** How far the line reaches on each side of the answer before guesses are pinned to the edge. */
const MAX_DECADES = 3;

/**
 * Lay the guesses out on a log scale: equal ratios are equal distances, like the scoring.
 * Dots that would overlap go to the next lane up.
 */
function layout(answer: number, results: TahminResult[], players: PlayerInfo[], minGap: number): { dots: Dot[]; answerX: number; lanes: number } {
  const byId = new Map(players.map((p) => [p.id, p]));
  const center = Math.log10(answer);
  const clip = (v: number) => Math.min(center + MAX_DECADES, Math.max(center - MAX_DECADES, Math.log10(v)));
  const logs = results.map((r) => clip(r.value));
  const lo = Math.min(center, ...logs);
  const hi = Math.max(center, ...logs);
  const span = hi - lo;
  const pad = 0.08;
  const toX = (log: number) => (span < 1e-12 ? 0.5 : pad + ((log - lo) / span) * (1 - 2 * pad));

  const laneEnds: number[] = [];
  const dots: Dot[] = [];
  const placed = results
    .flatMap((result, i) => {
      const player = byId.get(result.id);
      const log = logs[i];
      return player && log !== undefined ? [{ result, player, x: toX(log), off: Math.abs(Math.log10(result.value) - center) > MAX_DECADES }] : [];
    })
    .sort((a, b) => a.x - b.x);
  for (const item of placed) {
    let lane = laneEnds.findIndex((end) => item.x - end >= minGap);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = item.x;
    dots.push({ ...item, lane });
  }
  return { dots, answerX: toX(center), lanes: Math.max(1, laneEnds.length) };
}

/** The reveal: every guess and the true value on one line. Guesses land first, then the answer. */
function NumberLine({
  answer,
  unit,
  results,
  players,
  size,
}: {
  answer: number;
  unit: string;
  results: TahminResult[];
  players: PlayerInfo[];
  size: 'seat' | 'stage';
}) {
  const dot = size === 'stage' ? 48 : 32;
  const laneHeight = dot + 8;
  const { dots, answerX, lanes } = layout(answer, results, players, size === 'stage' ? 0.045 : 0.085);
  const top = lanes * laneHeight + 12;
  const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
  const answerDelay = 300 + dots.length * 140;
  // Land the furthest guesses first, so the closest one arrives last.
  const landing = [...dots].sort((a, b) => b.result.rank - a.result.rank).map((d) => d.result.id);
  const description = `Doğru cevap ${withUnit(answer, unit)}. ${dots.map((d) => `${d.player.name}: ${formatValue(d.result.value, unit)}`).join(', ')}.`;

  return (
    <div role="img" aria-label={description} className="relative w-full select-none" style={{ height: top + (size === 'stage' ? 72 : 56) }}>
      <span className="absolute inset-x-0 h-px bg-[var(--line-strong)]" style={{ top }} />
      <span className="absolute w-0.5 animate-enter bg-[var(--action)]" style={{ left: pct(answerX), top: 0, height: top + 8, marginLeft: -1, animationDelay: `${answerDelay}ms` }} />
      {dots.map((d) => (
        <span
          key={d.result.id}
          className="absolute z-[1] animate-pop"
          title={`${d.player.name}: ${withUnit(d.result.value, unit)}`}
          style={{
            left: pct(d.x),
            top: top - (d.lane + 1) * laneHeight,
            marginLeft: -dot / 2,
            animationDelay: `${landing.indexOf(d.result.id) * 140}ms`,
          }}
        >
          <Avatar name={d.player.name} color={d.player.color} size={dot} dim={d.off} />
        </span>
      ))}
      <span
        className={`absolute animate-enter whitespace-nowrap font-medium ${size === 'stage' ? 'text-lead' : 'text-small'}`}
        style={{
          top: top + 12,
          animationDelay: `${answerDelay}ms`,
          ...(answerX < 0.25 ? { left: pct(Math.max(0, answerX - 0.02)) } : answerX > 0.75 ? { right: pct(Math.max(0, 1 - answerX - 0.02)) } : { left: pct(answerX), transform: 'translateX(-50%)' }),
        }}
      >
        Doğrusu <Value value={answer} unit={unit} />
      </span>
    </div>
  );
}

function ResultRows({ results, unit, players, me, large = false }: { results: TahminResult[]; unit: string; players: PlayerInfo[]; me?: PlayerId; large?: boolean }) {
  const byId = new Map(players.map((p) => [p.id, p]));
  return (
    <ol className={`rows ${large ? 'text-lead' : ''}`}>
      {results.map((r) => {
        const p = byId.get(r.id);
        if (!p) return null;
        return (
          <li key={r.id}>
            <span className="num w-6 shrink-0 text-[var(--muted)]">{r.rank}</span>
            <Avatar name={p.name} color={p.color} size={large ? 36 : 28} />
            {/* Guess and chip sit under the name, so a phone has room for the name itself. */}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">
                {p.name}
                {p.id === me ? <span className="text-[var(--muted)]"> (sen)</span> : null}
              </span>
              <span className="truncate text-small tabular-nums text-[var(--muted)]">
                {withUnit(r.value, unit)} · {r.chip}x
              </span>
            </span>
            <span className={`num shrink-0 text-right ${r.points < 0 ? 'text-[var(--bad)]' : ''}`}>{signed(r.points)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Source({ text }: { text: string }) {
  const match = /^(.*?)(?:\s*[—–-]\s*)?(https?:\/\/\S+)$/.exec(text);
  if (!match) return <p className="text-small text-[var(--muted)]">Kaynak: {text}</p>;
  const [, name = '', url = ''] = match;
  return (
    <p className="text-small text-[var(--muted)]">
      Kaynak:{' '}
      <a className="link" href={url} target="_blank" rel="noreferrer noopener">
        {name.trim() || url}
      </a>
    </p>
  );
}

function myResultLine(result: TahminResult | undefined, priv: TahminPrivate | null): string | null {
  if (!priv) return null;
  if (!result) return priv.left ? 'Sekmeden çıktığın için bu soru yandı.' : 'Bu soruda tahmin kilitlemedin.';
  if (result.penalized) return `En uzak tahmin seninkiydi ve ${result.chip}x fiş basmıştın: ${signed(result.points)} puan.`;
  if (result.rank === 1) return `En yakın tahmin senin: ${signed(result.points)} puan.`;
  return `${result.rank}. oldun: ${signed(result.points)} puan.`;
}

export function TahminPlayerScreen({ pub, priv, me, players, dispatch, clock }: PlayerScreenProps<TahminAction, TahminPublic, TahminPrivate>) {
  const reveal = pub.reveal;
  const mine = reveal?.results.find((r) => r.id === me);
  const won = mine?.rank === 1 && !mine.penalized;
  useEffect(() => {
    if (won) playCorrect();
  }, [won, pub.index]);
  // Leaving to look the number up burns the question (see shared/awayGuard).
  useAwayGuard(pub.phase === 'guess' && priv !== null && priv.guess === null && !priv.left, () => dispatch({ type: 'left' }));

  if (reveal) {
    const last = pub.index + 1 >= pub.total;
    const line = myResultLine(mine, priv);
    return (
      <div className="flex flex-col gap-6">
        <div key={pub.index} className="ground-inverse card flex animate-enter flex-col gap-6">
          <div className="flex flex-col gap-1">
            <p className="label">
              Soru {pub.index + 1}/{pub.total} · {pub.question}
            </p>
            <h1 className="text-h2">{withUnit(reveal.answer, pub.unit)}</h1>
          </div>
          {reveal.results.length > 0 ? (
            <>
              <NumberLine answer={reveal.answer} unit={pub.unit} results={reveal.results} players={players} size="seat" />
              {line ? <p className="font-medium">{line}</p> : null}
              <ResultRows results={reveal.results} unit={pub.unit} players={players} me={me} />
            </>
          ) : (
            <p className="text-[var(--muted)]">Bu soruya kimse tahmin kilitlemedi.</p>
          )}
          <LeftList ids={pub.left} names={new Map(players.map((p) => [p.id, p.name]))} />
          <Source text={reveal.source} />
        </div>
        {pub.phase === 'reveal' ? (
          <p className="text-center text-muted">
            {last ? 'Sonuçlar' : 'Sıradaki soru'} <Countdown deadline={pub.deadline} clock={clock} /> sonra.
          </p>
        ) : null}
      </div>
    );
  }

  const inGame = players.filter((p) => p.id in pub.scores);
  return (
    <div className="flex flex-col gap-6">
      <div className="ground-inverse card flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="label">
              Soru {pub.index + 1}/{pub.total}
            </p>
            <h1 className="text-h3">{pub.question}</h1>
          </div>
          <Countdown deadline={pub.deadline} clock={clock} className="shrink-0 text-h3" />
        </div>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        {priv === null ? (
          <p className="text-[var(--muted)]">Tahmin hakkın yok: bu oyunu izliyorsun.</p>
        ) : priv.guess ? (
          <p className="flex items-center gap-2 font-medium" role="status">
            <IconCheck />
            <span>
              Tahminin kilitlendi: <Value value={priv.guess.value} unit={pub.unit} />, {priv.guess.chip}x fiş. Diğerleri bekleniyor.
            </span>
          </p>
        ) : priv.left ? (
          <LeftNotice />
        ) : (
          <>
            <GuessForm key={pub.index} pub={pub} dispatch={dispatch} />
            {pub.index < 2 ? <AwayHint /> : null}
          </>
        )}
      </div>
      <ul className="flex flex-wrap gap-2" aria-label="Kimler tahmin etti">
        {inGame.map((p) => {
          const done = pub.submitted.includes(p.id);
          return (
            <li key={p.id} className="pill">
              <Avatar name={p.name} color={p.color} size={18} dim={!done} />
              <span className={done ? '' : 'text-muted'}>{p.name}</span>
              {done ? <IconCheck className="text-accent" aria-label="kilitledi" /> : pub.left.includes(p.id) ? <LeftBadge /> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function TahminStageScreen({ pub, players, clock }: StageScreenProps<TahminPublic>) {
  const reveal = pub.reveal;
  const inGame = players.filter((p) => p.id in pub.scores);

  if (reveal) {
    return (
      <div key={pub.index} className="grid animate-enter gap-10 lg:grid-cols-12 lg:gap-6">
        <div className="flex flex-col gap-8 lg:col-span-8">
          <p className="text-h3 text-muted">{pub.question}</p>
          <h1 className="font-display text-tv tracking-[-0.035em] text-accent">{withUnit(reveal.answer, pub.unit)}</h1>
          {reveal.results.length > 0 ? (
            <NumberLine answer={reveal.answer} unit={pub.unit} results={reveal.results} players={players} size="stage" />
          ) : (
            <p className="text-h3 text-muted">Bu soruya kimse tahmin kilitlemedi.</p>
          )}
        </div>
        {reveal.results.length > 0 ? (
          <div className="lg:col-span-4">
            <div className="ground-inverse card">
              <ResultRows results={reveal.results} unit={pub.unit} players={players} large />
            </div>
            <div className="mt-4">
              <LeftList ids={pub.left} names={new Map(players.map((p) => [p.id, p.name]))} large />
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-8">
      <h1 className="text-h2">{pub.question}</h1>
      <p className="text-h3 text-muted">
        Herkes bir sayı yazıyor ({pub.unit}) ve güven fişini seçiyor: 1x, 2x ya da 3x.
      </p>
      <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
      <ul className="flex flex-wrap gap-3" aria-label="Kimler tahmin etti">
        {inGame.map((p) => {
          const done = pub.submitted.includes(p.id);
          return (
            <li key={p.id} className="flex items-center gap-3 rounded-full border border-line py-2 pl-2 pr-5 text-lead">
              <Avatar name={p.name} color={p.color} size={36} dim={!done} />
              <span className={done ? '' : 'text-muted'}>{p.name}</span>
              {done ? <IconCheck className="text-accent" /> : pub.left.includes(p.id) ? <LeftBadge large /> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const QUESTION_OPTIONS = [5, 8, 10, 12, 15].map((n) => ({ value: n, label: `${n} soru` }));
const SECOND_OPTIONS = [30, 45, 60, 90].map((n) => ({ value: n, label: `${n} saniye` }));
const CATEGORY_OPTIONS: { value: TahminCategory; label: string }[] = [
  { value: 'mixed', label: 'Karışık' },
  ...QUESTION_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] })),
];

export function TahminSettingsForm({ value, onChange }: { value: TahminSettings; onChange(v: TahminSettings): void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField label="Soru sayısı" value={value.questions} options={QUESTION_OPTIONS} onChange={(questions) => onChange({ ...value, questions })} />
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
