// SI units, per unit mass: Pa, K, m³/kg, J/kg, J/(kg·K).
// A cycle is a start state plus an ordered chain of processes that must return to it.

export type Id = string;

export type Fluid =
  | { kind: "ideal-gas"; name: string; cp: number; R: number } // air: cp = 1004.5, R = 287 → k = 1.4
  | { kind: "steam" }; // IAPWS-IF97

export type ProcessKind = "isentropic" | "isobaric" | "isochoric" | "isothermal" | "throttle";

/** Where a process ends: exactly one target. */
export type Target =
  | { kind: "pressure"; p: number }
  | { kind: "pressureRatio"; r: number } // p_end / p_start
  | { kind: "volumeRatio"; r: number } // v_end / v_start: 1/8 for a compression ratio of 8, 2 for a cut-off ratio of 2
  | { kind: "temperature"; T: number }
  | { kind: "heat"; q: number } // J/kg added (negative = rejected)
  | { kind: "quality"; x: number } // steam only, e.g. condense to x = 0
  | { kind: "match"; property: "p" | "v" | "T"; state: number } // e.g. expand back to v₁ (states numbered from 1)
  | { kind: "close" }; // back to state 1 (last process only)

export type Device = "compressor" | "pump" | "turbine" | "piston" | "combustor" | "boiler" | "heater" | "cooler" | "condenser" | "valve";

export interface Process {
  id: Id;
  label: string; // "Compression"
  device: Device;
  kind: ProcessKind;
  target: Target;
  efficiency?: number; // isentropic efficiency of a compressor, pump or turbine, 0–1
}

export interface CycleSystem {
  mode: "piston" | "flow"; // closed piston-cylinder (w = ∫p dv) or steady-flow devices (w = −Δh)
  fluid: Fluid;
  start: { p: number; T: number } | { p: number; x: number }; // state 1
  processes: Process[]; // run in order from state 1; the cycle must close
}
