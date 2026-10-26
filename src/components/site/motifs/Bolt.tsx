const hex = Array.from({ length: 6 }, (_, i) => {
  const a = (i * Math.PI) / 3 + Math.PI / 6;
  return `${(9 * Math.cos(a)).toFixed(2)},${(9 * Math.sin(a)).toFixed(2)}`;
}).join(" ");

/** Hex bolt head seen end-on, for frame corners. */
export function Bolt({ className }: { className?: string }) {
  return (
    <svg viewBox="-10 -10 20 20" className={className} aria-hidden>
      <polygon points={hex} fill="none" stroke="currentColor" strokeWidth="1.3" />
      <circle r="4.8" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
