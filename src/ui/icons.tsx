import type { ReactNode, SVGProps } from 'react';
import { GlassG, SaucerUnderGlass } from '../rewards/art';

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
export const IconSun = (p: P) => (
  <Icon {...p}>
    <circle cx="10" cy="10" r="3.500" />
    <path d="M10 2.500v1.600M10 15.900v1.600M2.500 10h1.600M15.900 10h1.600M4.700 4.700l1.100 1.100M14.200 14.200l1.100 1.100M4.700 15.300l1.100-1.100M14.200 5.800l1.100-1.100" />
  </Icon>
);
export const IconMoon = (p: P) => (
  <Icon {...p}>
    <path d="M15.800 12.600A6.500 6.500 0 0 1 7.400 4.200a6.500 6.500 0 1 0 8.400 8.400z" />
  </Icon>
);
export const IconSettings = (p: P) => (
  <Icon {...p}>
    <circle cx="10" cy="10" r="2.500" />
    <path d="M10 2.500l1.300 1.900 2.300-.4.400 2.300 1.900 1.300-1.100 2.400 1.100 2.400-1.900 1.300-.4 2.300-2.300-.4L10 17.500l-1.300-1.900-2.300.4-.4-2.300-1.900-1.300L5.200 10 4.100 7.600 6 6.300l.4-2.300 2.300.4z" />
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
 * The ince belli tea glass on its kıraathane saucer: the product's mark and what rains down on
 * "Çaycııı!". The tea and the saucer are the illustrated colours in the interface. `plain` draws
 * the old single-line saucer, for 14px icons inside buttons where the pattern would be noise.
 * `tight` crops the empty room kept above the glass for steam, so the drawing's own middle is
 * the box's middle and it centres on a line of text (the wordmark).
 */
export function TeaGlass({
  size = 24,
  steam = false,
  plain = false,
  tight = false,
  className,
}: {
  size?: number;
  steam?: boolean;
  plain?: boolean;
  tight?: boolean;
  className?: string;
}) {
  const crop = tight && !steam;
  return (
    <svg
      width={size}
      height={crop ? size * (29 / 32) : size * 1.25}
      viewBox={crop ? '0 12 32 29' : '0 0 32 40'}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {plain ? <path d="M5 38.500h22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /> : <SaucerUnderGlass />}
      <GlassG steam={steam} />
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
export const IconPencil = (p: P) => (
  <Icon {...p}>
    <path d="M12.500 4.500l3 3M4 16l1-4 8.500-8.500a1.400 1.400 0 0 1 2 0l1 1a1.400 1.400 0 0 1 0 2L8 15z" />
  </Icon>
);
export const IconEye = (p: P) => (
  <Icon {...p}>
    <path d="M1.800 10S4.700 4.800 10 4.800 18.200 10 18.200 10 15.300 15.200 10 15.200 1.800 10 1.800 10z" />
    <circle cx="10" cy="10" r="2.500" />
  </Icon>
);
export const IconChat = (p: P) => (
  <Icon {...p}>
    <path d="M3.500 4.500h13v9H9l-4 3v-3H3.500z" />
  </Icon>
);
export const IconSend = (p: P) => (
  <Icon {...p}>
    <path d="m3.500 10 13-5.500-4.800 12.500-2.400-5.300z" />
  </Icon>
);
