// SI units: m, m³/s, Pa, kg/m³, Pa·s. Heads are in metres of the fluid.
// z is elevation above a datum. Flow in a link is positive from node a to node b.
// A node's head H is its total (energy) head; pressures are reported along the pipes.

export type Id = string;

export interface Fluid {
  name: string;
  rho: number; // kg/m³
  mu: number; // Pa·s
}

/** Tank or reservoir: free surface at z, so the head is fixed at H = z. */
export interface Reservoir {
  id: Id;
  label: string;
  kind: "reservoir";
  x: number; // drawing only
  z: number;
}

/** Free discharge to atmosphere at z (p = 0). The exit velocity head is added automatically. */
export interface Outlet {
  id: Id;
  label: string;
  kind: "outlet";
  x: number;
  z: number;
}

/** Pipe junction: head unknown, solved for. */
export interface Junction {
  id: Id;
  label: string;
  kind: "junction";
  x: number;
  z: number;
  demand: number; // m³/s drawn off here, + out
}

export type PipeNode = Reservoir | Outlet | Junction;

export interface MinorLoss {
  name: string; // "90° elbow", "gate valve"
  K: number;
}

export interface Pipe {
  id: Id;
  label: string; // "1"
  a: Id;
  b: Id;
  L: number; // m (independent of the drawing)
  D: number; // inner diameter, m
  roughness: number; // ε, m
  f?: number; // fixed friction factor, as in "assume f = 0.02" problems; otherwise Colebrook
  minorLosses: MinorLoss[];
}

/** Pump curve H = s²·H0·(1 − (Q / (s·Qmax))²), where s = speed / rated speed (affinity laws). */
export interface Pump {
  id: Id;
  label: string; // "P1"
  a: Id; // suction side
  b: Id; // discharge side
  H0: number; // shut-off head at rated speed, m
  Qmax: number; // flow at zero head at rated speed, m³/s
  speed: number; // 1 = rated
  Qbep: number; // best-efficiency flow at rated speed, m³/s
  etaMax: number; // efficiency at best efficiency, 0–1 (for the shaft-power readout)
}

export interface PipeSystem {
  fluid: Fluid;
  nodes: PipeNode[];
  pipes: Pipe[];
  pumps: Pump[];
}
