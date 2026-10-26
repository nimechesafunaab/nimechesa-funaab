"use client";

import { useId, useState, type ReactNode } from "react";
import { Slider } from "@/components/ui/slider";
import { fmtParam } from "@/lib/format";

interface Props {
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  min: number; // slider range; typed values may go beyond it
  max: number;
  unit?: string;
  log?: boolean; // logarithmic slider, for quantities spanning decades (m, k)
  step?: number;
  hardMin?: number; // smallest value that may be typed
}

const LOG_STEPS = 1000;

/** Slider plus an exact number field, both editing the same value. */
export function NumberSlider({ label, value, onChange, min, max, unit, log, step, hardMin = -Infinity }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);

  const toSlider = (v: number) => (log ? (LOG_STEPS * Math.log(v / min)) / Math.log(max / min) : v);
  const fromSlider = (s: number) => (log ? Number((min * (max / min) ** (s / LOG_STEPS)).toPrecision(3)) : s);
  const position = Math.min(Math.max(toSlider(value), log ? 0 : min), log ? LOG_STEPS : max);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <div className="flex items-center gap-1">
          <input
            id={id}
            inputMode="decimal"
            className="h-7 w-20 rounded-md border border-input bg-transparent px-2 text-right font-mono text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
            value={draft ?? fmtParam(value)}
            onChange={(e) => {
              setDraft(e.target.value);
              const v = Number(e.target.value);
              if (e.target.value.trim() !== "" && Number.isFinite(v) && v >= hardMin) onChange(v);
            }}
            onBlur={() => setDraft(null)}
          />
          {unit && <span className="w-12 text-xs text-muted-foreground">{unit}</span>}
        </div>
      </div>
      <Slider
        aria-label={typeof label === "string" ? label : undefined}
        min={log ? 0 : min}
        max={log ? LOG_STEPS : max}
        step={log ? 1 : (step ?? (max - min) / 200)}
        value={[position]}
        onValueChange={([s]) => onChange(fromSlider(s))}
        className="py-1 [&_[data-slot=slider-thumb]]:size-4"
      />
    </div>
  );
}
