import { create } from "zustand";
import { insideBody, rakePoints } from "@/lib/layout/kinematics";
import { fieldProblem, rotationAt, velocity } from "@/lib/solvers/kinematics";
import type { Id, KinematicsSystem, Marker } from "@/types/kinematics";
import { useKinematicsStore } from "./kinematicsState";

// Everything that moves on the flow table, advanced every animation frame: tracer particles
// (drawn as long-exposure streaks), dye from the rakes, timelines, pathlines, the dyed fluid
// squares and the floating paddle wheels. Kept apart from the System, like the other sims.

export const MAX_TRACERS = 1100;
export const MAX_DYE = 9000;
export const TIMELINE = 255; // dye source id for a released timeline
const DEAD = 254;

export const tracers = {
  x: new Float32Array(MAX_TRACERS),
  y: new Float32Array(MAX_TRACERS),
  px: new Float32Array(MAX_TRACERS), // position one frame ago, for the streak
  py: new Float32Array(MAX_TRACERS),
  age: new Float32Array(MAX_TRACERS),
  life: new Float32Array(MAX_TRACERS),
  count: 0,
};

export const dye = {
  x: new Float32Array(MAX_DYE),
  y: new Float32Array(MAX_DYE),
  src: new Uint8Array(MAX_DYE).fill(DEAD), // rake index, TIMELINE, or dead
  next: 0,
};
export const dyeAlive = (i: number) => dye.src[i] !== DEAD;

/** Recent pathlines from each rake's centre: the path of one particle each. */
export const paths = new Map<Id, { pts: number[]; done: boolean }[]>();
/** Dyed fluid squares: a grid of (N + 1)² points that moves and deforms with the flow. */
export const ELEMENT_N = 8;
export const fluidSquares = new Map<Id, { pts: Float32Array; age: number }>();
/** Floating paddle wheels: carried by the flow, turning at the local rotation ω_z. */
export const wheels = new Map<Id, { x: number; y: number; angle: number; age: number }>();

interface TracerSimState {
  t: number;
  tShown: number; // t, updated ten times a (real) second for readouts
}
export const useTracerSim = create<TracerSimState>(() => ({ t: 0, tShown: 0 }));

const owed = new Map<string, number>(); // fractional dye particles owed to each injector
let sinceShown = 0;
let sincePath = new Map<Id, number>();

const span = (s: KinematicsSystem) => Math.hypot(s.window.x1 - s.window.x0, s.window.y1 - s.window.y0);

function spawnTracer(sys: KinematicsSystem, i: number) {
  const w = sys.window;
  for (let tries = 0; tries < 20; tries++) {
    const [x, y] = [w.x0 + Math.random() * (w.x1 - w.x0), w.y0 + Math.random() * (w.y1 - w.y0)];
    if (insideBody(sys, x, y)) continue;
    [tracers.x[i], tracers.y[i], tracers.px[i], tracers.py[i]] = [x, y, x, y];
    tracers.age[i] = 0;
    tracers.life[i] = 3 + Math.random() * 5;
    return;
  }
}

function seedSquare(m: Marker) {
  const pts = new Float32Array(2 * (ELEMENT_N + 1) ** 2);
  for (let j = 0; j <= ELEMENT_N; j++)
    for (let i = 0; i <= ELEMENT_N; i++) {
      const k = 2 * (j * (ELEMENT_N + 1) + i);
      [pts[k], pts[k + 1]] = [m.x - m.size / 2 + (m.size * i) / ELEMENT_N, m.y - m.size / 2 + (m.size * j) / ELEMENT_N];
    }
  fluidSquares.set(m.id, { pts, age: 0 });
}

/** Restart the moving things at their markers (after a reset, or when a marker is moved). */
function seedMarkers(sys: KinematicsSystem, only?: Set<Id>) {
  for (const m of sys.markers) {
    if (only && !only.has(m.id)) continue;
    if (m.kind === "element") seedSquare(m);
    if (m.kind === "wheel") wheels.set(m.id, { x: m.x, y: m.y, angle: 0, age: 0 });
    if (m.kind === "rake") paths.set(m.id, []);
  }
  const ids = new Set(sys.markers.map((m) => m.id));
  for (const map of [fluidSquares, wheels, paths]) for (const id of map.keys()) if (!ids.has(id)) map.delete(id);
}

function reset(sys: KinematicsSystem) {
  tracers.count = MAX_TRACERS;
  for (let i = 0; i < MAX_TRACERS; i++) {
    spawnTracer(sys, i);
    tracers.age[i] = Math.random() * tracers.life[i]; // staggered, so they do not all respawn at once
  }
  dye.src.fill(DEAD);
  dye.next = 0;
  owed.clear();
  sincePath = new Map();
  fluidSquares.clear();
  wheels.clear();
  paths.clear();
  seedMarkers(sys);
  sinceShown = 0;
  useTracerSim.setState({ t: 0, tShown: 0 });
}

reset(useKinematicsStore.getState().system);

useKinematicsStore.subscribe((s, prev) => {
  if (s.resetCount !== prev.resetCount) reset(s.system);
  else if (s.system.markers !== prev.system.markers) {
    // Re-seed only the markers the lecturer moved, resized or added.
    const before = new Map(prev.system.markers.map((m) => [m.id, m]));
    const changed = new Set(s.system.markers.filter((m) => {
      const b = before.get(m.id);
      return !b || b.x !== m.x || b.y !== m.y || b.size !== m.size;
    }).map((m) => m.id));
    seedMarkers(s.system, changed);
  }
  if (s.timelineCount !== prev.timelineCount) releaseTimeline(s.system);
});

function spawnDye(x: number, y: number, src: number) {
  const i = dye.next;
  [dye.x[i], dye.y[i], dye.src[i]] = [x, y, src];
  dye.next = (i + 1) % MAX_DYE;
}

function releaseTimeline(sys: KinematicsSystem) {
  for (const m of sys.markers) {
    if (m.kind !== "rake") continue;
    for (let k = 0; k < 90; k++) spawnDye(m.x, m.y - m.size / 2 + (m.size * k) / 89, TIMELINE);
  }
}

/** Midpoint (RK2) step of a fluid particle. */
function step(sys: KinematicsSystem, x: number, y: number, t: number, dt: number): [number, number] {
  const [u1, v1] = velocity(sys, x, y, sys.z, t);
  const [u2, v2] = velocity(sys, x + 0.5 * dt * u1, y + 0.5 * dt * v1, sys.z, t + 0.5 * dt);
  return [x + dt * u2, y + dt * v2];
}

const PATH_EVERY = 2.5; // s between pathline particles from a rake
const PATHS_KEPT = 3;

/** Advances the flow table by one animation frame lasting `dtReal` seconds. */
export function tickTracers(dtReal: number) {
  const { system: sys, playing, timeScale } = useKinematicsStore.getState();
  if (!playing || !(dtReal > 0) || fieldProblem(sys) || sys.elements.length === 0) return;
  const dt = Math.min(dtReal, 0.05) * timeScale;
  let { t } = useTracerSim.getState();
  const w = sys.window;
  const margin = 0.02 * span(sys);
  const outside = (x: number, y: number) => !(x > w.x0 - margin && x < w.x1 + margin && y > w.y0 - margin && y < w.y1 + margin);
  // A particle that would jump more than a twentieth of the window in one frame is at a singularity.
  const maxJump = span(sys) / 20;

  for (let i = 0; i < tracers.count; i++) {
    const [x0, y0] = [tracers.x[i], tracers.y[i]];
    const [x, y] = step(sys, x0, y0, t, dt);
    tracers.age[i] += dt;
    if (!Number.isFinite(x + y) || outside(x, y) || insideBody(sys, x, y) || Math.hypot(x - x0, y - y0) > maxJump || tracers.age[i] > tracers.life[i]) {
      spawnTracer(sys, i);
      continue;
    }
    [tracers.px[i], tracers.py[i], tracers.x[i], tracers.y[i]] = [x0, y0, x, y];
  }

  for (let i = 0; i < MAX_DYE; i++) {
    if (dye.src[i] === DEAD) continue;
    const [x, y] = step(sys, dye.x[i], dye.y[i], t, dt);
    if (!Number.isFinite(x + y) || outside(x, y) || Math.hypot(x - dye.x[i], y - dye.y[i]) > maxJump) dye.src[i] = DEAD;
    else [dye.x[i], dye.y[i]] = [x, y];
  }

  const spacing = span(sys) / 700;
  sys.markers.forEach((m, index) => {
    if (m.kind === "rake") {
      // Continuous dye from every needle (streaklines) and, now and then, one tracked particle (pathline).
      rakePoints(m).forEach(([x, y], k) => {
        const [u, v] = velocity(sys, x, y, sys.z, t);
        const key = `${m.id}:${k}`;
        let due = Math.min((owed.get(key) ?? 0) + (Math.hypot(u, v) * dt) / spacing, 200);
        for (; due >= 1; due--) spawnDye(x + (Math.random() - 0.5) * spacing * 0.6, y + (Math.random() - 0.5) * spacing * 0.6, index % 250);
        owed.set(key, due);
      });
      const list = paths.get(m.id) ?? [];
      const since = (sincePath.get(m.id) ?? PATH_EVERY) + dt;
      if (since >= PATH_EVERY) {
        list.push({ pts: [m.x, m.y], done: false });
        while (list.length > PATHS_KEPT) list.shift();
        sincePath.set(m.id, 0);
      } else sincePath.set(m.id, since);
      for (const p of list) {
        if (p.done) continue;
        const [x0, y0] = [p.pts[p.pts.length - 2], p.pts[p.pts.length - 1]];
        const [x, y] = step(sys, x0, y0, t, dt);
        if (!Number.isFinite(x + y) || outside(x, y) || Math.hypot(x - x0, y - y0) > maxJump || p.pts.length > 1600) p.done = true;
        else p.pts.push(x, y);
      }
      paths.set(m.id, list);
    } else if (m.kind === "element") {
      const sq = fluidSquares.get(m.id);
      if (!sq) return;
      sq.age += dt;
      let lost = sq.age > 14;
      for (let k = 0; k < sq.pts.length && !lost; k += 2) {
        const [x, y] = step(sys, sq.pts[k], sq.pts[k + 1], t, dt);
        if (!Number.isFinite(x + y) || outside(x, y)) lost = true;
        else [sq.pts[k], sq.pts[k + 1]] = [x, y];
      }
      if (lost) seedSquare(m);
    } else if (m.kind === "wheel") {
      const wh = wheels.get(m.id);
      if (!wh) return;
      const [x, y] = step(sys, wh.x, wh.y, t, dt);
      wh.age += dt;
      if (!Number.isFinite(x + y) || outside(x, y) || insideBody(sys, x, y) || wh.age > 25) wheels.set(m.id, { x: m.x, y: m.y, angle: 0, age: 0 });
      else Object.assign(wh, { x, y, angle: wh.angle + rotationAt(sys, wh.x, wh.y, t) * dt });
    }
  });

  t += dt;
  sinceShown += dtReal;
  if (sinceShown >= 0.1) {
    sinceShown = 0;
    useTracerSim.setState({ t, tShown: t });
  } else useTracerSim.setState({ t });
}
