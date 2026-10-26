// Synthetic turbulence for the dye: a sum of random Fourier modes ("kinematic simulation").
// Every mode's amplitude is perpendicular to its wavevector, so the field is divergence-free,
// and nearby dye particles move together in eddies instead of scattering independently.
// Lengths are in pipe radii and time in convective units (R/V); the field has unit rms per
// component on average, and the caller scales it by the turbulence intensity.

type Vec = [number, number, number];

export interface EddyMode {
  k: Vec; // wavevector
  a: Vec; // cosine amplitude, ⟂ k
  b: Vec; // sine amplitude, ⟂ k
  w: number; // angular frequency
}

/** Small seeded generator (mulberry32), so the same seed gives the same eddies. */
export function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dot = (p: Vec, q: Vec) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];

function unitVector(rand: () => number): Vec {
  const z = 2 * rand() - 1;
  const phi = 2 * Math.PI * rand();
  const s = Math.sqrt(1 - z * z);
  return [s * Math.cos(phi), s * Math.sin(phi), z];
}

/** A random unit vector perpendicular to the unit vector n. */
function perpendicular(n: Vec, rand: () => number): Vec {
  for (;;) {
    const v = unitVector(rand);
    const d = dot(v, n);
    const p: Vec = [v[0] - d * n[0], v[1] - d * n[1], v[2] - d * n[2]];
    const len = Math.hypot(...p);
    if (len > 0.1) return [p[0] / len, p[1] / len, p[2] / len];
  }
}

/**
 * Modes log-spaced from k = 1 (eddies the size of the pipe) to k = 12, with energy following
 * a von Kármán spectrum E(k) ∝ k⁴/(1 + k²)^(17/6). Normalised so that ⟨|u|²⟩ = 3.
 */
export function makeEddyField(seed: number, count = 32, kMin = 1, kMax = 12): EddyMode[] {
  const rand = seededRandom(seed);
  const modes: EddyMode[] = [];
  for (let i = 0; i < count; i++) {
    const k = kMin * (kMax / kMin) ** ((i + 0.5) / count);
    const dk = (k * Math.log(kMax / kMin)) / count;
    const amp = Math.sqrt((k ** 4 / (1 + k * k) ** (17 / 6)) * dk);
    const n = unitVector(rand);
    const [a, b] = [perpendicular(n, rand), perpendicular(n, rand)];
    modes.push({
      k: [n[0] * k, n[1] * k, n[2] * k],
      a: [a[0] * amp, a[1] * amp, a[2] * amp],
      b: [b[0] * amp, b[1] * amp, b[2] * amp],
      w: 0.5 * k ** (2 / 3), // small eddies turn over faster
    });
  }
  // Each mode adds (|a|² + |b|²)/2 to the mean of |u|².
  const energy = modes.reduce((e, m) => e + (dot(m.a, m.a) + dot(m.b, m.b)) / 2, 0);
  const scale = Math.sqrt(3 / energy);
  for (const m of modes) for (let j = 0; j < 3; j++) [m.a[j], m.b[j]] = [m.a[j] * scale, m.b[j] * scale];
  return modes;
}

/** Velocity of the eddy field at (x, y, z) and time t, written into `out`. */
export function eddyVelocity(field: EddyMode[], x: number, y: number, z: number, t: number, out: Vec = [0, 0, 0]): Vec {
  out[0] = out[1] = out[2] = 0;
  for (const m of field) {
    const phase = m.k[0] * x + m.k[1] * y + m.k[2] * z + m.w * t;
    const [c, s] = [Math.cos(phase), Math.sin(phase)];
    out[0] += m.a[0] * c + m.b[0] * s;
    out[1] += m.a[1] * c + m.b[1] * s;
    out[2] += m.a[2] * c + m.b[2] * s;
  }
  return out;
}
