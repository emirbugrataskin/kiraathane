import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { OkeyHeart } from '../../ui/okey';
import { okeyTone } from '../../ui/okeyTone';
import { cleanLine } from '../../lib/text';
import { Avatar } from '../../ui/Avatar';
import { IconCheck } from '../../ui/icons';
import type { PlayerId, PlayerInfo } from '../types';

/*
 * The pieces of a "write → vote → reveal" game (Yalancı, Ekipten Kim?, Meme Quiplash).
 * They only draw and collect input; what a phase means and when it ends is the game's logic.
 */

export interface WriteField {
  key: string;
  label: string;
  placeholder?: string;
  maxLength: number;
  /** Shortest accepted text; 0 makes the field optional. */
  minLength?: number;
}

/**
 * One or more short texts and one button. Enter sends. `problem` is what the host said about the
 * last attempt (e.g. "that is the truth"); change `problemKey` to replay the shake for a new one.
 */
export function WritePhase({
  fields,
  submitLabel,
  onSubmit,
  problem = null,
  problemKey = 0,
  check,
  preview,
  children,
}: {
  fields: readonly WriteField[];
  submitLabel: string;
  onSubmit(values: Record<string, string>): void;
  problem?: string | null;
  problemKey?: number;
  /** Extra rule across fields; return what is wrong, or null. */
  check?(values: Record<string, string>): string | null;
  /** Drawn above the fields from what is typed so far (a live preview). */
  preview?(values: Record<string, string>): ReactNode;
  /** Shown between the fields and the button (a hint). */
  children?: ReactNode;
}) {
  const id = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const [dismissedKey, setDismissedKey] = useState(-1);
  const cleaned = Object.fromEntries(fields.map((f) => [f.key, cleanLine(values[f.key] ?? '', f.maxLength)]));
  // Every field long enough, and something written at all (all fields may be optional).
  const complete = fields.every((f) => (cleaned[f.key] ?? '').length >= (f.minLength ?? 1)) && fields.some((f) => cleaned[f.key] !== '');
  const localProblem = complete && check ? check(cleaned) : null;
  // The host's verdict belongs to what was sent; it goes away once the text is edited.
  const shownProblem = localProblem ?? (dismissedKey === problemKey ? null : problem);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!complete || localProblem) return;
    onSubmit(cleaned);
  };

  return (
    <form className="flex flex-col gap-6" onSubmit={submit}>
      {preview?.(cleaned)}
      <div key={problemKey} className={`flex flex-col gap-4 ${problem ? 'animate-shake' : ''}`}>
        {fields.map((f, i) => {
          const value = values[f.key] ?? '';
          return (
            <div key={f.key} className="field">
              <label htmlFor={`${id}-${f.key}`}>{f.label}</label>
              <input
                id={`${id}-${f.key}`}
                className="input"
                value={value}
                onChange={(e) => {
                  setDismissedKey(problemKey);
                  setValues({ ...values, [f.key]: e.target.value });
                }}
                placeholder={f.placeholder}
                maxLength={f.maxLength}
                autoComplete="off"
                autoFocus={i === 0}
                aria-invalid={shownProblem !== null && i === 0}
                aria-describedby={shownProblem !== null && i === 0 ? `${id}-problem` : undefined}
              />
            </div>
          );
        })}
        {shownProblem !== null ? (
          <p id={`${id}-problem`} className="field__error" role="alert">
            {shownProblem}
          </p>
        ) : null}
      </div>
      {children}
      <button type="submit" className="btn btn--primary" disabled={!complete || localProblem !== null}>
        {submitLabel}
      </button>
    </form>
  );
}

export interface VoteOption {
  id: string;
  content: ReactNode;
  /** Cannot be picked (your own entry); `note` says why. */
  disabled?: boolean;
  note?: string;
}

/** Pick one, then lock it in. `grid` is for pictures, `list` for lines of text. */
export function VotePhase({
  legend,
  options,
  submitLabel = 'Seçimi kilitle',
  layout = 'list',
  onVote,
}: {
  legend: string;
  options: readonly VoteOption[];
  submitLabel?: string;
  /** `okey`: every option is a big okey tile on a wooden rack, numbered in okey colours. */
  layout?: 'list' | 'grid' | 'okey';
  onVote(id: string): void;
}) {
  const name = useId();
  const [picked, setPicked] = useState<string | null>(null);
  const choice = options.some((o) => o.id === picked && !o.disabled) ? picked : null;

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (choice !== null) onVote(choice);
      }}
    >
      <fieldset>
        <legend className="mb-3 text-small font-medium">{legend}</legend>
        {layout === 'okey' ? (
          <div className="okey-rack grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
            {options.map((o, i) => {
              const on = choice === o.id;
              return (
                <label
                  key={o.id}
                  className={`okey okey-choice okey--${okeyTone(i)} has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-[var(--color-cobalt)] ${
                    o.disabled ? 'okey--disabled' : on ? 'okey--picked' : ''
                  }`}
                >
                  <input type="radio" name={name} className="sr-only" checked={on} disabled={o.disabled} onChange={() => setPicked(o.id)} />
                  <span className="okey__face" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="okey-choice__text">{o.content}</span>
                  {o.note ? <span className="text-small font-bold">{o.note}</span> : null}
                  <span className="okey__dimple" aria-hidden="true">
                    <OkeyHeart />
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
        <div className={layout === 'grid' ? 'grid gap-3 sm:grid-cols-2' : 'flex flex-col gap-2'}>
          {options.map((o) => {
            const on = choice === o.id;
            return (
              <label
                key={o.id}
                className={`flex min-h-12 flex-col gap-2 rounded-sm border transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--action)] ${
                  layout === 'grid' ? 'p-2' : 'justify-center px-4 py-3'
                } ${
                  o.disabled
                    ? 'cursor-not-allowed border-[var(--line)] text-[var(--muted)]'
                    : on
                      ? 'cursor-pointer border-[var(--ink)] bg-[var(--action)] text-[var(--action-ink)]'
                      : 'cursor-pointer border-[var(--line-strong)] hover:border-[var(--ink)]'
                }`}
              >
                <input type="radio" name={name} className="sr-only" checked={on} disabled={o.disabled} onChange={() => setPicked(o.id)} />
                {o.content}
                {o.note ? <span className="text-small">{o.note}</span> : null}
              </label>
            );
          })}
        </div>
        )}
      </fieldset>
      <button type="submit" className="btn btn--primary" disabled={choice === null}>
        {submitLabel}
      </button>
    </form>
  );
}

/**
 * A reveal that opens in steps. The host decides the step (it is in the game's public view, so
 * every screen turns the page together); this draws the current one and where we are.
 */
export function RevealSequence({ step, total, children }: { step: number; total: number; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <div key={step} className="animate-enter" aria-live="polite">
        {children}
      </div>
      {total > 1 ? (
        <div className="flex gap-1.5" role="img" aria-label={`Açılış ${Math.min(step + 1, total)}/${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-[var(--action)]' : 'bg-[var(--line)]'}`} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** "Yours is in": the line that replaces a form once it is sent. */
export function Locked({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 font-medium" role="status">
      <IconCheck className="mt-1 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** Who has finished the current phase: pills on a seat, larger chips on the TV. */
export function DoneList({ players, done, label, size = 'seat' }: { players: readonly PlayerInfo[]; done: readonly PlayerId[]; label: string; size?: 'seat' | 'stage' }) {
  const stage = size === 'stage';
  return (
    <ul className={`flex flex-wrap ${stage ? 'gap-3' : 'gap-2'}`} aria-label={label}>
      {players.map((p) => {
        const ok = done.includes(p.id);
        return (
          <li key={p.id} className={stage ? 'flex items-center gap-3 rounded-full border border-line py-2 pl-2 pr-5 text-lead' : 'pill'}>
            <Avatar name={p.name} color={p.color} size={stage ? 36 : 18} dim={!ok} />
            <span className={ok ? '' : 'text-muted'}>{p.name}</span>
            {ok ? <IconCheck className="text-accent" aria-label="tamam" /> : null}
          </li>
        );
      })}
    </ul>
  );
}

/** The people who picked something: small avatars, with the names spelled out where there is room (`names`). */
export function Faces({ ids, players, size = 24, names = false }: { ids: readonly PlayerId[]; players: readonly PlayerInfo[]; size?: number; names?: boolean }) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const known = ids.flatMap((id) => {
    const p = byId.get(id);
    return p ? [p] : [];
  });
  if (known.length === 0) return null;
  const list = known.map((p) => p.name).join(', ');
  return (
    <span className="inline-flex flex-wrap items-center gap-1" title={names ? undefined : list}>
      {known.map((p) => (
        <Avatar key={p.id} name={p.name} color={p.color} size={size} />
      ))}
      <span className={names ? 'ml-1' : 'sr-only'}>{list}</span>
    </span>
  );
}
