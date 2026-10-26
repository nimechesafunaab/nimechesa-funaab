import type { CycleSolution, CycleState } from "@/lib/solvers/cycle";
import type { CycleSystem, Process } from "@/types/cycle";

// Timing for the animated marker (and the 3D piston), shared by every cycle view.
// In a piston engine constant-volume heat transfer is nearly instant, so it gets a short share.

export function processWeights(sys: CycleSystem) {
  return sys.processes.map((p) => (sys.mode === "piston" && p.kind === "isochoric" ? 0.25 : 1));
}

/** Where the cycle is at phase 0–1: which process, how far along it, and the state there. */
export function pointAt(sys: CycleSystem, sol: CycleSolution, phase: number): { index: number; t: number; state: CycleState } {
  const w = processWeights(sys);
  const total = w.reduce((a, b) => a + b, 0);
  let target = (((phase % 1) + 1) % 1) * total;
  let index = 0;
  while (index < w.length - 1 && target > w[index]) target -= w[index++];
  const t = Math.min(1, target / w[index]);
  const path = sol.processes[index].path;
  const f = t * (path.length - 1);
  const i = Math.min(path.length - 2, Math.floor(f));
  const [a, b] = [path[i], path[i + 1]];
  const mix = (key: "p" | "T" | "v" | "h" | "u" | "s") => a[key] + (b[key] - a[key]) * (f - i);
  return { index, t, state: { p: mix("p"), T: mix("T"), v: mix("v"), h: mix("h"), u: mix("u"), s: mix("s"), x: null } };
}

/** "1→2" style names: process i runs from state i+1 to state i+2, the last one back to 1. */
export const stateLabel = (sys: CycleSystem, i: number) => `${i + 1}→${i + 2 > sys.processes.length ? 1 : i + 2}`;

/** Heat direction decides a process's colour: red added, blue rejected, grey adiabatic. */
export function heatColour(q: number, qIn: number) {
  if (Math.abs(q) < 1e-6 * Math.max(qIn, 1)) return "var(--viz-muted)";
  return q > 0 ? "var(--series-8)" : "var(--series-1)";
}

/** A short description of what a process holds constant, for labels. */
export const kindName: Record<Process["kind"], string> = {
  isentropic: "isentropic (s = const)",
  isobaric: "constant pressure",
  isochoric: "constant volume",
  isothermal: "isothermal (T = const)",
  throttle: "throttle (h = const)",
};
