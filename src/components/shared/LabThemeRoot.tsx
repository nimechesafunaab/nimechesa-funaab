"use client";

import { useEffect } from "react";
import { initialTheme, useLabShell } from "@/store/labShellState";
import { useUiStore } from "@/store/uiState";

/**
 * Puts `.lab-theme` (and the Poppins variable) on <html> while a lab page is open, so menus portalled
 * to <body> take the lab palette. It is also the one owner of `.dark` in the lab: dark when the
 * lecturer chose it or while presenting, so leaving presentation mode keeps their choice.
 */
export function LabThemeRoot({ fontClass }: { fontClass: string }) {
  const theme = useLabShell((s) => s.theme);
  const presentation = useUiStore((s) => s.presentation);

  useEffect(() => {
    const root = document.documentElement;
    const classes = ["lab-theme", ...fontClass.split(" ").filter(Boolean)];
    root.classList.add(...classes);
    return () => {
      root.classList.remove(...classes, "dark");
    };
  }, [fontClass]);

  useEffect(() => {
    if (useLabShell.getState().theme === null) useLabShell.getState().setTheme(initialTheme(), false);
  }, []);

  useEffect(() => {
    if (theme === null) return; // until then, keep what the pre-paint script set
    document.documentElement.classList.toggle("dark", theme === "dark" || presentation);
  }, [theme, presentation]);

  return null;
}

