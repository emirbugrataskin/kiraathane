import type { Side } from './logic';

/** Outlines on a 44-unit square, one for each piece. */
const SHAPES: Record<string, string> = {
  p: 'M22 9a6 6 0 0 0-3.800 10.600c-3 1.700-4.700 4.600-4.700 7.900h17c0-3.300-1.700-6.200-4.700-7.900A6 6 0 0 0 22 9zM11 31h22v5H11z',
  r: 'M11 8h5.500v4H20V8h4v4h3.500V8H33v9l-3 2.500V28H14v-8.500L11 17zM10 31h24v5H10z',
  b: 'M22 5.500a2.800 2.800 0 0 0-1.700 5C15.500 13.500 13 17.500 13 21.500c0 2.700 1.200 5 3 6.500h12c1.800-1.500 3-3.800 3-6.500 0-4-2.500-8-7.300-11a2.800 2.800 0 0 0-1.700-5zM10 31h24v5H10z',
  n: 'M20 7l-1.500 4C12.500 13 9.500 18 8.500 23.500l4 3 4.500-3.500 4-.5c-1 2.500-5 3.500-5.500 8h17C34 20 31 11 23.500 10zM11 32.500h24v4H11z',
  q: 'M8 11.500l5 7.500 2.500-10 5 9L22 7l1.500 11 5-9 2.500 10 5-7.500-3.500 16.500h-21zM10 31h24v5H10z',
  k: 'M20 4h4v3.500h3.500v3.800H24v3c8-3 12 1.500 11 6.700-.6 3.200-3 5-4.500 7h-17c-1.500-2-3.900-3.800-4.500-7-1-5.200 3-9.700 11-6.700v-3h-3.500V7.500H20zM11 31h22v5H11z',
};

/** White: ivory. Black: strong tea with a light band. */
export function SatrancTasG({ piece }: { piece: string }) {
  const kind = piece.toLowerCase();
  const side: Side = piece < 'a' ? 'w' : 'b';
  return (
    <g className={`satranc-tas satranc-tas--${side}`}>
      <path d={SHAPES[kind]} />
      {side === 'b' && kind !== 'p' ? <path className="satranc-tas__bant" d="M14 33.500h16" /> : null}
    </g>
  );
}

export function SatrancTasi({ piece, fallen = false }: { piece: string; fallen?: boolean }) {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false" className={`dama-tas ${fallen ? 'satranc-devrik' : ''}`}>
      <SatrancTasG piece={piece} />
    </svg>
  );
}
