import { create } from "zustand";
import { pipePresets } from "@/lib/presets/pipe";
import { linkProblem } from "@/lib/schemas/pipe";
import { solvePipeSystem, systemCurve, type PipeResult } from "@/lib/solvers/pipe";
import type { Fluid, Id, PipeNode, PipeSystem } from "@/types/pipe";
import type { ViewMode } from "@/types/ui";

export type PipeCollection = "nodes" | "pipes" | "pumps";
export type PipeItem<K extends PipeCollection> = PipeSystem[K][number];
export type PipeSelection = { kind: PipeCollection; id: Id } | null;
/** Pending "click two nodes" action from the toolbar. */
export type PipeTool = { kind: "pipe" | "pump"; from: Id | null } | null;

interface PipeState {
  system: PipeSystem;
  presetId: string | null;
  viewMode: ViewMode;
  selection: PipeSelection;
  tool: PipeTool;
  message: string | null;
  showGradeLines: boolean;
  animate: boolean;

  setViewMode: (mode: ViewMode) => void;
  select: (selection: PipeSelection) => void;
  setShowGradeLines: (show: boolean) => void;
  setAnimate: (on: boolean) => void;
  setFluid: (fluid: Fluid) => void;
  addNode: (kind: PipeNode["kind"]) => void;
  startTool: (kind: "pipe" | "pump") => void;
  cancelTool: () => void;
  clickNode: (id: Id) => void;
  update: <K extends PipeCollection>(kind: K, id: Id, patch: Partial<PipeItem<K>>) => void;
  move: (id: Id, x: number, z: number) => void;
  remove: (kind: PipeCollection, id: Id) => void;
  loadPreset: (id: string) => void;
  loadSystem: (system: PipeSystem) => void;
}

const uid = () => crypto.randomUUID();
const startPreset = pipePresets[0];
const prefix = { reservoir: "R", outlet: "O", junction: "J" } as const;

function nextLabel(pre: string, labels: string[]) {
  const used = labels.map((l) => Number(new RegExp(`^${pre}(\\d+)$`).exec(l)?.[1] ?? 0));
  return `${pre}${Math.max(0, ...used) + 1}`;
}

export const usePipeStore = create<PipeState>((set, get) => ({
  system: startPreset.system,
  presetId: startPreset.id,
  viewMode: "2d",
  selection: null,
  tool: null,
  message: null,
  showGradeLines: true,
  animate: true,

  setViewMode: (viewMode) => set({ viewMode }),
  select: (selection) => set({ selection, message: null }),
  setShowGradeLines: (showGradeLines) => set({ showGradeLines }),
  setAnimate: (animate) => set({ animate }),
  setFluid: (fluid) => set({ system: { ...get().system, fluid }, presetId: null }),

  addNode: (kind) => {
    const { system } = get();
    // New nodes go 20 m right of the rightmost one, at its elevation.
    const right = system.nodes.reduce<PipeNode | null>((r, n) => (!r || n.x > r.x ? n : r), null);
    const label = nextLabel(prefix[kind], system.nodes.map((n) => n.label));
    const base = { id: uid(), label, x: right ? right.x + 20 : 0, z: right ? right.z : 0 };
    const node: PipeNode = kind === "junction" ? { ...base, kind, demand: 0 } : { ...base, kind };
    set({
      system: { ...system, nodes: [...system.nodes, node] },
      selection: { kind: "nodes", id: node.id },
      tool: null,
      presetId: null,
    });
  },

  startTool: (kind) => {
    const { selection } = get();
    set({ tool: { kind, from: selection?.kind === "nodes" ? selection.id : null }, message: null });
  },
  cancelTool: () => set({ tool: null, message: null }),

  clickNode: (id) => {
    const { tool, system } = get();
    if (!tool) {
      set({ selection: { kind: "nodes", id }, message: null });
      return;
    }
    if (!tool.from) {
      set({ tool: { ...tool, from: id }, message: null });
      return;
    }
    const problem = linkProblem(system, tool.from, id);
    if (problem) {
      set({ message: problem });
      return;
    }
    const [a, b] = [system.nodes.find((n) => n.id === tool.from)!, system.nodes.find((n) => n.id === id)!];
    if (tool.kind === "pipe") {
      // Start with the drawn length; L is edited separately because the drawing is schematic.
      const L = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z)));
      const label = nextLabel("", system.pipes.map((p) => p.label));
      const pipe = { id: uid(), label, a: a.id, b: b.id, L, D: 0.1, roughness: 0.045e-3, minorLosses: [] };
      set({
        system: { ...system, pipes: [...system.pipes, pipe] },
        selection: { kind: "pipes", id: pipe.id },
        tool: null,
        message: null,
        presetId: null,
      });
    } else {
      const label = nextLabel("P", system.pumps.map((p) => p.label));
      const pump = { id: uid(), label, a: a.id, b: b.id, H0: 30, Qmax: 0.05, speed: 1, Qbep: 0.03, etaMax: 0.75 };
      set({
        system: { ...system, pumps: [...system.pumps, pump] },
        selection: { kind: "pumps", id: pump.id },
        tool: null,
        message: null,
        presetId: null,
      });
    }
  },

  update: (kind, id, patch) => {
    const { system } = get();
    const items = system[kind] as PipeItem<typeof kind>[];
    set({
      system: { ...system, [kind]: items.map((it) => (it.id === id ? { ...it, ...patch } : it)) },
      presetId: null,
    });
  },

  move: (id, x, z) => get().update("nodes", id, { x, z }),

  remove: (kind, id) => {
    const { system, selection } = get();
    const touches = (l: { a: Id; b: Id }) => l.a === id || l.b === id;
    set({
      system: {
        ...system,
        nodes: system.nodes.filter((n) => n.id !== id),
        pipes: system.pipes.filter((p) => p.id !== id && !touches(p)),
        pumps: system.pumps.filter((p) => p.id !== id && !touches(p)),
      },
      selection: selection?.id === id ? null : selection,
      presetId: null,
    });
  },

  loadPreset: (id) => {
    const preset = pipePresets.find((p) => p.id === id);
    if (preset) set({ system: preset.system, presetId: preset.id, selection: null, tool: null, message: null });
  },
  loadSystem: (system) => set({ system, presetId: null, selection: null, tool: null, message: null }),
}));

const results = new WeakMap<PipeSystem, PipeResult>();
const curves = new WeakMap<PipeSystem, Map<Id, ReturnType<typeof systemCurve>>>();

/** Network solution, computed once per system object. */
export function analyzePipes(system: PipeSystem): PipeResult {
  let r = results.get(system);
  if (!r) {
    r = solvePipeSystem(system);
    results.set(system, r);
  }
  return r;
}

/** System curve for one pump, computed once per system object. */
export function pumpSystemCurve(system: PipeSystem, pumpId: Id) {
  let byPump = curves.get(system);
  if (!byPump) curves.set(system, (byPump = new Map()));
  if (!byPump.has(pumpId)) byPump.set(pumpId, systemCurve(system, pumpId));
  return byPump.get(pumpId)!;
}

export const usePipeAnalysis = () => analyzePipes(usePipeStore((s) => s.system));
