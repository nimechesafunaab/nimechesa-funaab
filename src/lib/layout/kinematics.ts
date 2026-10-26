import type { ElementKind, FlowElement, KinematicsSystem, Marker } from "@/types/kinematics";

// Drawing helpers for the flow table, shared by the 2D and 3D views. Coordinates are flow
// units (x right, y up); the 2D view maps them to pixels with one scale for both axes.

export interface View {
  scale: number; // px per unit
  ox: number; // px of x = 0
  oy: number; // px of y = 0
  width: number;
  height: number;
}

/** Fit the window into width × height px, centred, with equal scales. */
export function fitView(w: KinematicsSystem["window"], width: number, height: number): View {
  const scale = Math.min(width / (w.x1 - w.x0), height / (w.y1 - w.y0));
  const [cx, cy] = [(w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2];
  return { scale, ox: width / 2 - cx * scale, oy: height / 2 + cy * scale, width, height };
}

export const toPx = (v: View, x: number, y: number): [number, number] => [v.ox + x * v.scale, v.oy - y * v.scale];
export const fromPx = (v: View, px: number, py: number): [number, number] => [(px - v.ox) / v.scale, (v.oy - py) / v.scale];

export const elementNames: Record<ElementKind, string> = {
  uniform: "Uniform flow",
  source: "Source / sink",
  vortex: "Vortex",
  doublet: "Doublet",
  forced: "Forced vortex",
  shear: "Shear flow",
  custom: "Typed field",
};

/** A cylinder appears where a doublet sits in a uniform stream along its axis: a = √(μ/2πU). */
export function cylinders(sys: KinematicsSystem): { id: string; x: number; y: number; a: number; spin: number }[] {
  const out: { id: string; x: number; y: number; a: number; spin: number }[] = [];
  for (const d of sys.elements) {
    if (d.kind !== "doublet" || d.mu <= 0) continue;
    const stream = sys.elements.find((u) => u.kind === "uniform" && u.U > 0 && (((u.angle - d.angle) % 360) + 360) % 360 < 1e-9);
    if (!stream || stream.kind !== "uniform") continue;
    const vortex = sys.elements.find((v) => v.kind === "vortex" && Math.hypot(v.x - d.x, v.y - d.y) < 1e-9);
    out.push({ id: d.id, x: d.x, y: d.y, a: Math.sqrt(d.mu / (2 * Math.PI * stream.U)), spin: vortex?.kind === "vortex" ? vortex.gamma : 0 });
  }
  return out;
}

export const insideBody = (sys: KinematicsSystem, x: number, y: number) => cylinders(sys).some((c) => Math.hypot(x - c.x, y - c.y) < c.a);

/** Injector positions of a dye rake: a vertical line of `n` needles, `size` long. */
export function rakePoints(m: Marker, n = 9): [number, number][] {
  return Array.from({ length: n }, (_, i) => [m.x, m.y - m.size / 2 + (m.size * i) / (n - 1)]);
}

/** Diverging tint of the dark water for rotation: anticlockwise red, clockwise blue, f in [−1, 1]. */
export function rotationColour(f: number): [number, number, number] {
  const a = Math.min(1, Math.abs(f)) ** 0.7;
  return f >= 0 ? [Math.round(11 + a * 120), Math.round(22 + a * 12), Math.round(34 + a * 8)] : [Math.round(11 + a * 8), Math.round(22 + a * 50), Math.round(34 + a * 120)];
}

// Fluorescent dyes glow on the dark tank: fluorescein green, rhodamine pink, then others.
export const RAKE_COLOURS = ["#5dff9b", "#ff5fa8", "#ffd34d", "#62c8ff", "#c58bff", "#ff9a52"];
export const TANK = "#0b1622"; // the water of the flow table, dark so tracers show as in a photograph
export const STREAMLINE = "#7fd6ff";
export const EQUIPOTENTIAL = "#ffb35c";

/** Short description of an element for lists. */
export function elementSummary(el: FlowElement): string {
  switch (el.kind) {
    case "uniform":
      return `U = ${el.U}, ${el.angle}°`;
    case "source":
      return el.q >= 0 ? `source q = ${el.q}` : `sink q = ${el.q}`;
    case "vortex":
      return `Γ = ${el.gamma}${el.core > 0 ? `, core ${el.core}` : ""}`;
    case "doublet":
      return `μ = ${Number(el.mu.toPrecision(4))}`;
    case "forced":
      return `ω = ${el.omega}`;
    case "shear":
      return `u = ${el.k}y`;
    case "custom":
      return el.field.given === "psi" ? `ψ = ${el.field.psi}` : el.field.given === "phi" ? `φ = ${el.field.phi}` : `V = (${el.field.u}, ${el.field.v}, ${el.field.w})`;
  }
}
