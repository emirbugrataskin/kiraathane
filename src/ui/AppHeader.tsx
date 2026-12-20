import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { usePrefs } from '../app/prefs';
import { IconSoundOff, IconSoundOn, TeaGlass } from './icons';
import { DrinkButton } from './DrinkPicker';
import { SettingsButton } from './Settings';

export function SoundToggle() {
  const sound = usePrefs((s) => s.sound);
  const toggle = usePrefs((s) => s.toggleSound);
  return (
    // On a phone the bar has no room for it: the sound switch lives in Ayarlar there.
    <button type="button" className="btn btn--secondary btn--sm max-sm:hidden" aria-pressed={sound} aria-label={sound ? 'Ses açık' : 'Ses kapalı'} onClick={toggle}>
      {sound ? <IconSoundOn /> : <IconSoundOff />}
      <span className="hidden sm:inline">{sound ? 'Ses açık' : 'Ses kapalı'}</span>
    </button>
  );
}

/**
 * The fixed bar at the top of every screen: the wordmark on the left edge, table and game
 * information in the middle, and at most a couple of quiet actions on the right edge.
 */
export function AppHeader({ children, actions }: { children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="nav">
      <div className="wrap">
        <Link to="/" className="wordmark" aria-label="Kıraathane ana sayfa">
          <TeaGlass size={26} tight />
          {/* At a table on a phone the bar needs the room for the table code, so only the glass stays. */}
          <span className={children ? 'hidden sm:inline' : undefined}>Kıraathane</span>
        </Link>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-3 text-small">{children}</div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {actions}
          <DrinkButton />
          <SettingsButton />
        </div>
      </div>
    </header>
  );
}
