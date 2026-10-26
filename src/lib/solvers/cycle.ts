import * as gas from "@/lib/properties/idealGas";
import { steamPH, steamPS, steamPT, steamPX } from "@/lib/properties/steamIF97";
import type { CycleSystem, Id, Process, Target } from "@/types/cycle";

// Runs a cycle's process chain: each state follows from the previous state, the process kind
// (the property held constant) and the process target. Then q and w per process, and the cycle's
// net work, efficiency, mean effective pressure (piston) or back-work ratio (flow).
// Signs: q is heat added to the fluid, w is work done by the fluid.

export interface CycleState {
  p: number;
  T: number;
  v: number;
  h: number;
  u: number;
  s: number;
  x: number | null; // steam quality inside the dome
}

export interface ProcessResult {
  id: Id;
  q: number;
  w: number;
  reversible: boolean; // false with an isentropic efficiency below 1, or a throttle
  ideal: CycleState | null; // the isentropic end state, when an efficiency applies
  path: CycleState[]; // sampled along the process, for the diagrams
}

export interface CycleSolution {
  ok: true;
  states: CycleState[]; // states[i] starts process i; the last process returns to states[0]
  processes: ProcessResult[];
  wNet: number;
  qIn: number;
  qOut: number; // ≤ 0
  efficiency: number;
  carnot: number; // 1 − T_min/T_max over the whole cycle
  Tmin: number;
  Tmax: number;
  mep: number | null; // mean effective pressure, piston cycles
  backWork: number | null; // compressor (or pump) work / turbine work, flow cycles
}

export type CycleResult = CycleSolution | { ok: false; message: string; process?: number };

class CycleError extends Error {}

// Property look-ups for the working fluid. Steam supports the flow processes of a Rankine cycle.
function propertiesFor(sys: CycleSystem) {
  const f = sys.fluid;
  if (f.kind === "ideal-gas") {
    return {
      PT: (p: number, T: number) => gas.gasPT(f, p, T),
      PS: (p: number, s: number) => gas.gasPS(f, p, s),
      PH: (p: number, h: number) => gas.gasPH(f, p, h),
      PV: (p: number, v: number) => gas.gasPV(f, p, v),
      VT: (v: number, T: number) => gas.gasVT(f, v, T),
      VS: (v: number, s: number) => gas.gasVS(f, v, s),
      VU: (v: number, u: number) => gas.gasVU(f, v, u),
      TS: (T: number, s: number) => gas.gasTS(f, T, s),
      PX: (): CycleState => {
        throw new CycleError("Quality only applies to steam.");
      },
    };
  }
  const unsupported = (what: string) => (): CycleState => {
    throw new CycleError(`${what} on steam is not supported in v1: use pressure, temperature, heat or quality targets.`);
  };
  return {
    PT: steamPT,
    PS: steamPS,
    PH: steamPH,
    PX: steamPX,
    PV: unsupported("A volume target"),
    VT: unsupported("A constant-volume or volume-ratio process"),
    VS: unsupported("A volume target"),
    VU: unsupported("A constant-volume process"),
    TS: unsupported("An isentropic process to a temperature"),
  };
}

const near = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(Math.abs(a), Math.abs(b), 1e-12);
const kPa = (p: number) => `${(p / 1e3).toPrecision(4)} kPa`;

/** The value a target asks for, with ratios and matches resolved against earlier states. */
function targetValue(t: Target, start: CycleState, states: CycleState[]) {
  switch (t.kind) {
    case "pressure":
      return { p: t.p };
    case "pressureRatio":
      return { p: start.p * t.r };
    case "volumeRatio":
      return { v: start.v * t.r };
    case "temperature":
      return { T: t.T };
    case "match": {
      const ref = states[t.state - 1];
      if (!ref) throw new CycleError(`State ${t.state} does not exist yet.`);
      return { [t.property]: ref[t.property] } as { p?: number; v?: number; T?: number };
    }
    default:
      return {};
  }
}

function endState(sys: CycleSystem, P: ReturnType<typeof propertiesFor>, proc: Process, start: CycleState, states: CycleState[]) {
  const t = proc.target;
  const first = states[0];
  const want = targetValue(t, start, states);
  const closeOn = (ok: boolean, what: string) => {
    if (!ok) throw new CycleError(`${proc.label} cannot return to state 1 at constant ${what}.`);
    return { end: first, ideal: null };
  };

  switch (proc.kind) {
    case "isentropic": {
      if (t.kind === "close") return closeOn(near(start.s, first.s), "entropy (s differs from s₁)");
      let ideal: CycleState;
      if (want.p !== undefined) ideal = P.PS(want.p, start.s);
      else if (want.v !== undefined) ideal = P.VS(want.v, start.s);
      else if (want.T !== undefined) ideal = P.TS(want.T, start.s);
      else throw new CycleError(`${proc.label}: an isentropic process needs a pressure, volume or temperature target.`);
      const eta = proc.efficiency ?? 1;
      if (eta >= 1 || sys.mode === "piston") return { end: ideal, ideal: null };
      if (want.p === undefined) throw new CycleError(`${proc.label}: an efficiency needs a pressure target.`);
      // Compressors and pumps need more work than ideal; turbines deliver less.
      const h = ideal.p > start.p ? start.h + (ideal.h - start.h) / eta : start.h - eta * (start.h - ideal.h);
      return { end: P.PH(ideal.p, h), ideal };
    }
    case "isobaric": {
      if (t.kind === "close") return closeOn(near(start.p, first.p), `pressure (${kPa(start.p)} ≠ p₁ = ${kPa(first.p)})`);
      if (t.kind === "heat") return { end: P.PH(start.p, start.h + t.q), ideal: null };
      if (t.kind === "quality") return { end: P.PX(start.p, t.x), ideal: null };
      if (want.T !== undefined) return { end: P.PT(start.p, want.T), ideal: null };
      if (want.v !== undefined) return { end: P.PV(start.p, want.v), ideal: null };
      throw new CycleError(`${proc.label}: pressure is fixed in a constant-pressure process; choose a temperature, heat or volume target.`);
    }
    case "isochoric": {
      if (sys.fluid.kind === "steam") throw new CycleError("Constant-volume processes on steam are not supported in v1.");
      if (t.kind === "close") return closeOn(near(start.v, first.v), "volume (v differs from v₁)");
      if (t.kind === "heat") return { end: P.VU(start.v, start.u + t.q), ideal: null };
      if (want.T !== undefined) return { end: P.VT(start.v, want.T), ideal: null };
      if (want.p !== undefined) return { end: P.PV(want.p, start.v), ideal: null };
      throw new CycleError(`${proc.label}: volume is fixed in a constant-volume process; choose a temperature, heat or pressure target.`);
    }
    case "isothermal": {
      if (sys.fluid.kind === "steam") throw new CycleError("Isothermal processes on steam are not supported in v1 (inside the dome use constant pressure).");
      if (t.kind === "close") return closeOn(near(start.T, first.T), "temperature (T differs from T₁)");
      if (t.kind === "heat") return { end: P.TS(start.T, start.s + t.q / start.T), ideal: null };
      if (want.p !== undefined) return { end: P.PT(want.p, start.T), ideal: null };
      if (want.v !== undefined) return { end: P.VT(want.v, start.T), ideal: null };
      throw new CycleError(`${proc.label}: temperature is fixed in an isothermal process; choose a pressure, volume or heat target.`);
    }
    case "throttle": {
      if (sys.mode === "piston") throw new CycleError("A throttle is a flow device; switch the cycle to flow mode.");
      if (t.kind === "close") return closeOn(near(start.h, first.h), "enthalpy (h differs from h₁)");
      if (want.p !== undefined) return { end: P.PH(want.p, start.h), ideal: null };
      throw new CycleError(`${proc.label}: a throttle needs a pressure target.`);
    }
  }
}

/** Heat in and work out for one process. Closed systems use Δu and ∫p dv; flow devices use Δh. */
function heatAndWork(sys: CycleSystem, proc: Process, a: CycleState, b: CycleState) {
  const piston = sys.mode === "piston";
  switch (proc.kind) {
    case "isentropic":
      return { q: 0, w: piston ? a.u - b.u : a.h - b.h };
    case "isobaric":
      return { q: b.h - a.h, w: piston ? a.p * (b.v - a.v) : 0 };
    case "isochoric":
      return { q: b.u - a.u, w: 0 };
    case "isothermal": {
      const q = a.T * (b.s - a.s);
      return { q, w: piston ? q - (b.u - a.u) : q - (b.h - a.h) };
    }
    case "throttle":
      return { q: 0, w: 0 };
  }
}

const geometric = (a: number, b: number, t: number) => a * (b / a) ** t;
const lerpState = (a: CycleState, b: CycleState, t: number): CycleState => ({
  p: a.p + (b.p - a.p) * t,
  T: a.T + (b.T - a.T) * t,
  v: a.v + (b.v - a.v) * t,
  h: a.h + (b.h - a.h) * t,
  u: a.u + (b.u - a.u) * t,
  s: a.s + (b.s - a.s) * t,
  x: null,
});

/** States along a process. Irreversible processes have no defined path: a straight line is drawn. */
function samplePath(P: ReturnType<typeof propertiesFor>, proc: Process, a: CycleState, b: CycleState, reversible: boolean, n = 40) {
  const ts = Array.from({ length: n + 1 }, (_, i) => i / n);
  if (!reversible) return ts.map((t) => lerpState(a, b, t));
  switch (proc.kind) {
    case "isentropic":
      return ts.map((t) => (t === 1 ? b : P.PS(geometric(a.p, b.p, t), a.s)));
    case "isobaric":
      return ts.map((t) => (t === 1 ? b : P.PH(a.p, a.h + (b.h - a.h) * t)));
    case "isochoric":
      return ts.map((t) => (t === 1 ? b : P.VT(a.v, a.T + (b.T - a.T) * t)));
    case "isothermal":
      return ts.map((t) => (t === 1 ? b : P.VT(geometric(a.v, b.v, t), a.T)));
    case "throttle":
      return ts.map((t) => lerpState(a, b, t));
  }
}

export function solveCycle(sys: CycleSystem): CycleResult {
  if (sys.processes.length < 2) return { ok: false, message: "A cycle needs at least two processes." };
  const P = propertiesFor(sys);
  let index = -1;
  try {
    const first = "T" in sys.start ? P.PT(sys.start.p, sys.start.T) : P.PX(sys.start.p, sys.start.x);
    const states: CycleState[] = [first];
    const processes: ProcessResult[] = [];

    for (index = 0; index < sys.processes.length; index++) {
      const proc = sys.processes[index];
      const last = index === sys.processes.length - 1;
      if (proc.target.kind === "close" && !last) throw new CycleError(`Only the last process can close the cycle (${proc.label}).`);
      const start = states[index];
      const { end, ideal } = endState(sys, P, proc, start, states);
      if (last && !(near(end.p, first.p) && near(end.T, first.T) && near(end.h, first.h))) {
        throw new CycleError(`The cycle does not return to state 1. Give the last process a "back to state 1" target.`);
      }
      const reversible = proc.kind !== "throttle" && !(ideal && (proc.efficiency ?? 1) < 1);
      processes.push({ id: proc.id, ...heatAndWork(sys, proc, start, end), reversible, ideal, path: samplePath(P, proc, start, end, reversible) });
      if (!last) states.push(end);
    }

    const wNet = processes.reduce((s, p) => s + p.w, 0);
    const qIn = processes.reduce((s, p) => s + Math.max(p.q, 0), 0);
    const qOut = processes.reduce((s, p) => s + Math.min(p.q, 0), 0);
    const temps = processes.flatMap((p) => p.path.map((st) => st.T));
    const [Tmin, Tmax] = [Math.min(...temps), Math.max(...temps)];
    const vs = states.map((s) => s.v);
    const wPos = processes.reduce((s, p) => s + Math.max(p.w, 0), 0);
    const wNeg = processes.reduce((s, p) => s - Math.min(p.w, 0), 0);
    return {
      ok: true,
      states,
      processes,
      wNet,
      qIn,
      qOut,
      efficiency: qIn > 0 ? wNet / qIn : 0,
      carnot: 1 - Tmin / Tmax,
      Tmin,
      Tmax,
      mep: sys.mode === "piston" ? wNet / (Math.max(...vs) - Math.min(...vs)) : null,
      backWork: sys.mode === "flow" && wPos > 0 ? wNeg / wPos : null,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, message, process: index >= 0 ? index : undefined };
  }
}
