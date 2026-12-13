/** TrustGuard mark: a page of text with one line highlighted, the way evidence is marked. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false">
      <rect width="32" height="32" rx="8" fill="var(--cobalt)" />
      <rect x="7" y="8.5" width="18" height="3" rx="1.5" fill="#fff" />
      <rect x="6" y="14.25" width="20" height="4.5" rx="1" fill="#ffe066" />
      <rect x="7" y="21.5" width="11" height="3" rx="1.5" fill="#fff" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="brand">
      <LogoMark />
      <span>TrustGuard</span>
    </span>
  );
}
