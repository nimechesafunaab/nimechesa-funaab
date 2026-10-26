import { gearPath } from "@/lib/site/gearPath";

/** Gear silhouette icon in currentColor. A bore of 0 gives a solid gear body to sit other marks on. */
export function GearIcon({ teeth = 10, bore = 3.2, className }: { teeth?: number; bore?: number; className?: string }) {
  return (
    <svg viewBox="-12 -12 24 24" className={className} aria-hidden>
      <path d={gearPath(teeth, 11.5, 9, bore)} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
