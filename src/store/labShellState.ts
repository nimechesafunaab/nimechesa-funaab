import { create } from "zustand";

interface LabShellState {
  sidebarOpen: boolean; // course sidebar on wide screens (a rail when closed)
  inspectorOpen: boolean; // properties/results/formulas column beside the canvas
  trayOpen: boolean; // charts under the canvas
  toggleSidebar: () => void;
  toggleInspector: () => void;
  toggleTray: () => void;
}

// Workspace chrome, shared by the lab layout (sidebar) and every sandbox (inspector, tray). Kept for the session.
export const useLabShell = create<LabShellState>((set) => ({
  sidebarOpen: true,
  inspectorOpen: true,
  trayOpen: true,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  toggleInspector: () => set((s) => ({ inspectorOpen: !s.inspectorOpen })),
  toggleTray: () => set((s) => ({ trayOpen: !s.trayOpen })),
}));
