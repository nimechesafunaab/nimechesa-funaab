import { create } from "zustand";
import { cyclePresets } from "@/lib/presets/cycle";
import { solveCycle, type CycleResult } from "@/lib/solvers/cycle";
import type { CycleSystem, Id, Process, Target } from "@/types/cycle";
import type { ViewMode } from "@/types/ui";

export type CycleSelection = { kind: "process"; id: Id } | { kind: "start" } | null;

interface CycleState {
  system: CycleSystem;
  presetId: string | null;
  viewMode: ViewMode;
  selection: CycleSelection;
  playing: boolean;
  phase: number; // 0–1 around the cycle, drives the moving marker and the 3D piston

  setViewMode: (mode: ViewMode) => void;
  select: (selection: CycleSelection) => void;
  setPlaying: (playing: boolean) => void;
  setPhase: (phase: number) => void;
  setSystem: (patch: Partial<CycleSystem>) => void;
  updateProcess: (id: Id, patch: Partial<Process>) => void;
  setTarget: (id: Id, target: Target) => void;
  addProcess: () => void;
  removeProcess: (id: Id) => void;
  moveProcess: (id: Id, by: -1 | 1) => void;
  loadPreset: (id: string) => void;
  loadSystem: (system: CycleSystem) => void;
}

const uid = () => crypto.randomUUID();
const startPreset = cyclePresets[0];

export const useCycleStore = create<CycleState>((set, get) => {
  const edit = (system: CycleSystem) => set({ system, presetId: null });
  const processes = () => get().system.processes;
  return {
    system: startPreset.system,
    presetId: startPreset.id,
    viewMode: "2d",
    selection: null,
    playing: true,
    phase: 0,

    setViewMode: (viewMode) => set({ viewMode }),
    select: (selection) => set({ selection }),
    setPlaying: (playing) => set({ playing }),
    setPhase: (phase) => set({ phase }),
    setSystem: (patch) => edit({ ...get().system, ...patch }),
    updateProcess: (id, patch) => edit({ ...get().system, processes: processes().map((p) => (p.id === id ? { ...p, ...patch } : p)) }),
    setTarget: (id, target) => get().updateProcess(id, { target }),

    // A new process goes after the selected one (or before the closing one): constant-pressure
    // heating by 100 kJ/kg, which every fluid can do.
    addProcess: () => {
      const { system, selection } = get();
      const list = system.processes;
      const after = selection?.kind === "process" ? list.findIndex((p) => p.id === selection.id) : list.length - 2;
      const at = Math.min(Math.max(after + 1, 0), list.length - 1);
      const proc: Process = {
        id: uid(),
        label: "Heating",
        device: system.mode === "flow" ? "heater" : "piston",
        kind: "isobaric",
        target: { kind: "heat", q: 100e3 },
      };
      edit({ ...system, processes: [...list.slice(0, at), proc, ...list.slice(at)] });
      set({ selection: { kind: "process", id: proc.id } });
    },

    removeProcess: (id) => {
      const { selection } = get();
      edit({ ...get().system, processes: processes().filter((p) => p.id !== id) });
      if (selection?.kind === "process" && selection.id === id) set({ selection: null });
    },

    moveProcess: (id, by) => {
      const list = [...processes()];
      const i = list.findIndex((p) => p.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      edit({ ...get().system, processes: list });
    },

    loadPreset: (id) => {
      const preset = cyclePresets.find((p) => p.id === id);
      if (preset) set({ system: preset.system, presetId: preset.id, selection: null, phase: 0 });
    },
    loadSystem: (system) => set({ system, presetId: null, selection: null, phase: 0 }),
  };
});

const cache = new WeakMap<CycleSystem, CycleResult>();

/** Cycle solution, computed once per system object. */
export function analyzeCycle(system: CycleSystem): CycleResult {
  let r = cache.get(system);
  if (!r) {
    r = solveCycle(system);
    cache.set(system, r);
  }
  return r;
}

export const useCycleAnalysis = () => analyzeCycle(useCycleStore((s) => s.system));

const SECONDS_PER_CYCLE = 6;

/** Advances the marker. Process timing (weights) is applied when the phase is mapped to a state. */
export function tickCycle(dt: number) {
  const { playing, phase, system } = useCycleStore.getState();
  if (!playing || system.processes.length === 0) return;
  useCycleStore.setState({ phase: (phase + Math.min(dt, 0.1) / SECONDS_PER_CYCLE) % 1 });
}
