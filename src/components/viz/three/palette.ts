"use client";

import { useMemo } from "react";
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

/** The viz palette, re-read when presentation mode flips the theme. */
export function usePalette(): Palette {
  const presentation = useUiStore((s) => s.presentation);
  return useMemo(() => {
    void presentation; // dependency only: the CSS variables change with the theme
    return readPalette();
  }, [presentation]);
}
