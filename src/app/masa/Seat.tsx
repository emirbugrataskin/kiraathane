import { Avatar } from '../../ui/Avatar';

/** A chair with its sitter's name, or a dashed one that is free. */
export function Seat({ person }: { person: { name: string; color: string } | null }) {
  return (
    <span className="koltuk">
      {person ? (
        <span className="koltuk__yuz">
          <Avatar name={person.name} color={person.color} size={46} />
        </span>
      ) : (
        <span className="koltuk__bos" aria-hidden="true">
          +
        </span>
      )}
      <span className={`koltuk__ad ${person ? '' : 'text-muted'}`}>{person?.name ?? 'Boş'}</span>
    </span>
  );
}
