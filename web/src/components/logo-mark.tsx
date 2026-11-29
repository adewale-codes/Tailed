/** The Tallied mark from the approved screens: lines of a statement with a tick, on teal. */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 28 28" fill="none" className={`shrink-0 ${className}`}>
      <rect x="1" y="1" width="26" height="26" rx="8" className="fill-accent" />
      <path d="M8 9.5h12M8 14h7M8 18.5h4" className="stroke-canvas" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M15.5 18.5l2.2 2.2 4.3-4.7"
        className="stroke-canvas"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
