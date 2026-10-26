// Two-dimensional ideal-flow kinematics, plus typed 3D fields. Units are consistent but
// unnamed ("units"), as in textbook kinematics problems. x to the right, y up.
// Sign convention (R.K. Bansal): u = −∂φ/∂x, v = −∂φ/∂y and u = −∂ψ/∂y, v = ∂ψ/∂x.

export type Id = string;
type At = { x: number; y: number };

export type CustomField =
  | { given: "psi"; psi: string } // ψ(x, y, t)
  | { given: "phi"; phi: string } // φ(x, y, z, t)
  | { given: "velocity"; u: string; v: string; w: string }; // u, v, w (x, y, z, t)

/** Optional pulse: strength × (1 + amplitude·sin 2πt/period), which makes the flow unsteady. */
export interface Pulse {
  amplitude: number;
  period: number;
}

export type FlowElement = { id: Id; pulse?: Pulse } & (
  | { kind: "uniform"; U: number; angle: number } // angle in degrees from +x
  | ({ kind: "source"; q: number } & At) // volume per second per unit depth; q < 0 is a sink
  | ({ kind: "vortex"; gamma: number; core: number } & At) // Γ > 0 anticlockwise; core 0 = free vortex, > 0 = Rankine
  | ({ kind: "doublet"; mu: number; angle: number } & At) // with a uniform flow at the same angle it makes a cylinder
  | ({ kind: "forced"; omega: number } & At) // solid-body rotation at angular velocity ω
  | { kind: "shear"; k: number } // u = k·y
  | { kind: "custom"; field: CustomField }
);
export type ElementKind = FlowElement["kind"];

export interface Loop {
  id: Id;
  shape: "circle" | "rectangle";
  x: number; // centre
  y: number;
  w: number; // width (diameter for a circle)
  h: number;
}

export type MarkerKind = "element" | "wheel" | "rake" | "cube";

/** element: a dyed square of fluid · wheel: a floating paddle wheel · rake: dye injectors · cube: continuity control volume. */
export interface Marker {
  id: Id;
  kind: MarkerKind;
  x: number;
  y: number;
  size: number;
}

export interface KinematicsSystem {
  elements: FlowElement[]; // superposed
  loops: Loop[]; // circulation and net outflow
  markers: Marker[];
  window: { x0: number; x1: number; y0: number; y1: number };
  z: number; // plane in which a typed 3D field is drawn
  rho: number; // density, for lift ρUΓ and pressure
}
