import { useEffect } from 'react';
import { playWrong } from '../../app/sound';
import { Mascot } from '../../ui/Mascot';
import { DRINKS, useDrink } from '../../ui/drinkCore';

/** Next to a name: this player left the game while the question was open. */
export function LeftBadge({ large = false }: { large?: boolean }) {
  return (
    <span className={`left-badge ${large ? 'left-badge--large' : ''}`} title="Soru açıkken oyundan çıktı">
      <span aria-hidden="true">🚩</span> kaçtı
    </span>
  );
}

/** Under the answer box: the rule, said before anyone tries it. */
export function AwayHint() {
  return <p className="text-small text-muted">Soru açıkken sekmeden ya da uygulamadan çıkarsan bu soru yanar ve masada 🚩 görünür.</p>;
}

/** Your own question burned: the mascot saw you go. */
export function LeftNotice() {
  const mascot = DRINKS[useDrink()].mascot;
  useEffect(() => {
    playWrong();
  }, []);
  return (
    <div className="left-notice" role="status">
      <Mascot size={56} className="shrink-0" />
      <div className="min-w-0">
        <p className="font-display text-lead leading-tight">{mascot} gördü: sekmeden çıktın!</p>
        <p className="text-small text-muted">Bu soru yandı, cevap veremezsin. Masada adının yanında 🚩 var.</p>
      </div>
    </div>
  );
}

/** Under a reveal: who left the game on this question. Nothing when nobody did. */
export function LeftList({ ids, names, large = false }: { ids: readonly string[]; names: ReadonlyMap<string, string>; large?: boolean }) {
  if (ids.length === 0) return null;
  return (
    <p className={`flex flex-wrap items-center gap-2 ${large ? 'text-lead' : 'text-small'}`}>
      <LeftBadge large={large} />
      <span>Bu soruda sekmeden kaçan: {ids.map((id) => names.get(id) ?? '?').join(', ')}</span>
    </p>
  );
}
