"use client";

import { useEffect, useState } from "react";
import { useLabShell } from "@/store/labShellState";
import { useUiStore } from "@/store/uiState";

export type Palette = ReturnType<typeof readPalette>;

// three.js needs real colour values, so read the CSS tokens from the document.
function readPalette() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim() || "#888888";
  return {
    series: Array.from({ length: 8 }, (_, i) => v(`--series-${i + 1}`)),
    ink: v("--viz-ink"),
    muted: v("--viz-muted"),
    grid: v("--viz-grid"),
    force: v("--viz-force"),
    reaction: v("--viz-reaction"),
    water: v("--viz-water"),
    waterFlow: v("--viz-water-flow"),
    select: v("--viz-select"),
  };
}

/** The viz palette, re-read when the theme or presentation mode flips the colours. */
export function usePalette(): Palette {
  const presentation = useUiStore((s) => s.presentation);
  const theme = useLabShell((s) => s.theme);
  const [palette, setPalette] = useState<Palette | null>(null);
  // Read after LabThemeRoot has toggled .dark (its effect runs on the same change).
  useEffect(() => {
    const id = requestAnimationFrame(() => setPalette(readPalette()));
    return () => cancelAnimationFrame(id);
  }, [presentation, theme]);
  return palette ?? readPalette();
}
