import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { COMING_MASA_GAMES, MASA_GAMES } from '../../games/registry';
import { findIkram } from '../../rewards/catalog';
import { usePara } from '../../rewards/para';
import { cleanName } from '../../room/identity';
import { MAX_NAME_LENGTH } from '../../room/types';
import { AppHeader, SoundToggle } from '../../ui/AppHeader';
import { ChoiceField } from '../../ui/ChoiceField';
import { Waiting } from '../../ui/Waiting';
import { Rules } from '../masa/Rules';
import { createMasa } from '../openTable';
import { usePlayerIdentity } from '../useIdentity';

/** #/salon/kur: pick the game, its clock, the stake and who may see the table, then sit and wait. */
export function SetupPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { identity, error, rename } = usePlayerIdentity();
  const para = usePara();
  const [gameId, setGameId] = useState(() => MASA_GAMES.find((g) => g.id === params.get('oyun'))?.id ?? MASA_GAMES[0]?.id ?? '');
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [stake, setStake] = useState(false);
  const [listed, setListed] = useState(true);
  const [draft, setDraft] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const game = MASA_GAMES.find((g) => g.id === gameId);
  const Form = game?.SettingsForm;
  const name = draft ?? identity?.name ?? '';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!identity || !game) return;
    const cleaned = cleanName(name);
    if (cleaned === '') {
      setMissing(true);
      document.getElementById('kur-ad')?.focus();
      return;
    }
    await rename(cleaned);
    void navigate(`/m/${createMasa(identity, cleaned, game.id, settings[game.id], { stake, listed })}`);
  };

  return (
    <>
      <AppHeader actions={<SoundToggle />} />
      <main id="top" className="wrap pb-24 pt-[calc(var(--nav)+48px)]">
        {error ? (
          <Waiting title="Masa kurulamadı">{error}</Waiting>
        ) : (
          <form className="mx-auto flex max-w-[620px] animate-enter flex-col gap-8" onSubmit={(e) => void submit(e)} noValidate>
            <div className="flex items-baseline justify-between gap-4">
              <h1 className="text-h2">Masa kur</h1>
              <Link to="/salon" className="btn btn--secondary btn--sm">
                Salona dön
              </Link>
            </div>

            <fieldset>
              <legend className="mb-3 font-bold">Oyun</legend>
              <div className="kur-oyunlar">
                {MASA_GAMES.map((g) => {
                  const Mini = g.masa?.Mini;
                  return (
                    <label key={g.id} className="kur-oyun">
                      <input type="radio" name="oyun" checked={g.id === gameId} onChange={() => setGameId(g.id)} />
                      <span className="w-[92px]">{Mini ? <Mini /> : null}</span>
                      <span className="font-display text-lead font-bold">{g.title}</span>
                    </label>
                  );
                })}
                <p className="self-center text-small text-muted">Yolda: {COMING_MASA_GAMES.join(', ')}.</p>
              </div>
            </fieldset>

            {game ? <Rules game={game} /> : null}

            {game && Form ? <Form value={game.parseSettings(settings[game.id] ?? game.defaultSettings)} onChange={(v) => setSettings({ ...settings, [game.id]: v })} /> : null}

            <ChoiceField<boolean>
              label="Nesine?"
              value={stake}
              options={[
                { value: false, label: 'Dostluğuna' },
                { value: true, label: 'Çayına' },
              ]}
              hint={stake ? `Kaybeden kazanana çay ısmarlar: ${findIkram('cay')?.price ?? 2} ${para.kisa}.` : 'Kimse kimseye borçlanmaz.'}
              onChange={setStake}
            />
            <ChoiceField<boolean>
              label="Masayı kim görsün?"
              value={listed}
              options={[
                { value: true, label: 'Salondaki herkes' },
                { value: false, label: 'Yalnızca davetliler' },
              ]}
              hint={listed ? 'Adın ve masan Salon’da görünür, isteyen gelip oturur ya da izler.' : 'Masa Salon’da görünmez, bağlantısını sen yollarsın.'}
              onChange={setListed}
            />

            <div className="field">
              <label htmlFor="kur-ad">Adın</label>
              <input
                id="kur-ad"
                className="input"
                value={name}
                maxLength={MAX_NAME_LENGTH}
                autoComplete="nickname"
                aria-invalid={missing}
                aria-describedby={missing ? 'kur-ad-hata' : undefined}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setMissing(false);
                }}
              />
              {missing ? (
                <p id="kur-ad-hata" className="field__error">
                  Adını yaz: rakibin seni bu adla görecek.
                </p>
              ) : null}
            </div>

            <button type="submit" className="btn btn--primary btn--wide" disabled={!identity}>
              Masayı kur ve bekle
            </button>
          </form>
        )}
      </main>
    </>
  );
}
