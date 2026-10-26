import { create } from "zustand";
import { vibrationPresets } from "@/lib/presets/vibration";
import { linkProblem } from "@/lib/schemas/vibration";
import {
  assemble,
  maxStep,
  modal,
  steadyStateAmplitude,
  type Matrices,
  type ModalResult,
} from "@/lib/solvers/vibration";
import type { ViewMode } from "@/types/ui";
import type { Id, Vec2, VibrationSystem } from "@/types/vibration";

export type Collection = keyof VibrationSystem;
export type Item<K extends Collection> = VibrationSystem[K][number];
export type Selection = { kind: Collection; id: Id } | null;
/** Pending "click to connect" action from the toolbar. */
export type Tool = { kind: "spring" | "damper" | "force"; from: Id | null } | null;
export type Playback = { kind: "response" } | { kind: "mode"; index: number };

interface VibrationState {
  system: VibrationSystem;
  presetId: string | null;
  viewMode: ViewMode;
  selection: Selection;
  tool: Tool;
  message: string | null;
  running: boolean;
  playback: Playback;
  timeScale: number; // simulated seconds per real second
  displayGain: number; // drawing units per metre of displacement
  resetCount: number; // incremented to restart the simulation from x0, v0

  setViewMode: (mode: ViewMode) => void;
  select: (selection: Selection) => void;
  startTool: (kind: NonNullable<Tool>["kind"]) => void;
  cancelTool: () => void;
  clickNode: (id: Id) => void;
  addMass: () => void;
  addAnchor: () => void;
  update: <K extends Collection>(kind: K, id: Id, patch: Partial<Item<K>>) => void;
  move: (kind: "masses" | "anchors", id: Id, pos: Vec2) => void;
  remove: (kind: Collection, id: Id) => void;
  loadPreset: (id: string) => void;
  loadSystem: (system: VibrationSystem) => void;
  setRunning: (running: boolean) => void;
  setPlayback: (playback: Playback) => void;
  setTimeScale: (timeScale: number) => void;
  setDisplayGain: (gain: number) => void;
  restart: () => void;
}

const uid = () => crypto.randomUUID();
const startPreset = vibrationPresets[0];

function nextLabel(prefix: string, labels: string[]) {
  const used = labels.map((l) => Number(/^[A-Za-z]+(\d+)$/.exec(l)?.[1] ?? 0));
  return `${prefix}${Math.max(0, ...used) + 1}`;
}

// New nodes go 3 units right of the rightmost node.
function nextPos(sys: VibrationSystem): Vec2 {
  const nodes = [...sys.masses, ...sys.anchors];
  if (nodes.length === 0) return { x: 0, y: 0 };
  const right = nodes.reduce((a, b) => (b.pos.x > a.pos.x ? b : a));
  return { x: right.pos.x + 3, y: right.pos.y };
}

export const useVibrationStore = create<VibrationState>((set, get) => ({
  system: startPreset.system,
  presetId: startPreset.id,
  viewMode: "2d",
  selection: null,
  tool: null,
  message: null,
  running: false,
  playback: { kind: "response" },
  timeScale: 1,
  displayGain: startPreset.displayGain,
  resetCount: 0,

  setViewMode: (viewMode) => set({ viewMode }),
  select: (selection) => set({ selection, message: null }),

  startTool: (kind) => {
    const { selection, system } = get();
    const selectedNode =
      selection && (selection.kind === "masses" || selection.kind === "anchors") ? selection.id : null;
    if (kind === "force" && selection?.kind === "masses") {
      addForce(selection.id);
      return;
    }
    if (kind === "force" && system.masses.length === 0) {
      set({ message: "Add a mass first." });
      return;
    }
    set({ tool: { kind, from: kind === "force" ? null : selectedNode }, message: null });
  },

  cancelTool: () => set({ tool: null, message: null }),

  clickNode: (id) => {
    const { tool, system } = get();
    const kind = system.masses.some((m) => m.id === id) ? "masses" : "anchors";
    if (!tool) {
      set({ selection: { kind, id }, message: null });
      return;
    }
    if (tool.kind === "force") {
      if (kind === "masses") addForce(id);
      else set({ message: "A force must act on a mass." });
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
    if (tool.kind === "spring") {
      const label = nextLabel("k", system.springs.map((s) => s.label));
      const spring = { id: uid(), label, k: 100, a: tool.from, b: id };
      set({
        system: { ...system, springs: [...system.springs, spring] },
        selection: { kind: "springs", id: spring.id },
        tool: null,
        message: null,
        presetId: null,
      });
    } else {
      const label = nextLabel("c", system.dampers.map((d) => d.label));
      const damper = { id: uid(), label, c: 2, a: tool.from, b: id };
      set({
        system: { ...system, dampers: [...system.dampers, damper] },
        selection: { kind: "dampers", id: damper.id },
        tool: null,
        message: null,
        presetId: null,
      });
    }
  },

  addMass: () => {
    const { system } = get();
    const label = nextLabel("m", system.masses.map((m) => m.label));
    const mass = { id: uid(), label, m: 1, x0: 0, v0: 0, pos: nextPos(system) };
    set({
      system: { ...system, masses: [...system.masses, mass] },
      selection: { kind: "masses", id: mass.id },
      tool: null,
      presetId: null,
    });
  },

  addAnchor: () => {
    const { system } = get();
    const anchor = { id: uid(), pos: nextPos(system) };
    set({
      system: { ...system, anchors: [...system.anchors, anchor] },
      selection: { kind: "anchors", id: anchor.id },
      tool: null,
      presetId: null,
    });
  },

  update: (kind, id, patch) => {
    const { system } = get();
    const items = system[kind] as Item<typeof kind>[];
    set({
      system: { ...system, [kind]: items.map((it) => (it.id === id ? { ...it, ...patch } : it)) },
      presetId: null,
    });
  },

  move: (kind, id, pos) => get().update(kind, id, { pos }),

  remove: (kind, id) => {
    const { system, selection } = get();
    const touches = (link: { a: Id; b: Id }) => link.a === id || link.b === id;
    const next: VibrationSystem = {
      masses: system.masses.filter((m) => m.id !== id),
      anchors: system.anchors.filter((a) => a.id !== id),
      springs: system.springs.filter((s) => s.id !== id && !touches(s)),
      dampers: system.dampers.filter((d) => d.id !== id && !touches(d)),
      forces: system.forces.filter((f) => f.id !== id && f.massId !== id),
    };
    const playback = get().playback;
    set({
      system: next,
      selection: selection?.id === id ? null : selection,
      presetId: null,
      // A removed mass can make the animated mode disappear.
      playback: kind === "masses" && playback.kind === "mode" ? { kind: "response" } : playback,
    });
  },

  loadPreset: (id) => {
    const preset = vibrationPresets.find((p) => p.id === id);
    if (!preset) return;
    set({
      system: preset.system,
      presetId: preset.id,
      displayGain: preset.displayGain,
      selection: null,
      tool: null,
      message: null,
      playback: { kind: "response" },
      resetCount: get().resetCount + 1,
    });
  },

  loadSystem: (system) =>
    set({
      system,
      presetId: null,
      selection: null,
      tool: null,
      message: null,
      playback: { kind: "response" },
      resetCount: get().resetCount + 1,
    }),

  setRunning: (running) => set({ running }),
  setPlayback: (playback) => set({ playback, running: true }),
  setTimeScale: (timeScale) => set({ timeScale }),
  setDisplayGain: (displayGain) => set({ displayGain }),
  restart: () => set({ resetCount: get().resetCount + 1, playback: { kind: "response" } }),
}));

function addForce(massId: Id) {
  const { system } = useVibrationStore.getState();
  const label = nextLabel("F", system.forces.map((f) => f.label));
  // Start the drive at the first natural frequency so resonance is one click away.
  const omega = Math.round(analyze(system).modal.modes.find((m) => m.omega > 0)?.omega ?? 5);
  const force = { id: uid(), label, massId, F0: 1, omega };
  useVibrationStore.setState({
    system: { ...system, forces: [...system.forces, force] },
    selection: { kind: "forces", id: force.id },
    tool: null,
    message: null,
    presetId: null,
  });
}

export interface Analysis {
  mats: Matrices;
  modal: ModalResult;
  hMax: number; // largest stable RK4 step, s
  amplitudes: number[][]; // steady-state |X| per force, per DOF
}

const cache = new WeakMap<VibrationSystem, Analysis>();

/** Solver results for a system, computed once per system object. */
export function analyze(system: VibrationSystem): Analysis {
  let a = cache.get(system);
  if (!a) {
    const mats = assemble(system);
    const result = modal(mats);
    a = {
      mats,
      modal: result,
      hMax: maxStep(mats, result, system.forces),
      amplitudes: system.forces.map((f) => steadyStateAmplitude(mats, f)),
    };
    cache.set(system, a);
  }
  return a;
}

export const useAnalysis = () => analyze(useVibrationStore((s) => s.system));
