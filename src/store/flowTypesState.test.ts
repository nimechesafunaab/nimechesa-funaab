import { beforeEach, describe, expect, it } from "vitest";
import { DYE_LINE_SOURCE, dye, isAlive, MAX_PARTICLES, meterAngles, tickDye, useDyeSim } from "./dyeSim";
import { useFlowTypesStore } from "./flowTypesState";

const store = () => useFlowTypesStore.getState();
const alive = () => Array.from({ length: MAX_PARTICLES }, (_, i) => i).filter(isAlive);
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) tickDye(1 / 60);
};

describe("flow-types editing", () => {
  beforeEach(() => store().loadPreset("laminar"));

  it("adds a section that continues the pipe at its outlet diameter", () => {
    store().update("sections", "s1", { dOut: 0.015 });
    store().add("sections");
    const [, added] = store().system.sections;
    expect(added).toMatchObject({ length: 0.5, dIn: 0.015, dOut: 0.015 });
    expect(store().selection).toEqual({ kind: "sections", id: added.id });
    expect(store().presetId).toBeNull();
  });

  it("keeps at least one section", () => {
    store().remove("sections", "s1");
    expect(store().system.sections).toHaveLength(1);
  });

  it("puts a new needle at a free radius in the bell-mouth", () => {
    store().add("injectors");
    expect(store().system.injectors.map((i) => i.r)).toEqual([0, 0.5]);
  });

  it("removing the selected meter clears the selection", () => {
    store().select({ kind: "meters", id: "m1" });
    store().remove("meters", "m1");
    expect(store().system.meters.map((m) => m.id)).toEqual(["m2"]);
    expect(store().selection).toBeNull();
  });
});

describe("dye simulation", () => {
  beforeEach(() => store().loadPreset("laminar"));

  it("releases a thread on the axis that stays on the axis in laminar flow", () => {
    run(2);
    const ids = alive();
    expect(ids.length).toBeGreaterThan(100);
    const xs = ids.map((i) => dye.x[i]);
    // The front has travelled at the centre-line speed (2V near the inlet once developed, V at entry).
    const V = 1200 * 1.002e-3 / (998 * 0.02);
    expect(Math.max(...xs)).toBeGreaterThan(V * 2 * 0.9);
    expect(Math.max(...xs)).toBeLessThan(2 * V * 2 * 1.05);
    expect(Math.max(...ids.map((i) => Math.hypot(dye.y[i], dye.z[i])))).toBeLessThan(0.001);
    expect(useDyeSim.getState().t).toBeCloseTo(2, 6);
  });

  it("mixes the dye across the pipe in turbulent flow", () => {
    store().loadPreset("turbulent");
    run(3);
    const far = alive().filter((i) => dye.x[i] > 0.6);
    expect(far.length).toBeGreaterThan(50);
    const spread = Math.max(...far.map((i) => Math.hypot(dye.y[i], dye.z[i])));
    expect(spread).toBeGreaterThan(0.004); // well off the axis of a 10 mm radius pipe
  });

  it("turns paddle wheels at the rotation ω: anticlockwise above the axis, still on it", () => {
    run(1);
    expect(meterAngles.get("m1")!).toBeGreaterThan(0);
    expect(meterAngles.get("m2")!).toBe(0);
  });

  it("ignores a frame with negative or zero duration", () => {
    run(0.5);
    const t = useDyeSim.getState().t;
    tickDye(-0.004);
    tickDye(0);
    expect(useDyeSim.getState().t).toBe(t);
    expect(alive().every((i) => Number.isFinite(dye.x[i]) && Number.isFinite(dye.y[i]) && Number.isFinite(dye.z[i]))).toBe(true);
  });

  it("releases a dye line across the diameter, and restart clears everything", () => {
    store().setPlaying(false);
    store().releaseDyeLine();
    const line = alive().filter((i) => dye.src[i] === DYE_LINE_SOURCE);
    expect(line.length).toBeGreaterThan(200);
    store().restart();
    expect(alive()).toHaveLength(0);
    expect(useDyeSim.getState().t).toBe(0);
  });
});
