import { create } from "zustand";
import {
  advanceMean,
  axialVelocity,
  meterReading,
  pipeLength,
  solveFlowTypes,
  stationAt,
  turbulenceIntensity,
  volumePassed,
  volumeTo,
  type Station,
} from "@/lib/solvers/flowTypes";
import { eddyVelocity, makeEddyField } from "@/lib/solvers/turbulence";
import type { FlowTypesSystem, Id } from "@/types/flowTypes";
import { useFlowTypesStore } from "./flowTypesState";

// Dye particles and the clock of the Reynolds apparatus, advanced every animation frame. As with
// the vibration simulation, this live state is kept apart from the System, so saving, loading and
// editing only ever touch the model.

export const MAX_PARTICLES = 12000;
export const DYE_LINE_SOURCE = 255;
const DEAD = 254;

/** Particle buffers, written in place each frame and read directly by the 2D and 3D views. */
export const dye = {
  x: new Float32Array(MAX_PARTICLES), // m along the pipe
  y: new Float32Array(MAX_PARTICLES), // m, in the drawing plane
  z: new Float32Array(MAX_PARTICLES), // m, towards the viewer
  spread: new Float32Array(MAX_PARTICLES), // convective times spent in turbulent fluid: dye thins as it mixes
  src: new Uint8Array(MAX_PARTICLES).fill(DEAD), // injector index, DYE_LINE_SOURCE, or dead
  next: 0,
};
export const isAlive = (i: number) => dye.src[i] !== DEAD;

/** Paddle-wheel angles, rad, turned at the rotation ω. */
export const meterAngles = new Map<Id, number>();

interface DyeSimState {
  t: number; // simulated time, s
  tShown: number; // t, updated ten times a (real) second for readouts
}

export const useDyeSim = create<DyeSimState>(() => ({ t: 0, tShown: 0 }));

const owed = new Float64Array(8); // fractional particles each needle has still to release
let sinceShown = 0; // real seconds since tShown was last updated

function clear() {
  dye.src.fill(DEAD);
  dye.next = 0;
  owed.fill(0);
  meterAngles.clear();
  useDyeSim.setState({ t: 0, tShown: 0 });
}

useFlowTypesStore.subscribe((s, prev) => {
  if (s.resetCount !== prev.resetCount) clear();
  if (s.dyeLineCount !== prev.dyeLineCount) releaseLine(s.system, useDyeSim.getState().t);
});

function spawn(x: number, y: number, z: number, src: number) {
  const i = dye.next;
  [dye.x[i], dye.y[i], dye.z[i], dye.spread[i], dye.src[i]] = [x, y, z, 0, src];
  dye.next = (i + 1) % MAX_PARTICLES; // when full, the oldest dye is reused
}

/** A thin line of dye across the diameter at the first needle, like a hydrogen-bubble timeline. */
function releaseLine(sys: FlowTypesSystem, t: number) {
  const x = Math.max(sys.injectors[0]?.x ?? 0, 0.004 * pipeLength(sys));
  const R = stationAt(sys, x, t).R;
  const n = 320;
  for (let k = 0; k < n; k++) spawn(x + (Math.random() - 0.5) * 0.002 * R, (-0.97 + (1.94 * k) / (n - 1)) * R, (Math.random() - 0.5) * 0.05 * R, DYE_LINE_SOURCE);
}

// Mean flow at stations along the pipe, rebuilt each step so puffs and valve changes are seen.
const STATIONS = 240;
interface Table {
  L: number;
  st: Station[];
  vol: Float64Array; // pipe volume up to each station
}

function buildTable(sys: FlowTypesSystem, t: number): Table {
  const L = pipeLength(sys);
  const st: Station[] = [];
  const vol = new Float64Array(STATIONS);
  for (let j = 0; j < STATIONS; j++) {
    const x = (j / (STATIONS - 1)) * L;
    st.push(stationAt(sys, x, t));
    vol[j] = volumeTo(sys, x);
  }
  return { L, st, vol };
}

const at = (tb: Table, x: number) => tb.st[Math.min(STATIONS - 1, Math.max(0, Math.round((x / tb.L) * (STATIONS - 1))))];
function volumeAt(tb: Table, x: number) {
  const f = Math.min(Math.max((x / tb.L) * (STATIONS - 1), 0), STATIONS - 1.000001);
  const j = Math.floor(f);
  return tb.vol[j] + (tb.vol[j + 1] - tb.vol[j]) * (f - j);
}

const SPACING = 1 / 2400; // a needle's thread holds about 2400 particles over the pipe length
const NEEDLE = 0.15e-3; // needle bore radius, m
const DIFFUSIVITY = 1.5e-9; // m²/s: about molecular, so a laminar thread stays sharp but soft-edged
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;

function emit(sys: FlowTypesSystem, tb: Table, h: number) {
  sys.injectors.forEach((inj, i) => {
    const x = Math.min(Math.max(inj.x, 0), 0.999 * tb.L);
    const st = at(tb, x);
    const y = Math.max(-0.95, Math.min(0.95, inj.r)) * st.R;
    const u = axialVelocity(st, y);
    owed[i] = Math.min(owed[i] + (u * h) / (SPACING * tb.L), 400);
    for (; owed[i] >= 1; owed[i]--) {
      const [a, b] = [Math.random() * 2 * Math.PI, NEEDLE * Math.sqrt(Math.random())];
      spawn(x + Math.random() * u * h, y + b * Math.cos(a), b * Math.sin(a), i);
    }
  });
}

const field = makeEddyField(11, 16);
const eddy: [number, number, number] = [0, 0, 0];

function move(sys: FlowTypesSystem, tb: Table, t: number, h: number) {
  const D = sys.sections[0].dIn;
  const scale = ((Math.PI * D * D) / 4) * (D / 2); // A·R at the inlet: volume per radius of travel
  const passed = volumePassed(sys.flow, t);
  const tau = passed / scale; // convective time, R/V units
  const sigma = Math.sqrt(2 * DIFFUSIVITY * h);
  const station = (x: number) => at(tb, x);

  for (let i = 0; i < MAX_PARTICLES; i++) {
    if (dye.src[i] === DEAD) continue;
    let { x, y, z } = advanceMean({ x: dye.x[i], y: dye.y[i], z: dye.z[i] }, h, station);
    if (x >= tb.L) {
      dye.src[i] = DEAD; // out through the valve
      continue;
    }
    const st = at(tb, x);
    if (st.turbulent && st.V > 0) {
      // Eddies are frozen in the fluid and carried down the pipe with it (labelled by the volume
      // upstream), so neighbouring particles swirl together. They grow in from the inlet.
      const rr = Math.hypot(y, z) / st.R;
      const amp = turbulenceIntensity(st.Re) * st.V * (1 - Math.exp(-x / (5 * D))) * (1 - rr ** 6);
      eddyVelocity(field, (volumeAt(tb, x) - passed) / scale, y / st.R, z / st.R, tau, eddy);
      x += amp * eddy[0] * h;
      y += amp * eddy[1] * h;
      z += amp * eddy[2] * h;
      dye.spread[i] += (h * st.V) / st.R;
    }
    y += sigma * gauss();
    z += sigma * gauss();
    const wall = 0.96 * at(tb, x).R;
    const r = Math.hypot(y, z);
    if (r > wall) [y, z] = [(y * wall) / r, (z * wall) / r];
    [dye.x[i], dye.y[i], dye.z[i]] = [Math.max(x, 0), y, z];
  }
}

/** Advances the apparatus by one animation frame lasting `dtReal` seconds. */
export function tickDye(dtReal: number) {
  const { system, playing, timeScale } = useFlowTypesStore.getState();
  // The first frame's timestamp can precede the moment the loop started, giving dt < 0.
  if (!playing || !(dtReal > 0)) return;
  let { t } = useDyeSim.getState();
  if (!solveFlowTypes(system, t).ok) return;
  // One step per frame: the mean-flow step is a midpoint step, and an eddy moves a particle far
  // less than a radius in one frame, so substeps would cost time without changing the picture.
  const dt = Math.min(dtReal, 0.05) * timeScale; // a background tab can deliver one huge frame
  const tb = buildTable(system, t);
  emit(system, tb, dt);
  move(system, tb, t, dt);
  t += dt;
  for (const m of system.meters) meterAngles.set(m.id, (meterAngles.get(m.id) ?? 0) + meterReading(system, m, t).rotation * dt);

  sinceShown += dtReal;
  if (sinceShown >= 0.1) {
    sinceShown = 0;
    useDyeSim.setState({ t, tShown: t });
  } else useDyeSim.setState({ t });
}
