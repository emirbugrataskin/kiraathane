import type { ReactNode, SVGProps } from 'react';

/**
 * The app's own icon set: one 20px grid, one 1.5px rounded stroke. Icons are decoration next to
 * a text label (aria-hidden); an icon-only button carries its own aria-label.
 */
function Icon({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

type P = SVGProps<SVGSVGElement>;

export const IconTv = (p: P) => (
  <Icon {...p}>
    <rect x="2.5" y="4" width="15" height="10" rx="1.5" />
    <path d="M7 17h6M10 14v3" />
  </Icon>
);
export const IconSoundOn = (p: P) => (
  <Icon {...p}>
    <path d="M3.500 7.800v4.400h2.700L10 15.500v-11L6.200 7.800H3.500z" />
    <path d="M13 7.500a3.500 3.500 0 0 1 0 5M15.200 5.300a6.600 6.600 0 0 1 0 9.400" />
  </Icon>
);
export const IconSoundOff = (p: P) => (
  <Icon {...p}>
    <path d="M3.500 7.800v4.400h2.700L10 15.500v-11L6.200 7.800H3.500z" />
    <path d="M13.500 8l4 4M17.500 8l-4 4" />
  </Icon>
);
export const IconCopy = (p: P) => (
  <Icon {...p}>
    <rect x="7" y="7" width="9.500" height="9.500" rx="1.500" />
    <path d="M13 4.500A1.500 1.500 0 0 0 11.500 3.500h-6A1.500 1.500 0 0 0 4 5v6a1.500 1.500 0 0 0 1 1.400" />
  </Icon>
);
export const IconCheck = (p: P) => (
  <Icon {...p}>
    <path d="M4.500 10.500l3.500 3.500 7.500-8" />
  </Icon>
);
export const IconX = (p: P) => (
  <Icon {...p}>
    <path d="M5.500 5.500l9 9M14.500 5.500l-9 9" />
  </Icon>
);
export const IconPause = (p: P) => (
  <Icon {...p}>
    <path d="M7.500 5v10M12.500 5v10" />
  </Icon>
);
export const IconPlay = (p: P) => (
  <Icon {...p}>
    <path d="M7 4.800v10.400l8-5.200-8-5.200z" />
  </Icon>
);
export const IconSkip = (p: P) => (
  <Icon {...p}>
    <path d="M5 4.800v10.400l7-5.200-7-5.200zM15 5v10" />
  </Icon>
);
export const IconStop = (p: P) => (
  <Icon {...p}>
    <rect x="5.500" y="5.500" width="9" height="9" rx="1" />
  </Icon>
);
export const IconArrow = (p: P) => (
  <Icon {...p}>
    <path d="M4 10h12M11.500 5.500L16 10l-4.500 4.500" />
  </Icon>
);

/**
 * The ince belli tea glass: the product's mark, its loading animation and what rains down on
 * "Çaycııı!". The tea is the one illustrated colour in the interface.
 */
export function TeaGlass({ size = 24, steam = false, className }: { size?: number; steam?: boolean; className?: string }) {
  return (
    <svg
      width={size}
      height={size * 1.25}
      viewBox="0 0 32 40"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {steam ? (
        <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7">
          <path d="M12 9c-1.500-1.500 1.500-3 0-4.500" className="animate-steam" />
          <path d="M16 9c-1.500-1.500 1.500-3 0-4.500" className="animate-steam [animation-delay:0.6s]" />
          <path d="M20 9c-1.500-1.500 1.500-3 0-4.500" className="animate-steam [animation-delay:1.2s]" />
        </g>
      ) : null}
      {/* tea */}
      <path
        d="M10.200 17.500h11.600c-.500 2.300-2 3.700-2 6.300 0 3.400 3 4.800 3 8.700a2 2 0 0 1-2 2h-9.600a2 2 0 0 1-2-2c0-3.900 3-5.300 3-8.700 0-2.600-1.500-4-2-6.300z"
        fill="var(--color-tea)"
      />
      {/* glass */}
      <path
        d="M9 13h14c0 5-3 6.500-3 10.800 0 3.700 3.200 5 3.200 9a2.700 2.700 0 0 1-2.700 2.700h-9A2.700 2.700 0 0 1 8.800 32.800c0-4 3.200-5.300 3.200-9C12 19.500 9 18 9 13z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* saucer */}
      <path d="M5 38.500h22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** A clock whose hand sweeps round once when it first appears (see `discover.css`). */
export const IconClock = (p: P) => (
  <Icon {...p}>
    <circle cx="10" cy="10" r="7.25" />
    <path d="M10 10V6.250" className="kd-clock-hand" />
    <path d="M10 10l2.500 1.500" />
  </Icon>
);
export const IconPeople = (p: P) => (
  <Icon {...p}>
    <circle cx="7.500" cy="7" r="2.750" />
    <path d="M2.750 16.250c.600-2.600 2.400-4 4.750-4s4.150 1.400 4.750 4" />
    <path d="M13 4.600a2.600 2.600 0 0 1 0 4.800M14.500 12.600c1.300.500 2.300 1.700 2.750 3.650" />
  </Icon>
);
export const IconQr = (p: P) => (
  <Icon {...p}>
    <rect x="3" y="3" width="5" height="5" rx="1" />
    <rect x="12" y="3" width="5" height="5" rx="1" />
    <rect x="3" y="12" width="5" height="5" rx="1" />
    <path d="M12 12h2v2M17 12v.010M12 17h.010M15 17h2v-2" />
  </Icon>
);
export const IconHandshake = (p: P) => (
  <Icon {...p}>
    <path d="M2.500 9.500l3-3.500 3 1 2-1.500 2.500.500 4.500 3.500" />
    <path d="M5.500 6v6.500l3.500 3.250a1.200 1.200 0 0 0 1.700-1.700M9 13l2.500 2.500a1.200 1.200 0 0 0 1.700-1.700L11 11.500M12 12.300l1.500 1.400a1.200 1.200 0 0 0 1.700-1.700L14.500 11.300V9" />
  </Icon>
);
export const IconMinus = (p: P) => (
  <Icon {...p}>
    <path d="M5 10h10" />
  </Icon>
);
export const IconPlus = (p: P) => (
  <Icon {...p}>
    <path d="M5 10h10M10 5v10" />
  </Icon>
);
