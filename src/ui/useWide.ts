import { useSyncExternalStore } from 'react';

const wide = '(min-width: 640px)';
/** Whether a board may lie flat; below this it is drawn for a phone held upright. */
export function useWide(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(wide);
      query.addEventListener('change', changed);
      return () => query.removeEventListener('change', changed);
    },
    () => window.matchMedia(wide).matches,
    () => true,
  );
}
