import { create } from "zustand";

interface UiState {
  presentation: boolean;
  setPresentation: (on: boolean) => void;
}

// Presentation mode: large type, high-contrast dark theme, page chrome hidden, fullscreen.
export const useUiStore = create<UiState>((set) => ({
  presentation: false,
  setPresentation: (on) => {
    const root = document.documentElement;
    root.classList.toggle("presentation", on); // LabThemeRoot adds .dark while presenting
    if (on && !document.fullscreenElement) root.requestFullscreen?.().catch(() => {});
    if (!on && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    set({ presentation: on });
  },
}));
