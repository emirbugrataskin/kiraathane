import type { Drink } from '../app/prefs';

/** A tea glass on its saucer, drawn to fill its box (the box is sized in container units). */
function Glass() {
  return (
    <svg viewBox="0 0 32 40" fill="none" aria-hidden="true" focusable="false" className="block h-auto w-full">
      <ellipse cx="16" cy="36.600" rx="14" ry="3.400" fill="var(--color-saucer)" stroke="var(--color-edge)" strokeWidth="1.400" />
      <ellipse cx="16" cy="36.600" rx="10.500" ry="2.400" stroke="var(--color-saucer-red)" strokeWidth="1.600" strokeDasharray="2.400 1.200" />
      <path
        d="M10.200 17.500h11.600c-.500 2.300-2 3.700-2 6.300 0 3.400 3 4.800 3 8.700a2 2 0 0 1-2 2h-9.600a2 2 0 0 1-2-2c0-3.900 3-5.300 3-8.700 0-2.600-1.500-4-2-6.300z"
        fill="var(--color-tea)"
      />
      <path
        d="M9 13h14c0 5-3 6.500-3 10.800 0 3.700 3.200 5 3.200 9a2.700 2.700 0 0 1-2.700 2.700h-9A2.700 2.700 0 0 1 8.800 32.800c0-4 3.200-5.300 3.200-9C12 19.500 9 18 9 13z"
        stroke="var(--color-edge)"
        strokeWidth="1.600"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A Türk kahvesi fincan on its saucer, seen a little from above, with foam on top. */
function Fincan() {
  return (
    <svg viewBox="0 0 32 40" fill="none" aria-hidden="true" focusable="false" className="block h-auto w-full">
      <ellipse cx="16" cy="35" rx="14.5" ry="3.6" fill="#fff" stroke="var(--color-edge)" strokeWidth="1.400" />
      <ellipse cx="16" cy="35" rx="10" ry="2.200" stroke="#2fb5a8" strokeWidth="1.400" />
      <path d="M24.500 24q5 0 4.400 3.400t-5 2.600" stroke="var(--color-edge)" strokeWidth="1.600" fill="none" />
      <path d="M6.500 20h19l-2.200 11.500a2 2 0 0 1-2 1.600h-10.600a2 2 0 0 1-2-1.600z" fill="#fff" stroke="var(--color-edge)" strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M7.400 25h17.200" stroke="#2fb5a8" strokeWidth="1.600" />
      <ellipse cx="16" cy="20" rx="9.500" ry="2.400" fill="#c8995f" stroke="var(--color-edge)" strokeWidth="1.400" />
    </svg>
  );
}

/** A filtre kahve in a karton bardak: kraft sleeve, white lid. */
function Karton() {
  return (
    <svg viewBox="0 0 32 40" fill="none" aria-hidden="true" focusable="false" className="block h-auto w-full">
      <path d="M8.500 12h15l-2 25h-11z" fill="#fff" stroke="var(--color-edge)" strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M9.600 22h12.800l-.800 9h-11.200z" fill="#d6b58a" stroke="var(--color-edge)" strokeWidth="1.400" strokeLinejoin="round" />
      <path d="M6.500 12.500q9.500-4 19 0v-3q-9.500-4-19 0z" fill="#fbf6ee" stroke="var(--color-edge)" strokeWidth="1.400" strokeLinejoin="round" />
      <rect x="13" y="4.500" width="6" height="2.800" rx="1" fill="#fbf6ee" stroke="var(--color-edge)" strokeWidth="1.200" />
    </svg>
  );
}

/** The cup of each drink, drawn to fill its box: tea glass, Türk kahvesi fincanı, karton bardak. */
export function DrinkCup({ drink }: { drink: Drink }) {
  return drink === 'kahve' ? <Fincan /> : drink === 'filtre' ? <Karton /> : <Glass />;
}

