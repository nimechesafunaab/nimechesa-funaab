import { ArrowDown } from "lucide-react";
import { gearPath } from "@/lib/site/gearPath";
import { cn } from "@/lib/utils";

/** Round "scroll" badge cut as a gear; the hero turns it with scroll via [data-turns]. */
export function ScrollBadge({ className }: { className?: string }) {
  return (
    <div className={cn("relative size-24", className)} aria-hidden>
      <svg viewBox="-50 -50 100 100" data-turns className="absolute inset-0 size-full">
        <path d={gearPath(30, 50, 46)} fill="var(--ink)" />
        <path id="scroll-badge-ring" d="M0 -34 A34 34 0 1 1 -0.01 -34" fill="none" />
        <text className="fill-white font-mono text-[7.5px] font-medium uppercase">
          <textPath href="#scroll-badge-ring" textLength="212" lengthAdjust="spacing">
            Scroll to engage · Scroll to engage ·
          </textPath>
        </text>
      </svg>
      <span className="absolute inset-[30%] grid place-items-center rounded-full bg-tangerine text-ink">
        <ArrowDown className="size-4" strokeWidth={2.5} />
      </span>
    </div>
  );
}
