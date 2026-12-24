import { useId } from 'react';

/** A few options side by side, one of them on: lighter than a select when there are two or three. */
export function ChoiceField<T extends string | number | boolean>({
  label,
  value,
  options,
  hint,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  hint?: string;
  onChange(value: T): void;
}) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div className="choice__row">
        {options.map((o) => (
          <label key={String(o.value)} className="choice__option">
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {hint ? <p className="mt-2 text-small text-muted">{hint}</p> : null}
    </fieldset>
  );
}
