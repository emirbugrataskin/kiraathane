import { Link } from 'react-router';
import { COMING_MASA_GAMES, MASA_GAMES } from '../../games/registry';
import { IconArrow, IconPlus } from '../../ui/icons';
import { useSalon } from '../useSalon';
import { SalonRow } from './SalonTables';

/** "Salonda şu an" on the home page: a few open tables to sit down at, and the way into the Salon. */
export function SalonStrip() {
  const { tables } = useSalon();
  const Mini = MASA_GAMES[0]?.masa?.Mini;
  return (
    <section className="wrap pb-24" aria-labelledby="home-salon">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 id="home-salon">Salonda şu an</h2>
          <p className="mt-2 text-muted">Karşılıklı oyunlar: sandalyeye otur, sohbet et, çayına oyna.</p>
        </div>
        <Link to="/salon" className="btn btn--secondary">
          {tables.length > 3 ? `Bütün masalar (${tables.length})` : 'Salona gir'}
          <IconArrow />
        </Link>
      </div>
      <ul className="salon-serit mt-8">
        {tables.slice(0, 3).map((t, i) => (
          <SalonRow key={t.code} table={t} i={i} />
        ))}
        {tables.length < 3 ? (
          <li className="salon-satir salon-satir--bos" style={{ '--i': tables.length } as React.CSSProperties}>
            <span className="w-[68px] shrink-0 opacity-60 max-sm:hidden">{Mini ? <Mini /> : null}</span>
            <div className="min-w-0 flex-1">
              <h3 className="text-lead">{tables.length === 0 ? 'Masalar boş' : 'Bir masa daha'}</h3>
              <p className="text-small text-muted">{tables.length === 0 ? `İlk masayı sen kur. Yolda: ${COMING_MASA_GAMES.slice(0, 2).join(', ')}…` : 'Oyunu seç, rakibin gelsin'}</p>
            </div>
            <Link to="/salon/kur" className="btn masa-btn masa-btn--quiet">
              <IconPlus />
              Masa kur
            </Link>
          </li>
        ) : null}
      </ul>
    </section>
  );
}
