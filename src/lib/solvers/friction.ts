// Darcy friction factor for flow in a circular pipe.

export const G = 9.81; // m/s²

export type FlowRegime = "laminar" | "transitional" | "turbulent";

export const RE_LAMINAR = 2000;
export const RE_TURBULENT = 4000;

export const reynolds = (rho: number, V: number, D: number, mu: number) => (rho * Math.abs(V) * D) / mu;

/** Solves Colebrook–White, 1/√f = −2 log10(ε/3.7D + 2.51/(Re √f)), by fixed-point iteration. */
export function colebrook(Re: number, relRoughness: number) {
  // Haaland's explicit formula is within ~2% and makes a good starting point.
  let x = -1.8 * Math.log10((relRoughness / 3.7) ** 1.11 + 6.9 / Re); // x = 1/√f
  for (let i = 0; i < 50; i++) {
    const next = -2 * Math.log10(relRoughness / 3.7 + (2.51 * x) / Re);
    if (Math.abs(next - x) < 1e-14 * Math.abs(x)) {
      x = next;
      break;
    }
    x = next;
  }
  return 1 / (x * x);
}

export const haaland = (Re: number, relRoughness: number) =>
  1 / (-1.8 * Math.log10((relRoughness / 3.7) ** 1.11 + 6.9 / Re)) ** 2;

/**
 * Laminar 64/Re below Re = 2000 and Colebrook above 4000. In between the flow is unstable;
 * f is blended linearly in Re so the solver sees a continuous curve, and the regime is flagged.
 */
export function frictionFactor(Re: number, relRoughness: number): { f: number; regime: FlowRegime } {
  if (Re < RE_LAMINAR) return { f: 64 / Re, regime: "laminar" };
  if (Re > RE_TURBULENT) return { f: colebrook(Re, relRoughness), regime: "turbulent" };
  const t = (Re - RE_LAMINAR) / (RE_TURBULENT - RE_LAMINAR);
  return { f: (1 - t) * (64 / Re) + t * colebrook(Re, relRoughness), regime: "transitional" };
}
