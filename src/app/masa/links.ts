import type { Listing } from '../../salon/listing';

/** The address of a table picked in the Salon; `watch` comes to look, not to take the free chair. */
export function tablePath(table: Pick<Listing, 'code' | 'hint'>, watch = false): string {
  return `/m/${table.code}?k=${table.hint}${watch ? '&izle=1' : ''}`;
}

/** Did this tab open the table only to watch? */
export function cameToWatch(hash: string): boolean {
  return new URLSearchParams(hash.split('?')[1] ?? '').get('izle') === '1';
}
