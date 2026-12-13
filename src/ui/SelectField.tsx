import { useId } from 'react';

export interface SelectOption<T extends string | number> {
  value: T;
  label: string;
}

/** A labelled choice among a few fixed options: what game settings are made of. */
export function SelectField<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange(value: T): void;
}) {
  const id = useId();
  // A stored value that is not one of the presets (e.g. from an older version) still shows.
  const all = options.some((o) => o.value === value) ? options : [...options, { value, label: String(value) }];
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className="input"
        value={String(value)}
        onChange={(e) => {
          const picked = all.find((o) => String(o.value) === e.target.value);
          if (picked) onChange(picked.value);
        }}
      >
        {all.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
