import { Link } from 'react-router';
import { findGame } from '../../games/registry';
import { hasFreeSeat } from '../../room/masa';
import type { Listing } from '../../salon/listing';
import { DrinkCup } from '../../ui/cups';
import { IconEye, IconPlus } from '../../ui/icons';
import { Seat } from './Seat';
import { tablePath } from './links';

function names(table: Listing): string {
  const all = table.seats.filter((s) => s !== null).map((s) => s.name);
  if (table.acik === undefined || all.length < 3) return all.join(' ile ');
  return `${all.slice(0, 2).join(', ')} ve ${all.length - 2} kişi`;
}

const isFree = hasFreeSeat;

function title(table: Listing): string {
  const game = findGame(table.gameId)?.title ?? 'Oyun';
  return table.score.some((s) => s > 0) ? `${game} ${table.score.join('–')}` : game;
}

function details(table: Listing): string {
  return [table.acik === undefined ? null : `${table.seats.length} kişi`, table.info, table.stake ? 'çayına' : null, table.watchers > 0 ? `${table.watchers} kişi izliyor` : null].filter(Boolean).join(' · ');
}

function Join({ table }: { table: Listing }) {
  const free = isFree(table);
  return (
    <Link
      to={tablePath(table, !free)}
      className={free ? 'btn btn--primary masa-btn' : 'btn masa-btn masa-btn--quiet'}
      aria-label={free ? `${names(table) || 'Boş'} masasına otur` : `${names(table)} masasını izle`}
    >
      {free ? null : <IconEye />}
      {free ? 'Otur' : 'İzle'}
    </Link>
  );
}

/** A table seen from above: chairs on both sides, cups and the board on a gingham cloth. */
export function SalonTable({ table, i }: { table: Listing; i: number }) {
  const Mini = findGame(table.gameId)?.masa?.Mini;
  // Of an open table only the first few are drawn, and one chair for whoever comes next.
  const seats = table.acik === undefined ? table.seats : [...table.seats.slice(0, 4), null].slice(0, 4);
  const half = Math.ceil(seats.length / 2);
  const side = (from: number, to: number) => (
    <div className="salon-masa__yan">
      {seats.slice(from, to).map((s, k) => (
        <Seat key={k} person={s} />
      ))}
    </div>
  );
  return (
    <li className="salon-masa" style={{ '--i': i } as React.CSSProperties}>
      <div className="salon-masa__ust">
        {side(0, half)}
        <div className="ortu salon-masa__ortu">
          <span className="salon-masa__bardak">{table.seats[0] ? <DrinkCup drink={table.seats[0].drink} /> : null}</span>
          <span className="salon-masa__tahta">{Mini ? <Mini board={table.board || undefined} /> : null}</span>
          <span className="salon-masa__bardak">{seats[half] ? <DrinkCup drink={seats[half].drink} /> : null}</span>
        </div>
        {side(half, seats.length)}
      </div>
      <div className="flex items-center justify-between gap-3 px-2">
        <div className="min-w-0">
          <h3 className="text-lead">{title(table)}</h3>
          <p className="text-small text-muted">{details(table)}</p>
        </div>
        <Join table={table} />
      </div>
    </li>
  );
}

/** An empty table waiting for somebody to set it up. */
export function EmptyTable({ i }: { i: number }) {
  return (
    <li className="salon-masa" style={{ '--i': i } as React.CSSProperties}>
      <div className="salon-masa__ust">
        <div className="salon-masa__yan">
          <Seat person={null} />
        </div>
        <Link to="/salon/kur" className="salon-masa__bos" aria-label="Boş masaya otur ve oyun kur">
          <IconPlus width={44} height={44} />
        </Link>
        <div className="salon-masa__yan">
          <Seat person={null} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 px-2">
        <div>
          <h3 className="text-lead">Boş masa</h3>
          <p className="text-small text-muted">Oyunu sen seç, rakibin gelsin</p>
        </div>
        <Link to="/salon/kur" className="btn masa-btn masa-btn--quiet">
          Masa kur
        </Link>
      </div>
    </li>
  );
}

/** One line per table: the strip on the home page. */
export function SalonRow({ table, i }: { table: Listing; i: number }) {
  const Mini = findGame(table.gameId)?.masa?.Mini;
  const free = isFree(table);
  return (
    <li className="salon-satir" style={{ '--i': i } as React.CSSProperties}>
      <span className="w-[68px] shrink-0">{Mini ? <Mini board={table.board || undefined} /> : null}</span>
      <div className="min-w-0 flex-1">
        <h3 className="text-lead">{title(table)}</h3>
        <p className="truncate text-small text-muted">{table.acik !== undefined ? `${names(table)} masada` : free ? `${names(table)} rakip bekliyor` : `${names(table)} oynuyor`}</p>
      </div>
      <Join table={table} />
    </li>
  );
}
