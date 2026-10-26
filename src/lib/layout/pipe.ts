import type { Id, PipeNode, PipeSystem } from "@/types/pipe";

// Drawing geometry for the pipe profile (x across, z up, both in metres) and the 3D view.

export interface Pt {
  x: number;
  z: number;
}

/** Visual depth of a reservoir tank below its free surface, m. */
export const tankDepth = (sys: PipeSystem) => {
  const zs = sys.nodes.map((n) => n.z);
  const span = zs.length ? Math.max(...zs) - Math.min(...zs) : 0;
  return Math.min(6, Math.max(2, 0.08 * (span + 10)));
};

/** Where pipes attach: near the bottom of a tank, at the node itself otherwise. */
export const anchor = (node: PipeNode, depth: number): Pt =>
  node.kind === "reservoir" ? { x: node.x, z: node.z - depth * 0.8 } : { x: node.x, z: node.z };

export interface LinkCurve {
  id: Id;
  kind: "pipes" | "pumps";
  p: Pt;
  q: Pt;
  c: Pt; // quadratic control point; equals the midpoint for a straight link
  mid: Pt; // point at t = 0.5
}

/** Links between the same two nodes are bowed apart so parallel pipes stay visible. */
export function linkCurves(sys: PipeSystem): LinkCurve[] {
  const depth = tankDepth(sys);
  const node = new Map(sys.nodes.map((n) => [n.id, n]));
  const links = [
    ...sys.pipes.map((l) => ({ ...l, kind: "pipes" as const })),
    ...sys.pumps.map((l) => ({ ...l, kind: "pumps" as const })),
  ].filter((l) => node.has(l.a) && node.has(l.b));
  const key = (l: { a: Id; b: Id }) => [l.a, l.b].sort().join("|");
  const groups = new Map<string, Id[]>();
  for (const l of links) groups.set(key(l), [...(groups.get(key(l)) ?? []), l.id]);

  return links.map((l) => {
    const p = anchor(node.get(l.a)!, depth);
    const q = anchor(node.get(l.b)!, depth);
    const group = groups.get(key(l))!;
    // Bow direction is fixed by the sorted node order, so a→b and b→a links bow the same way.
    const flip = [l.a, l.b].sort()[0] === l.a ? 1 : -1;
    const lane = (group.indexOf(l.id) - (group.length - 1) / 2) * flip;
    const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const n = { x: -(q.z - p.z) / len, z: (q.x - p.x) / len };
    const bow = lane * 0.35 * len;
    const c = { x: (p.x + q.x) / 2 + n.x * bow, z: (p.z + q.z) / 2 + n.z * bow };
    return { id: l.id, kind: l.kind, p, q, c, mid: pointOn({ p, q, c }, 0.5) };
  });
}

export function pointOn({ p, q, c }: { p: Pt; q: Pt; c: Pt }, t: number): Pt {
  const u = 1 - t;
  return { x: u * u * p.x + 2 * u * t * c.x + t * t * q.x, z: u * u * p.z + 2 * u * t * c.z + t * t * q.z };
}

/** Velocity colour for the 3D view: one-hue sequential blue ramp, light (slow) → dark (fast). */
export function velocityColour(t: number) {
  const ramp = ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"];
  const i = Math.min(ramp.length - 1, Math.max(0, Math.round(t * (ramp.length - 1))));
  return ramp[i];
}
