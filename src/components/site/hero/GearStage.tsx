"use client";

import dynamic from "next/dynamic";
import { useRef, useState, type RefObject } from "react";
import { CanvasBoundary } from "@/components/site/hero/CanvasBoundary";
import { GearFallback } from "@/components/site/hero/GearFallback";
import { useGearMode } from "@/hooks/useGearMode";
import { cn } from "@/lib/utils";
import type { HeroMotion } from "@/types/site";

// three.js, R3F and drei load in their own chunk, after the page is interactive.
const GearCanvas = dynamic(() => import("@/components/site/hero/GearCanvas"), { ssr: false });

/**
 * The hero gear. The still paints first; where 3D is affordable the live canvas loads behind it and
 * cross-fades in once the model is ready. Reduced motion, low-end devices, a failed load or a
 * sustained low frame rate all leave the still in place.
 */
export function GearStage({ motion, active }: { motion: RefObject<HeroMotion>; active: boolean }) {
  const mode = useGearMode();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const rpmRef = useRef<HTMLSpanElement>(null);
  const live = mode === "canvas" && !failed;
  const shown = live && ready;

  return (
    <div className="relative size-full">
      <GearFallback className={cn("transition-opacity duration-700", shown && "opacity-0")} />
      {live && (
        <div className={cn("absolute inset-0 opacity-0 transition-opacity duration-700", shown && "opacity-100")}>
          <CanvasBoundary onError={() => setFailed(true)}>
            <GearCanvas
              motion={motion}
              rpmRef={rpmRef}
              active={active}
              onReady={() => setReady(true)}
              onFallback={() => setFailed(true)}
            />
          </CanvasBoundary>
        </div>
      )}

      {/* Drawing title block. The speed is the gear's actual on-screen speed. */}
      <dl className="absolute right-0 bottom-0 hidden grid-cols-[auto_auto] border border-ink/15 bg-white/75 font-mono text-[11px] tracking-wider text-steel uppercase backdrop-blur-sm sm:grid">
        <dt className="border-r border-b border-ink/15 px-2.5 py-1.5">Part</dt>
        <dd className="border-b border-ink/15 px-2.5 py-1.5 text-ink">Helical gear</dd>
        <dt className="border-r border-ink/15 px-2.5 py-1.5">Shaft speed</dt>
        <dd className="px-2.5 py-1.5 text-ink tabular-nums">
          <span ref={rpmRef}>0.0</span> rpm
        </dd>
      </dl>
    </div>
  );
}
