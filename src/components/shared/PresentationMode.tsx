"use client";

import { Maximize2, Minimize2 } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { isTyping } from "@/lib/utils";
import { useUiStore } from "@/store/uiState";

/** Presentation toggle. P toggles, Esc exits (unless a module already used the Esc press). */
export function PresentationMode() {
  const presentation = useUiStore((s) => s.presentation);
  const setPresentation = useUiStore((s) => s.setPresentation);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const on = useUiStore.getState().presentation;
      if (e.key === "p" || e.key === "P") setPresentation(!on);
      else if (e.key === "Escape" && on) setPresentation(false);
    };
    // Leaving browser fullscreen (Esc / F11) also leaves presentation mode.
    const onFullscreen = () => {
      if (!document.fullscreenElement && useUiStore.getState().presentation) setPresentation(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [setPresentation]);

  return (
    <Button
      variant={presentation ? "default" : "outline"}
      size="sm"
      onClick={() => setPresentation(!presentation)}
      title={presentation ? "Exit presentation (Esc)" : "Presentation mode (P)"}
    >
      {presentation ? <Minimize2 /> : <Maximize2 />}
      {presentation ? "Exit" : "Present"}
    </Button>
  );
}
