import { create } from "zustand";
import { beamPresets } from "@/lib/presets/beam";
import { solveBeam, type BeamResult } from "@/lib/solvers/beam";
import type { BeamSystem, Id, SupportKind } from "@/types/beam";
import type { ViewMode } from "@/types/ui";

export type BeamCollection = "supports" | "pointLoads" | "moments" | "distributed";
export type BeamItem<K extends BeamCollection> = BeamSystem[K][number];
export type BeamSelection = { kind: BeamCollection; id: Id } | null;

interface BeamState {
  system: BeamSystem;
  presetId: string | null;
  viewMode: ViewMode;
  selection: BeamSelection; // null means the beam itself is being edited
  hoverX: number | null; // shared crosshair position along the beam, m
  showReactions: boolean;

  setViewMode: (mode: ViewMode) => void;
  select: (selection: BeamSelection) => void;
  setHoverX: (x: number | null) => void;
  setShowReactions: (show: boolean) => void;
  setBeam: (patch: Partial<Pick<BeamSystem, "length" | "E" | "sigmaY" | "section">>) => void;
  addSupport: (kind: SupportKind) => void;
  addPointLoad: () => void;
  addMoment: () => void;
  addDistributed: () => void;
  update: <K extends BeamCollection>(kind: K, id: Id, patch: Partial<BeamItem<K>>) => void;
  remove: (kind: BeamCollection, id: Id) => void;
  loadPreset: (id: string) => void;
  loadSystem: (system: BeamSystem) => void;
}

const uid = () => crypto.randomUUID();
const startPreset = beamPresets[0];

function nextLabel(prefix: string, labels: string[]) {
  const used = labels.map((l) => Number(new RegExp(`^${prefix}(\\d+)$`).exec(l)?.[1] ?? 0));
  return `${prefix}${Math.max(0, ...used) + 1}`;
}

const nextLetter = (labels: string[]) =>
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").find((c) => !labels.includes(c)) ?? `S${labels.length + 1}`;

/** First fraction of the span not already occupied. */
function freeSpot(L: number, taken: number[], fractions: number[]) {
  const f = fractions.find((fr) => !taken.some((x) => Math.abs(x - fr * L) < 1e-6 * L)) ?? 0.5;
  return f * L;
}

// Keeps every position on a beam of length L.
function clampTo(sys: BeamSystem, L: number): BeamSystem {
  const c = (x: number) => Math.min(Math.max(x, 0), L);
  return {
    ...sys,
    length: L,
    supports: sys.supports.map((s) => ({ ...s, x: c(s.x) })),
    pointLoads: sys.pointLoads.map((p) => ({ ...p, x: c(p.x) })),
    moments: sys.moments.map((m) => ({ ...m, x: c(m.x) })),
    distributed: sys.distributed.map((d) => {
      const x2 = c(d.x2);
      const x1 = Math.max(0, Math.min(c(d.x1), x2 - L / 20)); // keep at least L/20 of loaded length
      return { ...d, x1, x2 };
    }),
  };
}

export const useBeamStore = create<BeamState>((set, get) => {
  // Adds an item to one collection, selects it and marks the system as edited.
  const add = <K extends BeamCollection>(kind: K, item: BeamItem<K>) => {
    const { system } = get();
    set({
      system: { ...system, [kind]: [...(system[kind] as BeamItem<K>[]), item] },
      selection: { kind, id: item.id },
      presetId: null,
    });
  };

  return {
    system: startPreset.system,
    presetId: startPreset.id,
    viewMode: "2d",
    selection: null,
    hoverX: null,
    showReactions: true,

    setViewMode: (viewMode) => set({ viewMode }),
    select: (selection) => set({ selection }),
    setHoverX: (hoverX) => set({ hoverX }),
    setShowReactions: (showReactions) => set({ showReactions }),

    setBeam: (patch) => {
      const { system } = get();
      const next = { ...system, ...patch };
      set({ system: patch.length !== undefined ? clampTo(next, patch.length) : next, presetId: null });
    },

    addSupport: (kind) => {
      const { system } = get();
      const x = freeSpot(system.length, system.supports.map((s) => s.x), [0, 1, 0.5, 0.25, 0.75]);
      add("supports", { id: uid(), label: nextLetter(system.supports.map((s) => s.label)), kind, x });
    },

    addPointLoad: () => {
      const { system } = get();
      const x = freeSpot(system.length, system.pointLoads.map((p) => p.x), [0.5, 0.25, 0.75, 1, 0.125, 0.875]);
      add("pointLoads", { id: uid(), label: nextLabel("P", system.pointLoads.map((p) => p.label)), x, P: 10e3 });
    },

    addMoment: () => {
      const { system } = get();
      const x = freeSpot(system.length, system.moments.map((m) => m.x), [0.5, 0.25, 0.75, 1, 0]);
      add("moments", { id: uid(), label: nextLabel("M", system.moments.map((m) => m.label)), x, M: 10e3 });
    },

    addDistributed: () => {
      const { system } = get();
      const label = nextLabel("w", system.distributed.map((d) => d.label));
      add("distributed", { id: uid(), label, x1: 0, x2: system.length, w1: 5e3, w2: 5e3 });
    },

    update: (kind, id, patch) => {
      const { system } = get();
      const items = system[kind] as BeamItem<typeof kind>[];
      set({
        system: { ...system, [kind]: items.map((it) => (it.id === id ? { ...it, ...patch } : it)) },
        presetId: null,
      });
    },

    remove: (kind, id) => {
      const { system, selection } = get();
      const items = system[kind] as { id: Id }[];
      set({
        system: { ...system, [kind]: items.filter((it) => it.id !== id) },
        selection: selection?.id === id ? null : selection,
        presetId: null,
      });
    },

    loadPreset: (id) => {
      const preset = beamPresets.find((p) => p.id === id);
      if (preset) set({ system: preset.system, presetId: preset.id, selection: null, hoverX: null });
    },

    loadSystem: (system) => set({ system, presetId: null, selection: null, hoverX: null }),
  };
});

const cache = new WeakMap<BeamSystem, BeamResult>();

/** Solver result for a system, computed once per system object. */
export function analyzeBeam(system: BeamSystem): BeamResult {
  let result = cache.get(system);
  if (!result) {
    result = solveBeam(system);
    cache.set(system, result);
  }
  return result;
}

export const useBeamAnalysis = () => analyzeBeam(useBeamStore((s) => s.system));
