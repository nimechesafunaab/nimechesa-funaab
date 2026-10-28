import { create } from "zustand";
import { THEME_KEY } from "@/lib/labTheme";

export type LabTheme = "light" | "dark";

interface LabShellState {
  sidebarOpen: boolean; // course sidebar on wide screens (a rail when closed)
  inspectorOpen: boolean; // properties/results/formulas column beside the canvas
  trayOpen: boolean; // charts under the canvas
  theme: LabTheme | null; // the lecturer's choice (null until read on the client); presenting is always dark
  toggleSidebar: () => void;
  toggleInspector: () => void;
  toggleTray: () => void;
  setTheme: (theme: LabTheme, save?: boolean) => void;
}

/** The saved theme, else the system preference. Storage can be unavailable (private windows). */
export function initialTheme(): LabTheme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// Workspace chrome, shared by the lab layout (sidebar) and every sandbox (inspector, tray). Kept for the session.
export const useLabShell = create<LabShellState>((set) => ({
  sidebarOpen: true,
  inspectorOpen: true,
  trayOpen: true,
  theme: null,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  toggleInspector: () => set((s) => ({ inspectorOpen: !s.inspectorOpen })),
  toggleTray: () => set((s) => ({ trayOpen: !s.trayOpen })),
  setTheme: (theme, save = true) => {
    try {
      if (save) localStorage.setItem(THEME_KEY, theme);
    } catch {}
    set({ theme });
  },
}));
