import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { COMING_MASA_GAMES, MASA_GAMES } from '../../games/registry';
import { transportKind } from '../../net';
import { AppHeader, SoundToggle } from '../../ui/AppHeader';
import { IconPlus } from '../../ui/icons';
import { Mascot } from '../../ui/Mascot';
import { tablePath } from '../masa/links';
import { EmptyTable, SalonTable } from '../masa/SalonTables';
import { useSalon } from '../useSalon';

/** #/salon: every open sit-down table, live. Take a free chair, watch, or set up your own. */
export function SalonPage() {
  const { tables, ready } = useSalon();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<string | null>(null);
  const shown = filter === null ? tables : tables.filter((t) => t.gameId === filter);
  const free = tables.filter((t) => t.seats.includes(null));
  const first = free[0];
  const line = !ready
    ? 'Dur, masalara bir bakayım…'
    : free.length > 0
      ? `${free.length === 1 ? 'Bir masada' : `${free.length} masada`} boş sandalye var. Çayını al, otur.`
      : tables.length > 0
        ? 'Masalar dolu. Yan masadan izle ya da kendi masanı kur.'
        : 'Salon sakin. İlk masayı sen kur, rakibin gelir.';

  return (
    <>
      <AppHeader
        actions={
          <>
            <Link to="/oyunlar" className="btn btn--secondary btn--sm max-sm:hidden">
              Oyunlar
            </Link>
            <SoundToggle />
          </>
        }
      />
      <main id="top" className="salon-zemin min-h-screen pt-[calc(var(--nav)+12px)]">
        <div className="wrap flex flex-col gap-8 pb-28 pt-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="flex items-end gap-4">
              <Mascot size={104} />
              <div className="mb-2 flex flex-col gap-3">
                <h1 className="text-h2">Salon</h1>
                <p className="bubble" role="status">
                  {line}
                </p>
              </div>
            </div>
            <div className="btn-row">
              {first ? (
                <button type="button" className="btn masa-btn masa-btn--quiet" onClick={() => void navigate(tablePath(first))}>
                  İlk boş sandalyeye otur
                </button>
              ) : null}
              <Link to="/salon/kur" className="btn btn--primary">
                <IconPlus />
                Masa kur
              </Link>
            </div>
          </div>

          {MASA_GAMES.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Oyuna göre süz">
              <Chip on={filter === null} onClick={() => setFilter(null)}>
                Hepsi {tables.length}
              </Chip>
              {MASA_GAMES.map((g) => (
                <Chip key={g.id} on={filter === g.id} onClick={() => setFilter(g.id)}>
                  {g.title} {tables.filter((t) => t.gameId === g.id).length}
                </Chip>
              ))}
            </div>
          ) : null}

          <ul className="salon-liste kd-stagger">
            {shown.map((t, i) => (
              <SalonTable key={t.code} table={t} i={i} />
            ))}
            <EmptyTable i={shown.length} />
          </ul>

          <p className="text-muted">
            Şimdilik {MASA_GAMES.map((g) => g.title.toLocaleLowerCase('tr')).join(', ')} oynanıyor. Yolda: {COMING_MASA_GAMES.join(', ')}.
            {transportKind === 'local' ? ' Yerel moddasın: yalnızca bu tarayıcının sekmelerindeki masalar görünür.' : ''}
          </p>
        </div>
      </main>
    </>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick(): void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} className={`cip ${on ? 'cip--on' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}
