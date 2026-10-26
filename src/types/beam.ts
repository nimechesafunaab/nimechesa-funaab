import type { Section } from "./section";

// SI units: m, N, N·m, N/m, Pa, m⁴. x is measured from the left end of the beam.
// Inputs as drawn: loads positive DOWNWARD, applied moments positive COUNTER-CLOCKWISE.
// Results: V positive when it turns a segment clockwise, M positive sagging,
// deflection v positive upward (a sagging beam shows v < 0).

export type Id = string;

/** Pin and roller resist vertical force only (no axial load in v1); fixed also resists rotation. */
export type SupportKind = "pin" | "roller" | "fixed";

export interface Support {
  id: Id;
  label: string; // "A"
  kind: SupportKind;
  x: number;
}

export interface PointLoad {
  id: Id;
  label: string; // "P1"
  x: number;
  P: number; // N, + down
}

export interface MomentLoad {
  id: Id;
  label: string; // "M1"
  x: number;
  M: number; // N·m, + counter-clockwise
}

/** Linear from w1 at x1 to w2 at x2 (x1 < x2). Uniform: w1 = w2. Triangular: one end 0. */
export interface DistributedLoad {
  id: Id;
  label: string; // "w1"
  x1: number;
  x2: number;
  w1: number; // N/m, + down
  w2: number;
}

export interface BeamSystem {
  length: number; // m
  E: number; // Pa
  sigmaY: number; // Pa, yield strength, for the factor of safety
  section: Section; // uniform along the beam in v1
  supports: Support[];
  pointLoads: PointLoad[];
  moments: MomentLoad[];
  distributed: DistributedLoad[];
}
