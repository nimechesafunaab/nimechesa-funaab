// SI units throughout: kg, N/m, N·s/m, m, m/s, N, rad/s.
// Physics is 1-D: each mass has one DOF, displacement x along the horizontal axis,
// measured from static equilibrium. `pos` is drawing layout only and never enters the solver.

export type Id = string;
export type Vec2 = { x: number; y: number };

/** Fixed ground / wall, x ≡ 0. */
export interface Anchor {
  id: Id;
  pos: Vec2;
}

export interface Mass {
  id: Id;
  label: string; // "m1"
  m: number; // kg, > 0
  x0: number; // initial displacement, m
  v0: number; // initial velocity, m/s
  pos: Vec2;
}

export interface Spring {
  id: Id;
  label: string; // "k1"
  k: number; // N/m, ≥ 0
  a: Id; // mass or anchor id
  b: Id;
}

export interface Damper {
  id: Id;
  label: string; // "c1"
  c: number; // N·s/m, ≥ 0
  a: Id;
  b: Id;
}

/** F(t) = F0·sin(ω·t) applied to one mass. */
export interface HarmonicForce {
  id: Id;
  label: string; // "F1"
  massId: Id;
  F0: number; // N
  omega: number; // rad/s
}

export interface VibrationSystem {
  masses: Mass[];
  anchors: Anchor[];
  springs: Spring[];
  dampers: Damper[];
  forces: HarmonicForce[];
}
