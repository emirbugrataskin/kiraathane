/** Bardak Bey: the talking tea-glass host of the Soytarı theme. Decorative only. */
export function BardakBey({ size = 96, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      className={`bardak-bey ${className}`}
      width={(size * 150) / 250}
      height={size}
      viewBox="0 0 150 250"
      aria-hidden="true"
    >
      <g className="bardak-bey__steam" stroke="currentColor" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".6">
        <path d="M58 40c-8-8 8-16 0-26" />
        <path d="M78 40c-8-8 8-16 0-26" />
      </g>
      <ellipse cx="72" cy="232" rx="68" ry="14" fill="#fff" stroke="currentColor" strokeWidth="5" />
      <ellipse cx="72" cy="232" rx="50" ry="9" fill="none" stroke="#d1252c" strokeWidth="6" strokeDasharray="12 6" />
      <g className="bardak-bey__body">
        <g transform="translate(-8 10) scale(5)">
          <path
            d="M10.2 17.5h11.6c-.5 2.3-2 3.7-2 6.3 0 3.4 3 4.8 3 8.7a2 2 0 0 1-2 2h-9.6a2 2 0 0 1-2-2c0-3.9 3-5.3 3-8.7 0-2.6-1.5-4-2-6.3z"
            fill="#c4541c"
          />
          <path
            d="M9 13h14c0 5-3 6.5-3 10.8 0 3.7 3.2 5 3.2 9a2.7 2.7 0 0 1-2.7 2.7h-9A2.7 2.7 0 0 1 8.8 32.8c0-4 3.2-5.3 3.2-9C12 19.5 9 18 9 13z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          />
        </g>
        <circle cx="58" cy="128" r="9" fill="#fff" stroke="currentColor" strokeWidth="3" />
        <circle cx="86" cy="128" r="9" fill="#fff" stroke="currentColor" strokeWidth="3" />
        <circle cx="60" cy="130" r="4" fill="#2b2240" />
        <circle cx="88" cy="130" r="4" fill="#2b2240" />
        <path d="M58 150q14 14 28 0" stroke="currentColor" strokeWidth="5" fill="#fff" strokeLinecap="round" />
        <path d="M112 150l26-38" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
        <circle cx="139" cy="108" r="8" fill="#ffc94d" stroke="currentColor" strokeWidth="3" />
      </g>
    </svg>
  );
}
