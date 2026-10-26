import type { Id, Vec2, VibrationSystem } from "@/types/vibration";

// Drawing geometry shared by the 2D and 3D views. Units are layout units (1 grid cell);
// a mass block is MASS_SIZE wide and sits centred on its `pos`.

export const MASS_SIZE = 1;

/** Mass i keeps categorical colour i (fixed order) in every view and in the time plot. */
export const seriesColor = (i: number) => `var(--series-${(i % 8) + 1})`;

const LANE_GAP = 0.4;

export interface LinkShape {
  id: Id;
  kind: "springs" | "dampers";
  label: string;
  value: number; // k or c
  p: Vec2; // current end points
  q: Vec2;
  restLength: number;
  lane: number; // offset from the node centre line
}

export interface AnchorShape {
  id: Id;
  pos: Vec2;
  top: number;
  bottom: number;
  facing: 1 | -1; // +1: links leave to the right, so hatching goes on the left
}

/** Centre of every node: masses are shifted by display[i] · gain along x. */
export function nodeCentres(sys: VibrationSystem, display: number[], gain: number): Map<Id, Vec2> {
  const centres = new Map<Id, Vec2>();
  sys.masses.forEach((m, i) => centres.set(m.id, { x: m.pos.x + (display[i] ?? 0) * gain, y: m.pos.y }));
  sys.anchors.forEach((a) => centres.set(a.id, a.pos));
  return centres;
}

export function linkShapes(sys: VibrationSystem, centres: Map<Id, Vec2>): LinkShape[] {
  const rest = nodeCentres(sys, [], 0);
  const isMass = new Set(sys.masses.map((m) => m.id));
  const links = [
    ...sys.springs.map((s) => ({ id: s.id, kind: "springs" as const, label: s.label, value: s.k, a: s.a, b: s.b })),
    ...sys.dampers.map((d) => ({ id: d.id, kind: "dampers" as const, label: d.label, value: d.c, a: d.a, b: d.b })),
  ].filter((l) => centres.has(l.a) && centres.has(l.b));

  // Parallel links between the same two nodes are spread into lanes.
  const pairKey = (l: { a: Id; b: Id }) => [l.a, l.b].sort().join("|");
  const groups = new Map<string, Id[]>();
  for (const l of links) groups.set(pairKey(l), [...(groups.get(pairKey(l)) ?? []), l.id]);

  return links.map((l) => {
    const group = groups.get(pairKey(l))!;
    const lane = (group.indexOf(l.id) - (group.length - 1) / 2) * LANE_GAP;
    // A mass connects at the face pointing toward the other node (judged at rest so it never flips).
    const end = (n: Id, other: Id, at: Map<Id, Vec2>) => {
      const c = at.get(n)!;
      const side = rest.get(other)!.x >= rest.get(n)!.x ? 1 : -1;
      return { x: c.x + (isMass.has(n) ? (side * MASS_SIZE) / 2 : 0), y: c.y + lane };
    };
    const rp = end(l.a, l.b, rest);
    const rq = end(l.b, l.a, rest);
    return {
      id: l.id,
      kind: l.kind,
      label: l.label,
      value: l.value,
      p: end(l.a, l.b, centres),
      q: end(l.b, l.a, centres),
      restLength: Math.hypot(rq.x - rp.x, rq.y - rp.y),
      lane,
    };
  });
}

export function anchorShapes(sys: VibrationSystem, links: LinkShape[]): AnchorShape[] {
  const pos = nodeCentres(sys, [], 0);
  return sys.anchors.map((a) => {
    const attached = [...sys.springs, ...sys.dampers].filter((l) => l.a === a.id || l.b === a.id);
    const lanes = links.filter((l) => attached.some((at) => at.id === l.id)).map((l) => l.lane);
    const other = attached[0] ? pos.get(attached[0].a === a.id ? attached[0].b : attached[0].a) : undefined;
    return {
      id: a.id,
      pos: a.pos,
      top: a.pos.y + Math.min(-0.6, ...lanes.map((l) => l - 0.35)),
      bottom: a.pos.y + Math.max(0.6, ...lanes.map((l) => l + 0.35)),
      facing: other && other.x < a.pos.x ? -1 : 1,
    };
  });
}

/** Points of a zig-zag spring from p to q. */
export function springPoints(p: Vec2, q: Vec2, coils = 7, width = 0.17): Vec2[] {
  const L = Math.hypot(q.x - p.x, q.y - p.y) || 1e-6;
  const u = { x: (q.x - p.x) / L, y: (q.y - p.y) / L };
  const n = { x: -u.y, y: u.x };
  const lead = Math.min(0.25, L * 0.15);
  const at = (s: number, side = 0) => ({ x: p.x + u.x * s + n.x * side, y: p.y + u.y * s + n.y * side });
  const pts = [p, at(lead)];
  const zigs = coils * 2;
  for (let i = 0; i < zigs; i++) pts.push(at(lead + ((L - 2 * lead) * (i + 0.5)) / zigs, i % 2 ? -width : width));
  pts.push(at(L - lead), q);
  return pts;
}
