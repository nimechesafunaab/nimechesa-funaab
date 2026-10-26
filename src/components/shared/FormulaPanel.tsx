"use client";

import katex from "katex";
import type { Formula } from "@/types/ui";

export function FormulaPanel({ formulas }: { formulas: Formula[] }) {
  if (formulas.length === 0) {
    return <p className="text-sm text-muted-foreground">Add a mass to see the equations.</p>;
  }
  return (
    <div className="space-y-3">
      {formulas.map((f) => (
        <div key={f.title} className="formula">
          <div className="text-xs font-medium text-muted-foreground">{f.title}</div>
          <div
            className="overflow-x-auto overflow-y-hidden py-1"
            dangerouslySetInnerHTML={{ __html: katex.renderToString(f.tex, { displayMode: true, throwOnError: false }) }}
          />
        </div>
      ))}
    </div>
  );
}
