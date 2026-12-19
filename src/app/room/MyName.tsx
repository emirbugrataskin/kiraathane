import { useState, type FormEvent } from 'react';
import type { PlayerId } from '../../games/types';
import { cleanName, renameIdentity } from '../../room/identity';
import { MAX_NAME_LENGTH, type PublicPlayer, type RoomApi } from '../../room/types';
import { Avatar } from '../../ui/Avatar';
import { IconCheck, IconPencil, IconX } from '../../ui/icons';

/**
 * "Masada adın: Ali  ✎": change your name without leaving the table. The new name is kept in this
 * browser (so the next table uses it too) and goes to the host with the seat's key as proof.
 */
export function MyName({ players, me, api }: { players: PublicPlayer[]; me: PlayerId; api: RoomApi }) {
  const seat = players.find((p) => p.id === me);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState(false);
  if (!seat) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = cleanName(draft ?? '');
    if (cleaned === '') {
      setError(true);
      return;
    }
    setDraft(null);
    if (cleaned === seat.name) return;
    void renameIdentity(cleaned).catch(() => undefined);
    api.rename(cleaned);
  };

  if (draft === null) {
    return (
      <div className="my-name">
        <Avatar name={seat.name} color={seat.color} size={32} />
        <p className="min-w-0 flex-1 truncate">
          <span className="text-small text-muted">Masada adın </span>
          <b key={seat.name} className="my-name__value font-display text-lead">
            {seat.name}
          </b>
        </p>
        <button type="button" className="btn btn--secondary btn--sm shrink-0" onClick={() => setDraft(seat.name)}>
          <IconPencil />
          Değiştir
        </button>
      </div>
    );
  }

  return (
    <form className="my-name" onSubmit={submit} noValidate>
      <label htmlFor="my-name-input" className="sr-only">
        Yeni adın
      </label>
      <input
        id="my-name-input"
        className="input min-w-0 flex-1"
        value={draft}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="nickname"
        autoFocus
        aria-invalid={error}
        aria-describedby={error ? 'my-name-error' : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          setError(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setDraft(null);
        }}
      />
      <button type="submit" className="btn btn--primary btn--sm shrink-0" aria-label="Adı kaydet">
        <IconCheck />
      </button>
      <button type="button" className="btn btn--secondary btn--sm shrink-0" aria-label="Vazgeç" onClick={() => setDraft(null)}>
        <IconX />
      </button>
      {error ? (
        <p id="my-name-error" className="field__error w-full">
          Boş olmaz: masadakiler seni bu adla görecek.
        </p>
      ) : null}
    </form>
  );
}
