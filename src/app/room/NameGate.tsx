import { useState, type FormEvent } from 'react';
import { cleanName } from '../../room/identity';
import { MAX_NAME_LENGTH } from '../../room/types';
import { usePrefs } from '../prefs';
import { DrinkChoice } from '../../ui/DrinkPicker';

/** Asked once when someone opens a table link without having a name yet. */
export function NameGate({ code, onName }: { code: string; onName(name: string): Promise<void> }) {
  const [name, setName] = useState('');
  const [error, setError] = useState(false);
  const [drink, setDrink] = useState(() => usePrefs.getState().drink);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = cleanName(name);
    if (cleaned === '') {
      setError(true);
      return;
    }
    usePrefs.getState().setDrink(drink);
    void onName(cleaned);
  };

  return (
    <div className="seat flex min-h-[60vh] flex-col justify-center gap-8">
      <h1 className="text-h2">
        <span className="num">{code}</span> masasına oturuyorsun
      </h1>
      <form className="card flex flex-col gap-6" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="gate-name">Adın</label>
          <input
            id="gate-name"
            className="input"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            autoFocus
            aria-invalid={error}
            aria-describedby={error ? 'gate-name-error' : undefined}
            onChange={(e) => {
              setName(e.target.value);
              setError(false);
            }}
          />
          {error ? (
            <p id="gate-name-error" className="field__error">
              Adını yaz: masadakiler seni bu adla görecek.
            </p>
          ) : null}
        </div>
        <fieldset className="flex flex-col gap-3">
          <legend className="label mb-1">
            Ne içiyorsun? <span className="font-normal text-muted">Maskotun ve taşların buna göre gelir; sonra üstteki maskota dokunup değiştirebilirsin.</span>
          </legend>
          <DrinkChoice name="gate-drink" value={drink} onChange={(d) => setDrink(d)} />
        </fieldset>
        <button type="submit" className="btn btn--primary">
          Masaya otur
        </button>
      </form>
    </div>
  );
}
