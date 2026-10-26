// Water and steam properties from IAPWS-IF97 (industrial formulation, 1997):
// region 1 (compressed liquid), region 2 (vapour) and region 4 (saturation line).
// Public functions take and return SI: Pa, K, m³/kg, J/kg, J/(kg·K).
// Not covered: region 3 (near-critical, p > 16.53 MPa between 623 and 863 K) and region 5 (T > 1073 K).

const R = 461.526; // J/(kg·K)

export const P_MIN = 611.213; // Pa, triple point
export const P_MAX_SUPPORTED = 16.529e6; // Pa: above this the cycle can enter region 3
export const T_MIN = 273.15;
export const T_MAX = 1073.15;
export const CRITICAL = { T: 647.096, p: 22.064e6, v: 1 / 322, s: 4412.1, h: 2087.5e3 };

// ── Region 4: saturation line ────────────────────────────────────────────────
const n4 = [
  0.11670521452767e4, -0.72421316703206e6, -0.17073846940092e2, 0.12020824702470e5, -0.32325550322333e7,
  0.14915108613530e2, -0.48232657361591e4, 0.40511340542057e6, -0.23855557567849, 0.65017534844798e3,
];

/** Saturation pressure at T (273.15 K ≤ T ≤ 647.096 K), Pa. */
export function psat(T: number) {
  const th = T + n4[8] / (T - n4[9]);
  const A = th * th + n4[0] * th + n4[1];
  const B = n4[2] * th * th + n4[3] * th + n4[4];
  const C = n4[5] * th * th + n4[6] * th + n4[7];
  return (2 * C / (-B + Math.sqrt(B * B - 4 * A * C))) ** 4 * 1e6;
}

/** Saturation temperature at p (611.213 Pa ≤ p ≤ 22.064 MPa), K. */
export function Tsat(p: number) {
  const beta = (p / 1e6) ** 0.25;
  const E = beta * beta + n4[2] * beta + n4[5];
  const F = n4[0] * beta * beta + n4[3] * beta + n4[6];
  const G = n4[1] * beta * beta + n4[4] * beta + n4[7];
  const D = (2 * G) / (-F - Math.sqrt(F * F - 4 * E * G));
  return (n4[9] + D - Math.sqrt((n4[9] + D) ** 2 - 4 * (n4[8] + n4[9] * D))) / 2;
}

// ── Boundary between regions 2 and 3 ─────────────────────────────────────────
const nB23 = [0.34805185628969e3, -0.11671859879975e1, 0.10192970039326e-2, 0.57254459862746e3, 0.13918839778870e2];
export const pB23 = (T: number) => (nB23[0] + nB23[1] * T + nB23[2] * T * T) * 1e6;

// ── Region 1: compressed liquid ──────────────────────────────────────────────
// prettier-ignore
const r1: [number, number, number][] = [
  [0, -2, 0.14632971213167], [0, -1, -0.84548187169114], [0, 0, -0.37563603672040e1], [0, 1, 0.33855169168385e1],
  [0, 2, -0.95791963387872], [0, 3, 0.15772038513228], [0, 4, -0.16616417199501e-1], [0, 5, 0.81214629983568e-3],
  [1, -9, 0.28319080123804e-3], [1, -7, -0.60706301565874e-3], [1, -1, -0.18990068218419e-1], [1, 0, -0.32529748770505e-1],
  [1, 1, -0.21841717175414e-1], [1, 3, -0.52838357969930e-4], [2, -3, -0.47184321073267e-3], [2, 0, -0.30001780793026e-3],
  [2, 1, 0.47661393906987e-4], [2, 3, -0.44141845330846e-5], [2, 17, -0.72694996297594e-15], [3, -4, -0.31679644845054e-4],
  [3, 0, -0.28270797985312e-5], [3, 6, -0.85205128120103e-9], [4, -5, -0.22425281908000e-5], [4, -2, -0.65171222895601e-6],
  [4, 10, -0.14341729937924e-12], [5, -8, -0.40516996860117e-6], [8, -11, -0.12734301741641e-8], [8, -6, -0.17424871230634e-9],
  [21, -29, -0.68762131295531e-18], [23, -31, 0.14478307828521e-19], [29, -38, 0.26335781662795e-22], [30, -39, -0.11947622640071e-22],
  [31, -40, 0.18228094581404e-23], [32, -41, -0.93537087292458e-25],
];

function region1(p: number, T: number) {
  const pi = p / 16.53e6;
  const tau = 1386 / T;
  let g = 0;
  let gp = 0;
  let gt = 0;
  for (const [I, J, n] of r1) {
    const a = 7.1 - pi;
    const b = tau - 1.222;
    g += n * a ** I * b ** J;
    gp -= n * I * a ** (I - 1) * b ** J;
    gt += n * a ** I * J * b ** (J - 1);
  }
  return { v: (R * T * pi * gp) / p, h: R * T * tau * gt, s: R * (tau * gt - g) };
}

// ── Region 2: vapour ─────────────────────────────────────────────────────────
// prettier-ignore
const r2ideal: [number, number][] = [
  [0, -0.96927686500217e1], [1, 0.10086655968018e2], [-5, -0.56087911283020e-2], [-4, 0.71452738081455e-1],
  [-3, -0.40710498223928], [-2, 0.14240819171444e1], [-1, -0.43839511319450e1], [2, -0.28408632460772], [3, 0.21268463753307e-1],
];
// prettier-ignore
const r2res: [number, number, number][] = [
  [1, 0, -0.17731742473213e-2], [1, 1, -0.17834862292358e-1], [1, 2, -0.45996013696365e-1], [1, 3, -0.57581259083432e-1],
  [1, 6, -0.50325278727930e-1], [2, 1, -0.33032641670203e-4], [2, 2, -0.18948987516315e-3], [2, 4, -0.39392777243355e-2],
  [2, 7, -0.43797295650573e-1], [2, 36, -0.26674547914087e-4], [3, 0, 0.20481737692309e-7], [3, 1, 0.43870667284435e-6],
  [3, 3, -0.32277677238570e-4], [3, 6, -0.15033924542148e-2], [3, 35, -0.40668253562649e-1], [4, 1, -0.78847309559367e-9],
  [4, 2, 0.12790717852285e-7], [4, 3, 0.48225372718507e-6], [5, 7, 0.22922076337661e-5], [6, 3, -0.16714766451061e-10],
  [6, 16, -0.21171472321355e-2], [6, 35, -0.23895741934104e2], [7, 0, -0.59059564324270e-17], [7, 11, -0.12621808899101e-5],
  [7, 25, -0.38946842435739e-1], [8, 8, 0.11256211360459e-10], [8, 36, -0.82311340897998e1], [9, 13, 0.19809712802088e-7],
  [10, 4, 0.10406965210174e-18], [10, 10, -0.10234747095929e-12], [10, 14, -0.10018179379511e-8], [16, 29, -0.80882908646985e-10],
  [16, 50, 0.10693031879409], [18, 57, -0.33662250574171], [20, 20, 0.89185845355421e-24], [20, 35, 0.30629316876232e-12],
  [20, 48, -0.42002467698208e-5], [21, 21, -0.59056029685639e-25], [22, 53, 0.37826947613457e-5], [23, 39, -0.12768608934681e-14],
  [24, 26, 0.73087610595061e-28], [24, 40, 0.55414715350778e-16], [24, 58, -0.94369707241210e-6],
];

function region2(p: number, T: number) {
  const pi = p / 1e6;
  const tau = 540 / T;
  let g0 = Math.log(pi);
  let g0t = 0;
  for (const [J, n] of r2ideal) {
    g0 += n * tau ** J;
    g0t += n * J * tau ** (J - 1);
  }
  let gr = 0;
  let grp = 0;
  let grt = 0;
  for (const [I, J, n] of r2res) {
    const b = tau - 0.5;
    gr += n * pi ** I * b ** J;
    grp += n * I * pi ** (I - 1) * b ** J;
    grt += n * pi ** I * J * b ** (J - 1);
  }
  return { v: (R * T * pi * (1 / pi + grp)) / p, h: R * T * tau * (g0t + grt), s: R * (tau * (g0t + grt) - (g0 + gr)) };
}

// ── States ───────────────────────────────────────────────────────────────────

export interface SteamState {
  p: number;
  T: number;
  v: number;
  h: number;
  u: number;
  s: number;
  x: number | null; // vapour quality inside the dome, null for a single phase
}

export class SteamRangeError extends Error {}

function check(p: number, T?: number) {
  if (p < P_MIN || p > P_MAX_SUPPORTED) {
    throw new SteamRangeError(`Steam pressure ${(p / 1e6).toPrecision(3)} MPa is outside 0.6 kPa – 16.5 MPa (near-critical region 3 is not supported yet).`);
  }
  if (T !== undefined && (T < T_MIN - 1e-9 || T > T_MAX + 1e-9)) {
    throw new SteamRangeError(`Steam temperature ${(T - 273.15).toPrecision(3)} °C is outside 0 – 800 °C.`);
  }
}

const withU = (p: number, T: number, x: number | null, r: { v: number; h: number; s: number }): SteamState => ({
  p,
  T,
  x,
  ...r,
  u: r.h - p * r.v,
});

/** Saturated liquid (x = 0) and vapour (x = 1) at pressure p. */
export function saturation(p: number) {
  check(p);
  const T = Tsat(p);
  return { T, liquid: region1(p, T), vapour: region2(p, T) };
}

/** Single-phase state at (p, T): compressed liquid below T_sat, superheated vapour above. */
export function steamPT(p: number, T: number): SteamState {
  check(p, T);
  const Ts = Tsat(p);
  if (T < Ts) return withU(p, T, null, region1(p, T));
  return withU(p, T, null, region2(p, T));
}

/** Two-phase mixture of quality x at pressure p. */
export function steamPX(p: number, x: number): SteamState {
  const sat = saturation(p);
  const mix = (f: number, g: number) => f + x * (g - f);
  return withU(p, sat.T, x, {
    v: mix(sat.liquid.v, sat.vapour.v),
    h: mix(sat.liquid.h, sat.vapour.h),
    s: mix(sat.liquid.s, sat.vapour.s),
  });
}

// Finds the state at pressure p where property `key` equals `target` (h and s both rise with T).
function steamPY(p: number, key: "h" | "s", target: number): SteamState {
  const sat = saturation(p);
  const [f, g] = [sat.liquid[key], sat.vapour[key]];
  if (target >= f && target <= g) return steamPX(p, (target - f) / (g - f));
  const liquid = target < f;
  let [lo, hi] = liquid ? [T_MIN, sat.T] : [sat.T, T_MAX];
  const at = (T: number) => (liquid ? region1(p, T) : region2(p, T))[key];
  if (liquid ? target < at(lo) : target > at(hi)) {
    throw new SteamRangeError(`No steam state at ${(p / 1e3).toPrecision(4)} kPa with that ${key === "h" ? "enthalpy" : "entropy"} between 0 and 800 °C.`);
  }
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid) < target) lo = mid;
    else hi = mid;
  }
  return steamPT(p, (lo + hi) / 2);
}

export const steamPH = (p: number, h: number) => steamPY(p, "h", h);
export const steamPS = (p: number, s: number) => steamPY(p, "s", s);
