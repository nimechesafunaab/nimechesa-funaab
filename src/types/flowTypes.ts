// A Reynolds apparatus: a head tank feeds a glass pipe through a bell-mouth, dye needles
// release dye into the flow and paddle wheels show local rotation. SI units throughout.
// x runs along the pipe from the inlet; r is measured from the axis.

export type Id = string;

export interface FlowFluid {
  name: string;
  rho: number; // kg/m³ (stagnation density in the tank, for a gas)
  mu: number; // Pa·s
  gas?: { k: number; R: number; T0: number }; // set for a gas: Mach number and ρAV = const
}

/** A straight (dIn = dOut) or tapered length of pipe. A jump between sections is a sudden change. */
export interface PipeSection {
  id: Id;
  length: number; // m
  dIn: number; // m
  dOut: number; // m
}

export type FlowSchedule =
  | { kind: "steady"; Q: number } // m³/s at the inlet
  | { kind: "ramp"; Q0: number; Q1: number; duration: number } // valve opened or closed at a steady rate, s
  | { kind: "pulsating"; Q: number; amplitude: number; period: number }; // Q(1 + a sin 2πt/T)

/** Dye needle. r is a signed fraction of the local radius, in the drawing plane. */
export interface Injector {
  id: Id;
  x: number;
  r: number;
}

/** Paddle wheel, which turns at the rotation ω (half the vorticity). r as for an injector. */
export interface Meter {
  id: Id;
  x: number;
  r: number;
}

export interface FlowTypesSystem {
  fluid: FlowFluid;
  sections: PipeSection[]; // in series from the bell-mouth inlet
  flow: FlowSchedule;
  injectors: Injector[];
  meters: Meter[];
}
