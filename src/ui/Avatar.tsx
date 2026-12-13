import { upperTr } from '../lib/text';

/** A player's mark: their colour and first letter. Dark ink on the colour, for contrast. */
export function Avatar({ name, color, size = 32, dim = false }: { name: string; color: string; size?: number; dim?: boolean }) {
  const letter = upperTr([...name.trim()][0] ?? '?');
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-display text-accent-ink"
      style={{
        width: size,
        height: size,
        background: color,
        fontSize: Math.round(size * 0.46),
        opacity: dim ? 0.4 : 1,
        lineHeight: 1,
      }}
    >
      {letter}
    </span>
  );
}
