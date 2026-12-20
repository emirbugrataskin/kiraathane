import { useEffect, useRef, useState } from 'react';
import { PALETTES, usePrefs, type PaletteId, type Theme } from '../app/prefs';
import { DrinkChoice } from './DrinkPicker';
import { changeDrink } from './drinkCore';
import { IconMoon, IconSettings, IconSoundOff, IconSoundOn, IconSun, IconX } from './icons';

/** The Ayarlar button in the top bar. Opens the sheet where a player picks colours and theme. */
export function SettingsButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn--secondary btn--sm" aria-haspopup="dialog" aria-label="Ayarlar" onClick={() => setOpen(true)}>
        <IconSettings />
        <span className="hidden sm:inline">Ayarlar</span>
      </button>
      {open ? <SettingsSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** Renk paleti × açık/koyu. Choices apply at once and stay on this device. */
function SettingsSheet({ onClose }: { onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const theme = usePrefs((s) => s.theme);
  const palette = usePrefs((s) => s.palette);
  const setTheme = usePrefs((s) => s.setTheme);
  const setPalette = usePrefs((s) => s.setPalette);
  const drink = usePrefs((s) => s.drink);
  const sound = usePrefs((s) => s.sound);
  const toggleSound = usePrefs((s) => s.toggleSound);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="ayarlar-title" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="ayarlar-title" className="text-h3">
              Ayarlar
            </h2>
            <p className="text-muted">Seçimin hemen uygulanır ve bu cihazda kalır.</p>
          </div>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => ref.current?.close()} aria-label="Ayarları kapat">
            <IconX />
          </button>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="label mb-3">Ne içiyorsun?</legend>
          <DrinkChoice name="settings-drink" value={drink} onChange={(d, el) => changeDrink(d, el)} />
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="label mb-3">Renk paleti</legend>
          <div className="grid grid-cols-2 gap-3">
            {PALETTES.map((p) => (
              <label key={p.id} className={`palette-pick ${palette === p.id ? 'palette-pick--on' : ''}`}>
                <input type="radio" name="palette" className="sr-only" checked={palette === p.id} onChange={() => setPalette(p.id as PaletteId)} />
                <span className="palette-pick__swatch" aria-hidden="true">
                  <span style={{ background: theme === 'dark' ? p.dark : p.light }} />
                  <span style={{ background: p.accent }} />
                </span>
                <span className="flex flex-col">
                  <span className="font-display text-lead font-bold leading-tight">{p.name}</span>
                  <span className="text-small text-muted">{p.note}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="label mb-3">Ses</legend>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                [true, 'Açık', <IconSoundOn key="on" />],
                [false, 'Kapalı', <IconSoundOff key="off" />],
              ] as [boolean, string, React.ReactNode][]
            ).map(([on, label, icon]) => (
              <label key={label} className={`palette-pick ${sound === on ? 'palette-pick--on' : ''}`}>
                <input type="radio" name="sound" className="sr-only" checked={sound === on} onChange={() => sound !== on && toggleSound()} />
                {icon}
                <span className="font-display text-lead font-bold">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="label mb-3">Tema</legend>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ['light', 'Açık', <IconSun key="s" />],
                ['dark', 'Koyu', <IconMoon key="m" />],
              ] as [Theme, string, React.ReactNode][]
            ).map(([id, label, icon]) => (
              <label key={id} className={`palette-pick ${theme === id ? 'palette-pick--on' : ''}`}>
                <input type="radio" name="theme" className="sr-only" checked={theme === id} onChange={() => setTheme(id)} />
                {icon}
                <span className="font-display text-lead font-bold">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </dialog>
  );
}
