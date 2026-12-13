import { Avatar } from '../../ui/Avatar';
import { TimeBar } from '../../ui/Countdown';
import { IconCheck } from '../../ui/icons';
import type { PlayerScreenProps, StageScreenProps } from '../types';
import type { PingAction, PingPrivate, PingPublic, PingSettings } from './logic';

export function PingPlayerScreen({ pub, priv, me, players, dispatch, clock }: PlayerScreenProps<PingAction, PingPublic, PingPrivate>) {
  const pressed = pub.pressed.includes(me);
  return (
    <div className="flex flex-col gap-6">
      <div className="ground-inverse card flex flex-col gap-6">
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="text-h3">
            Tur {pub.round}/{pub.rounds}: süre dolmadan bas
          </h1>
          {priv ? (
            <p className="text-small text-[var(--muted)]">
              Gizli sayın <span className="num text-[var(--ink)]">{priv.lucky}</span>
            </p>
          ) : null}
        </div>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        <button type="button" className="btn btn--primary" disabled={pressed || priv === null} onClick={() => dispatch({ type: 'ping' })} autoFocus>
          {pressed ? 'Bastın, diğerleri bekleniyor' : 'Ping gönder'}
        </button>
      </div>
      <ul className="flex flex-wrap gap-2" aria-label="Kimler bastı">
        {players.map((p) => (
          <li key={p.id} className="pill">
            <Avatar name={p.name} color={p.color} size={18} />
            {p.name}
            {pub.pressed.includes(p.id) ? <IconCheck className="text-accent" /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PingStageScreen({ pub, players, clock }: StageScreenProps<PingPublic>) {
  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-8">
      <h1>
        Tur {pub.round}/{pub.rounds}
      </h1>
      <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
      <ul className="flex flex-wrap gap-3">
        {players.map((p) => {
          const done = pub.pressed.includes(p.id);
          return (
            <li key={p.id} className="flex items-center gap-3 rounded-full border border-line py-2 pl-2 pr-5 text-lead">
              <Avatar name={p.name} color={p.color} size={36} dim={!done} />
              <span className={done ? '' : 'text-muted'}>{p.name}</span>
              {done ? <IconCheck className="text-accent" /> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PingSettingsForm({ value, onChange }: { value: PingSettings; onChange(v: PingSettings): void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="field">
        <label htmlFor="ping-rounds">Tur sayısı</label>
        <input
          id="ping-rounds"
          className="input num"
          type="number"
          min={1}
          max={10}
          value={value.rounds}
          onChange={(e) => onChange({ ...value, rounds: Number(e.target.value) })}
        />
      </div>
      <div className="field">
        <label htmlFor="ping-seconds">Tur süresi (saniye)</label>
        <input
          id="ping-seconds"
          className="input num"
          type="number"
          min={2}
          max={30}
          value={value.secondsPerRound}
          onChange={(e) => onChange({ ...value, secondsPerRound: Number(e.target.value) })}
        />
      </div>
    </div>
  );
}
