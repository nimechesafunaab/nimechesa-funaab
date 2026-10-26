"use client";

import { cn } from "@/lib/utils";
import type { ViewMode } from "@/types/ui";

export function ViewToggle({ value, onChange }: { value: ViewMode; onChange: (mode: ViewMode) => void }) {
  return (
    <div role="radiogroup" aria-label="View" className="inline-flex rounded-lg border bg-muted p-0.5">
      {(["2d", "3d"] as const).map((mode) => (
        <button
          key={mode}
          role="radio"
          aria-checked={value === mode}
          title={`${mode.toUpperCase()} view (V)`}
          onClick={() => onChange(mode)}
          className={cn(
            "h-7 rounded-md px-3 text-sm font-semibold transition-colors",
            value === mode ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {mode.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
