import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** How long a piece takes from one square of its path to the next. */
export const STEP_MS = 230;

/** On an 8×8 board, slides the piece that just moved from square to square; it stands still under reduced motion. */
export function Slider({ path, flip, children }: { path: number[]; flip: boolean; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const end = path[path.length - 1] ?? 0;
    const sign = flip ? -1 : 1;
    const frames = path.map((sq) => ({
      transform: `translate(${((sq & 7) - (end & 7)) * 100 * sign}%, ${((sq >> 3) - (end >> 3)) * 100 * sign}%)`,
      easing: 'cubic-bezier(0.3, 0, 0.2, 1)',
    }));
    const run = el.animate(frames, { duration: STEP_MS * (path.length - 1) + 40 });
    return () => run.cancel();
    // Once, when this move's piece appears (the parent gives every move a new key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span ref={ref} className="dama__kayan">
      {children}
    </span>
  );
}
