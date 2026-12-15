import { useId } from 'react';
import { IconMinus, IconPlus } from '../../ui/icons';

/** A labelled whole number with − and + buttons; the figure pops each time it changes. */
export function Stepper({ label, value, min, max, unit, onChange }: { label: string; value: number; min: number; max: number; unit: string; onChange(v: number): void }) {
  const id = useId();
  return (
    <div className="field">
      <span id={id} className="field__label">
        {label}
      </span>
      <div className="flex items-center gap-4" role="group" aria-labelledby={id}>
        <button type="button" className="btn btn--secondary btn--sm" aria-label="Azalt" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
          <IconMinus />
        </button>
        <output className="stat min-w-[2.5ch] text-center" aria-live="polite">
          <span key={value} className="kd-bump">
            {value}
          </span>
        </output>
        <button type="button" className="btn btn--secondary btn--sm" aria-label="Artır" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
          <IconPlus />
        </button>
        <span className="text-muted">{unit}</span>
      </div>
    </div>
  );
}

/** One choice among a few, drawn as a row of pills. */
export function Chips<T extends string | number>({
  label,
  name,
  value,
  options,
  onChange,
}: {
  label: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string; hint?: string }[];
  onChange(v: T): void;
}) {
  const id = useId();
  const hint = options.find((o) => o.value === value)?.hint;
  return (
    <div className="field">
      <span id={id} className="field__label">
        {label}
      </span>
      <div className="kd-chips" role="radiogroup" aria-labelledby={id}>
        {options.map((o) => (
          <label key={String(o.value)} className="kd-chip">
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {hint ? (
        <p key={String(value)} className="animate-enter text-small text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
