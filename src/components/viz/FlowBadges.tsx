"use client";

import type { FlowClass } from "@/lib/solvers/flowTypes";
import { cn } from "@/lib/utils";

/** The classifications of a flow, each pair with the types that apply lit up and the reason. */
export function FlowBadges({ classes }: { classes: FlowClass[] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {classes.map((c) => (
        <div key={c.pair} className="rounded-lg border bg-background/60 p-2.5">
          <div className="flex flex-wrap gap-1" aria-label={c.pair}>
            {c.options.map((o) => {
              const on = c.active.includes(o);
              return (
                <span
                  key={o}
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-xs font-semibold",
                    on ? "border-transparent bg-primary text-primary-foreground" : "text-muted-foreground opacity-60",
                  )}
                >
                  {o}
                </span>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{c.detail}</p>
        </div>
      ))}
    </div>
  );
}
