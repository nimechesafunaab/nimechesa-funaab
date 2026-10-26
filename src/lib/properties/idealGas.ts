// Ideal gas with constant specific heats (the "cold-air standard").
// h, u and s are measured from a reference state of 298.15 K and 101.325 kPa.

export interface IdealGas {
  cp: number; // J/(kg·K)
  R: number; // J/(kg·K)
}

export interface GasState {
  p: number;
  T: number;
  v: number;
  h: number;
  u: number;
  s: number;
  x: null;
}

const T0 = 298.15;
const P0 = 101325;

export const cv = (g: IdealGas) => g.cp - g.R;
export const kOf = (g: IdealGas) => g.cp / (g.cp - g.R);

export function gasPT(g: IdealGas, p: number, T: number): GasState {
  return {
    p,
    T,
    v: (g.R * T) / p,
    h: g.cp * (T - T0),
    u: cv(g) * (T - T0),
    s: g.cp * Math.log(T / T0) - g.R * Math.log(p / P0),
    x: null,
  };
}

export const gasPV = (g: IdealGas, p: number, v: number) => gasPT(g, p, (p * v) / g.R);
export const gasVT = (g: IdealGas, v: number, T: number) => gasPT(g, (g.R * T) / v, T);
export const gasPH = (g: IdealGas, p: number, h: number) => gasPT(g, p, T0 + h / g.cp);
export const gasVU = (g: IdealGas, v: number, u: number) => gasVT(g, v, T0 + u / cv(g));

/** Pressure at which the gas has entropy s at temperature T. */
export const gasTS = (g: IdealGas, T: number, s: number) => gasPT(g, P0 * Math.exp((g.cp * Math.log(T / T0) - s) / g.R), T);
/** Temperature at which the gas has entropy s at pressure p. */
export const gasPS = (g: IdealGas, p: number, s: number) => gasPT(g, p, T0 * Math.exp((s + g.R * Math.log(p / P0)) / g.cp));
/** State with entropy s and specific volume v. */
export function gasVS(g: IdealGas, v: number, s: number) {
  // s = cv ln(T/T0) + R ln(v/v0), with v0 = R·T0/P0.
  const v0 = (g.R * T0) / P0;
  return gasVT(g, v, T0 * Math.exp((s - g.R * Math.log(v / v0)) / cv(g)));
}
