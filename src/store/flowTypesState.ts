import { create } from "zustand";
import { flowTypesPresets } from "@/lib/presets/flowTypes";
import { pipeLength } from "@/lib/solvers/flowTypes";
import type { FlowFluid, FlowSchedule, FlowTypesSystem, Id } from "@/types/flowTypes";
import type { ViewMode } from "@/types/ui";

export type FlowCollection = "sections" | "injectors" | "meters";
export type FlowItem<K extends FlowCollection> = FlowTypesSystem[K][number];
export type FlowSelection = { kind: FlowCollection; id: Id } | null;

interface FlowTypesState {
  system: FlowTypesSystem;
  presetId: string | null;
  viewMode: ViewMode;
  selection: FlowSelection;
  playing: boolean;
  timeScale: number; // simulated seconds per real second
  velocity: "1d" | "2d"; // how the 2D view draws velocity: the mean V, or the profile u(r)
  showProfiles: boolean;
  resetCount: number; // bumped to clear the dye and restart the clock
  dyeLineCount: number; // bumped to release a line of dye across the pipe

  setViewMode: (mode: ViewMode) => void;
  select: (selection: FlowSelection) => void;
  setPlaying: (playing: boolean) => void;
  setTimeScale: (scale: number) => void;
  setVelocity: (velocity: "1d" | "2d") => void;
  setShowProfiles: (show: boolean) => void;
  restart: () => void;
  releaseDyeLine: () => void;
  setFluid: (fluid: FlowFluid) => void;
  setFlow: (flow: FlowSchedule) => void;
  add: (kind: FlowCollection) => void;
  update: <K extends FlowCollection>(kind: K, id: Id, patch: Partial<FlowItem<K>>) => void;
  remove: (kind: FlowCollection, id: Id) => void;
  loadPreset: (id: string) => void;
  loadSystem: (system: FlowTypesSystem) => void;
}

const uid = () => crypto.randomUUID();
const startPreset = flowTypesPresets[0];

export const useFlowTypesStore = create<FlowTypesState>((set, get) => {
  const edit = (system: FlowTypesSystem) => set({ system, presetId: null });
  const fresh = (system: FlowTypesSystem, presetId: string | null, timeScale = 1) =>
    set({ system, presetId, selection: null, resetCount: get().resetCount + 1, playing: true, timeScale });
  return {
    system: startPreset.system,
    presetId: startPreset.id,
    viewMode: "2d",
    selection: null,
    playing: true,
    timeScale: 1,
    velocity: "2d",
    showProfiles: true,
    resetCount: 0,
    dyeLineCount: 0,

    setViewMode: (viewMode) => set({ viewMode }),
    select: (selection) => set({ selection }),
    setPlaying: (playing) => set({ playing }),
    setTimeScale: (timeScale) => set({ timeScale }),
    setVelocity: (velocity) => set({ velocity }),
    setShowProfiles: (showProfiles) => set({ showProfiles }),
    restart: () => set({ resetCount: get().resetCount + 1, playing: true }),
    releaseDyeLine: () => set({ dyeLineCount: get().dyeLineCount + 1 }),
    setFluid: (fluid) => edit({ ...get().system, fluid }),
    setFlow: (flow) => edit({ ...get().system, flow }),

    // New sections continue the pipe at its outlet diameter; needles and meters go where they are visible.
    add: (kind) => {
      const { system } = get();
      const L = pipeLength(system);
      const id = uid();
      if (kind === "sections") {
        const D = system.sections[system.sections.length - 1].dOut;
        edit({ ...system, sections: [...system.sections, { id, length: 0.5, dIn: D, dOut: D }] });
      } else if (kind === "injectors") {
        const used = new Set(system.injectors.filter((i) => i.x === 0).map((i) => i.r));
        const r = [0, 0.5, -0.5, 0.8, -0.8, 0.25, -0.25].find((v) => !used.has(v)) ?? 0;
        edit({ ...system, injectors: [...system.injectors, { id, x: 0, r }] });
      } else {
        edit({ ...system, meters: [...system.meters, { id, x: Math.round(L * 50) / 100, r: 0.5 }] });
      }
      set({ selection: { kind, id } });
    },

    update: (kind, id, patch) => {
      const { system } = get();
      const items = system[kind] as FlowItem<typeof kind>[];
      edit({ ...system, [kind]: items.map((it) => (it.id === id ? { ...it, ...patch } : it)) });
    },

    remove: (kind, id) => {
      const { system, selection } = get();
      if (kind === "sections" && system.sections.length === 1) return; // the pipe needs one section
      edit({ ...system, [kind]: (system[kind] as { id: Id }[]).filter((it) => it.id !== id) });
      if (selection?.id === id) set({ selection: null });
    },

    loadPreset: (id) => {
      const preset = flowTypesPresets.find((p) => p.id === id);
      if (preset) fresh(preset.system, preset.id, preset.timeScale);
    },
    loadSystem: (system) => fresh(system, null),
  };
});
