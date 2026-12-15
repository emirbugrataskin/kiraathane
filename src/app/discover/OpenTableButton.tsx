import { useState } from 'react';
import { useNavigate } from 'react-router';
import { cleanName } from '../../room/identity';
import { MAX_NAME_LENGTH } from '../../room/types';
import { createTable } from '../openTable';
import { usePlayerIdentity } from '../useIdentity';

/**
 * "Bu oyunla masa aç": opens a table with this game (and these settings) already picked.
 * Asks for a name first if this browser has never had one.
 */
export function OpenTableButton({ gameId, settings, primary = true, label = 'Bu oyunla masa aç' }: { gameId: string; settings?: unknown; primary?: boolean; label?: string }) {
  const navigate = useNavigate();
  const { identity, rename } = usePlayerIdentity();
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState(false);

  const open = async () => {
    if (!identity) return;
    let hostName = identity.name;
    if (hostName === '') {
      const cleaned = cleanName(name);
      if (!asking || cleaned === '') {
        setAsking(true);
        setError(asking);
        return;
      }
      await rename(cleaned);
      hostName = cleaned;
    }
    void navigate(`/m/${createTable(identity, hostName, gameId, settings)}`);
  };

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void open();
      }}
      noValidate
    >
      {asking ? (
        <div className="field animate-enter">
          <label htmlFor={`name-${gameId}`}>Adın</label>
          <input
            id={`name-${gameId}`}
            className="input"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            autoFocus
            aria-invalid={error}
            onChange={(e) => {
              setName(e.target.value);
              setError(false);
            }}
          />
          {error ? <p className="field__error">Adını yaz: masadakiler seni bu adla görecek.</p> : null}
        </div>
      ) : null}
      <button type="submit" className={`btn ${primary ? 'btn--primary' : 'btn--secondary'}`} disabled={!identity}>
        {label}
      </button>
    </form>
  );
}
