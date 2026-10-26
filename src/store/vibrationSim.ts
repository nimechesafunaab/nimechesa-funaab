import { create } from "zustand";
import { advance, initialState, type SimState } from "@/lib/solvers/vibration";
import type { VibrationSystem } from "@/types/vibration";
import { analyze, useVibrationStore } from "./vibrationState";

// Live simulation state, written every animation frame. Kept apart from the System so that
// saving, loading and editing only ever touch the model.

export interface Sample {
  t: number;
  x: number[];
}

interface SimStore {
  state: SimState; // physics state advanced by RK4
  display: number[]; // displacement each view draws, m (mode playback overrides state.x)
  history: Sample[]; // last HISTORY_SECONDS of state.x, for the time plot
  modePhase: number;
  slowedDown: boolean; // true when the frame budget could not keep up with the time scale
}

export const HISTORY_SECONDS = 10;
const MAX_STEPS_PER_FRAME = 4000;
const MODE_PERIOD = 2; // real seconds per cycle when animating a mode shape
const MODE_AMPLITUDE = 0.45; // drawing units for the largest mode-shape component

function fresh(system: VibrationSystem) {
  const state = initialState(system);
  return { state, display: state.x, history: [{ t: 0, x: state.x }], modePhase: 0, slowedDown: false };
}

export const useVibrationSim = create<SimStore>(() => fresh(useVibrationStore.getState().system));

const dofKey = (sys: VibrationSystem) => sys.masses.map((m) => m.id).join("|");

// Restart from x0, v0 on reset, when masses are added or removed, or when initial
// conditions are edited before the run has started.
useVibrationStore.subscribe((s, prev) => {
  const atStart = useVibrationSim.getState().state.t === 0;
  if (
    s.resetCount !== prev.resetCount ||
    dofKey(s.system) !== dofKey(prev.system) ||
    (atStart && s.system.masses !== prev.system.masses)
  ) {
    useVibrationSim.setState(fresh(s.system));
  } else if (s.playback.kind === "response" && prev.playback.kind === "mode") {
    useVibrationSim.setState({ display: useVibrationSim.getState().state.x });
  }
});

/** Advances the simulation by one animation frame lasting `dtReal` seconds. */
export function tick(dtReal: number) {
  const { system, running, playback, timeScale, displayGain } = useVibrationStore.getState();
  if (!running) return;
  const sim = useVibrationSim.getState();
  const { mats, modal, hMax } = analyze(system);
  const frame = Math.min(dtReal, 0.1); // a background tab can deliver one huge frame

  if (playback.kind === "mode") {
    const mode = modal.modes[playback.index];
    if (!mode) return;
    const modePhase = sim.modePhase + (2 * Math.PI * frame) / MODE_PERIOD;
    const scale = (MODE_AMPLITUDE / displayGain) * Math.sin(modePhase);
    useVibrationSim.setState({ modePhase, display: mode.shape.map((p) => p * scale) });
    return;
  }

  const wanted = frame * timeScale;
  const dt = Math.min(wanted, MAX_STEPS_PER_FRAME * hMax);
  const state = advance(mats, system.forces, sim.state, dt, hMax);
  if (!state.x.every(Number.isFinite)) {
    useVibrationStore.setState({ running: false, message: "Simulation diverged. Check for very stiff springs or tiny masses." });
    useVibrationSim.setState(fresh(system));
    return;
  }

  const last = sim.history[sim.history.length - 1];
  let history = sim.history;
  if (!last || state.t - last.t >= HISTORY_SECONDS / 600) {
    const keepFrom = history.findIndex((s) => s.t >= state.t - HISTORY_SECONDS);
    history = [...history.slice(Math.max(keepFrom, 0)), { t: state.t, x: state.x }];
  }
  useVibrationSim.setState({ state, display: state.x, history, slowedDown: dt < wanted });
}
