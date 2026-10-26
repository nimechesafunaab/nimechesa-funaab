import { create } from "zustand";
import { contourLines, niceLevels, type Grid } from "@/lib/layout/contours";
import { kinematicsPresets } from "@/lib/presets/kinematics";
import { classifyKinematics, fieldProblem, isUnsteady, potentialGrid, rotationAt, stagnationPoints, strength } from "@/lib/solvers/kinematics";
import type { FlowClass } from "@/lib/solvers/flowTypes";
import type { ElementKind, FlowElement, Id, KinematicsSystem, Loop, Marker, MarkerKind } from "@/types/kinematics";
import type { ViewMode } from "@/types/ui";

export type KinCollection = "elements" | "loops" | "markers";
export type KinItem<K extends KinCollection> = KinematicsSystem[K][number];
export type KinSelection = { kind: KinCollection; id: Id } | null;
export type Layer = "streamlines" | "equipotentials" | "rotation" | "vectors" | "tracers" | "traces";

interface KinematicsState {
  system: KinematicsSystem;
  presetId: string | null;
  viewMode: ViewMode;
  selection: KinSelection;
  probe: { x: number; y: number }; // where the formulas and readouts are worked
  layers: Record<Layer, boolean>;
  psiSurface: boolean; // 3D: show ψ as a surface whose contours are the streamlines
  playing: boolean;
  timeScale: number;
  resetCount: number; // bumped to restart the clock and re-seed tracers
  timelineCount: number; // bumped to release a line of dye along every rake

  setViewMode: (mode: ViewMode) => void;
  select: (selection: KinSelection) => void;
  setProbe: (x: number, y: number) => void;
  setLayer: (layer: Layer, on: boolean) => void;
  setPsiSurface: (on: boolean) => void;
  setPlaying: (playing: boolean) => void;
  setTimeScale: (scale: number) => void;
  restart: () => void;
  releaseTimeline: () => void;
  setSystem: (patch: Partial<Pick<KinematicsSystem, "window" | "z" | "rho">>) => void;
  addElement: (kind: ElementKind) => void;
  addLoop: (shape: Loop["shape"]) => void;
  addMarker: (kind: MarkerKind) => void;
  update: <K extends KinCollection>(kind: K, id: Id, patch: Partial<KinItem<K>>) => void;
  remove: (kind: KinCollection, id: Id) => void;
  loadPreset: (id: string) => void;
  loadSystem: (system: KinematicsSystem) => void;
}

const uid = () => crypto.randomUUID();
const startPreset = kinematicsPresets[0];

/** A sensible first probe point: a cube, else the first marker, else just off the centre. */
function defaultProbe(sys: KinematicsSystem) {
  const m = sys.markers.find((k) => k.kind === "cube") ?? sys.markers[0];
  if (m) return { x: m.x, y: m.y };
  const w = sys.window;
  return { x: (w.x0 + w.x1) / 2 + 0.11 * (w.x1 - w.x0), y: (w.y0 + w.y1) / 2 + 0.13 * (w.y1 - w.y0) };
}

function newElement(kind: ElementKind, sys: KinematicsSystem): FlowElement {
  const w = sys.window;
  const [x, y] = [(w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2];
  const id = uid();
  switch (kind) {
    case "uniform":
      return { id, kind, U: 1, angle: 0 };
    case "source":
      return { id, kind, q: 4, x, y };
    case "vortex":
      return { id, kind, gamma: 6, core: 0, x, y };
    case "doublet":
      return { id, kind, mu: 2 * Math.PI, angle: 0, x, y }; // radius 1 in a unit stream
    case "forced":
      return { id, kind, omega: 0.5, x, y };
    case "shear":
      return { id, kind, k: 0.5 };
    case "custom":
      return { id, kind, field: { given: "psi", psi: "2xy" } };
  }
}

export const useKinematicsStore = create<KinematicsState>((set, get) => {
  const edit = (system: KinematicsSystem) => set({ system, presetId: null });
  const fresh = (system: KinematicsSystem, presetId: string | null) =>
    set({ system, presetId, selection: null, probe: defaultProbe(system), resetCount: get().resetCount + 1, playing: true });
  const add = <K extends KinCollection>(kind: K, item: KinItem<K>) => {
    const { system } = get();
    edit({ ...system, [kind]: [...system[kind], item] });
    set({ selection: { kind, id: item.id } });
  };
  return {
    system: startPreset.system,
    presetId: startPreset.id,
    viewMode: "2d",
    selection: null,
    probe: defaultProbe(startPreset.system),
    layers: { streamlines: true, equipotentials: true, rotation: false, vectors: false, tracers: true, traces: false },
    psiSurface: false,
    playing: true,
    timeScale: 1,
    resetCount: 0,
    timelineCount: 0,

    setViewMode: (viewMode) => set({ viewMode }),
    select: (selection) => set({ selection }),
    setProbe: (x, y) => set({ probe: { x, y } }),
    setLayer: (layer, on) => set({ layers: { ...get().layers, [layer]: on } }),
    setPsiSurface: (psiSurface) => set({ psiSurface }),
    setPlaying: (playing) => set({ playing }),
    setTimeScale: (timeScale) => set({ timeScale }),
    restart: () => set({ resetCount: get().resetCount + 1, playing: true }),
    releaseTimeline: () => set({ timelineCount: get().timelineCount + 1 }),
    setSystem: (patch) => edit({ ...get().system, ...patch }),

    addElement: (kind) => add("elements", newElement(kind, get().system)),
    addLoop: (shape) => {
      const w = get().system.window;
      const d = 0.25 * Math.min(w.x1 - w.x0, w.y1 - w.y0);
      add("loops", { id: uid(), shape, x: (w.x0 + w.x1) / 2, y: (w.y0 + w.y1) / 2, w: d, h: d });
    },
    addMarker: (kind) => {
      const w = get().system.window;
      const [W, H] = [w.x1 - w.x0, w.y1 - w.y0];
      const size = kind === "rake" ? 0.6 * H : 0.08 * Math.min(W, H) * (kind === "element" ? 1.5 : 1);
      const x = kind === "rake" ? w.x0 + 0.05 * W : w.x0 + 0.25 * W;
      const marker: Marker = { id: uid(), kind, x, y: (w.y0 + w.y1) / 2 + (kind === "wheel" ? -0.2 * H : kind === "element" ? 0.2 * H : 0), size };
      add("markers", marker);
    },

    update: (kind, id, patch) => {
      const { system } = get();
      const items = system[kind] as KinItem<typeof kind>[];
      edit({ ...system, [kind]: items.map((it) => (it.id === id ? { ...it, ...patch } : it)) });
    },

    remove: (kind, id) => {
      const { system, selection } = get();
      edit({ ...system, [kind]: (system[kind] as { id: Id }[]).filter((it) => it.id !== id) });
      if (selection?.id === id) set({ selection: null });
    },

    loadPreset: (id) => {
      const preset = kinematicsPresets.find((p) => p.id === id);
      if (preset) fresh(preset.system, preset.id);
    },
    loadSystem: (system) => fresh(system, null),
  };
});

/* ---------- Analysis: flow net, rotation map, stagnation points, classification ---------- */

export interface ContourSet {
  level: number;
  lines: [number, number][][];
}

export interface KinematicsAnalysis {
  problem: string | null;
  psi: { grid: Grid; contours: ContourSet[]; step: number } | null;
  phi: { grid: Grid; contours: ContourSet[]; step: number } | null;
  rotation: Grid; // ω_z on a coarse grid, for the colour map
  rotationMax: number;
  stagnation: { x: number; y: number }[];
  classes: FlowClass[];
}

const GRID = 150; // samples across the window for the flow net

/** Cells straddling a branch cut (θ in a source's ψ, or in a vortex's φ) are left out of the contours. */
function maxJump(sys: KinematicsSystem, which: "psi" | "phi", t: number) {
  const jumps = sys.elements.flatMap((el) => (which === "psi" && el.kind === "source" ? [Math.abs(el.q * strength(el, t))] : which === "phi" && el.kind === "vortex" ? [Math.abs(el.gamma * strength(el, t))] : []));
  return jumps.length ? 0.5 * Math.min(...jumps) : Infinity;
}

function netOf(sys: KinematicsSystem, which: "psi" | "phi", t: number, nx: number, ny: number) {
  const grid = potentialGrid(sys, which, t, nx, ny);
  if (!grid) return null;
  const { levels, step } = niceLevels(grid.values, which === "psi" ? 22 : 18);
  const jump = maxJump(sys, which, t);
  return { grid, step, contours: levels.map((level) => ({ level, lines: contourLines(grid, level, jump) })) };
}

export function computeKinematics(sys: KinematicsSystem, t: number): KinematicsAnalysis {
  const problem = fieldProblem(sys);
  const w = sys.window;
  const nx = GRID;
  const ny = Math.max(20, Math.round((GRID * (w.y1 - w.y0)) / (w.x1 - w.x0)));
  const rot = { nx: 90, ny: Math.max(12, Math.round((90 * (w.y1 - w.y0)) / (w.x1 - w.x0))) };
  const values = new Float64Array(rot.nx * rot.ny);
  let rotationMax = 0;
  for (let j = 0; j < rot.ny; j++)
    for (let i = 0; i < rot.nx; i++) {
      const v = rotationAt(sys, w.x0 + ((i + 0.5) / rot.nx) * (w.x1 - w.x0), w.y0 + ((j + 0.5) / rot.ny) * (w.y1 - w.y0), t);
      values[j * rot.nx + i] = v;
      if (Number.isFinite(v)) rotationMax = Math.max(rotationMax, Math.abs(v));
    }
  return {
    problem,
    psi: problem ? null : netOf(sys, "psi", t, nx, ny),
    phi: problem ? null : netOf(sys, "phi", t, nx, ny),
    rotation: { nx: rot.nx, ny: rot.ny, ...w, values },
    rotationMax,
    stagnation: problem || sys.elements.length === 0 ? [] : stagnationPoints(sys, t),
    classes: problem || sys.elements.length === 0 ? [] : classifyKinematics(sys, t),
  };
}

const cache = new WeakMap<KinematicsSystem, { t: number; result: KinematicsAnalysis }>();

/** Analysis for a system at time t; a steady flow is analysed once. */
export function analyzeKinematics(sys: KinematicsSystem, t: number): KinematicsAnalysis {
  const key = isUnsteady(sys) ? t : 0;
  const hit = cache.get(sys);
  if (hit && hit.t === key) return hit.result;
  const result = computeKinematics(sys, key);
  cache.set(sys, { t: key, result });
  return result;
}
