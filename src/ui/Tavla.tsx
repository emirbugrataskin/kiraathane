/** A die showing six, drawn with the tavla board's red pips. */
function Six({ end }: { end: string }) {
  return (
    <svg className="zar" width="64" height="64" viewBox="0 0 92 92" aria-hidden="true" focusable="false" style={{ ['--end' as string]: end }}>
      <rect x="3" y="3" width="86" height="86" rx="16" fill="#fff" stroke="var(--color-edge)" strokeWidth="5" />
      <g fill="var(--okey-red)">
        <circle cx="28" cy="24" r="8" />
        <circle cx="28" cy="46" r="8" />
        <circle cx="28" cy="68" r="8" />
        <circle cx="64" cy="24" r="8" />
        <circle cx="64" cy="46" r="8" />
        <circle cx="64" cy="68" r="8" />
      </g>
    </svg>
  );
}

/** A one and a two: the worst throw, for the wrong answer. */
function Low({ n, end }: { n: 1 | 2; end: string }) {
  return (
    <svg className="zar" width="64" height="64" viewBox="0 0 92 92" aria-hidden="true" focusable="false" style={{ ['--end' as string]: end }}>
      <rect x="3" y="3" width="86" height="86" rx="16" fill="#fff" stroke="var(--color-edge)" strokeWidth="5" />
      {n === 1 ? <circle cx="46" cy="46" r="9" fill="var(--color-edge)" /> : (
        <g fill="var(--color-edge)">
          <circle cx="28" cy="28" r="8" />
          <circle cx="64" cy="64" r="8" />
        </g>
      )}
    </svg>
  );
}

/**
 * The tavla moment after a question: two dice roll onto the card and a stamp slams down.
 * "Düşeş!" (double six) when the player got it, "Mars oldun!" when they did not. Decoration
 * only: the result is also written out in the card's text, so it is hidden from screen readers.
 */
export function TavlaMoment({ win }: { win: boolean }) {
  return (
    <div className="pointer-events-none flex items-center gap-3" aria-hidden="true">
      {win ? <Six end="8deg" /> : <Low n={1} end="-6deg" />}
      {win ? <Six end="-11deg" /> : <Low n={2} end="10deg" />}
      <span className={`tavla-stamp ${win ? '' : 'tavla-stamp--mars'}`}>{win ? 'DÜŞEŞ!' : 'MARS OLDUN!'}</span>
    </div>
  );
}
