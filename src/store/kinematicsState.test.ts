import { beforeEach, describe, expect, it } from "vitest";
import { analyzeKinematics, useKinematicsStore } from "./kinematicsState";
import { dye, dyeAlive, ELEMENT_N, fluidSquares, MAX_DYE, paths, tickTracers, TIMELINE, tracers, useTracerSim, wheels } from "./tracerSim";

const store = () => useKinematicsStore.getState();
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) tickTracers(1 / 60);
};

describe("kinematics editing", () => {
  beforeEach(() => store().loadPreset("uniform"));

  it("adds each kind of element at the window centre and selects it", () => {
    store().addElement("vortex");
    const v = store().system.elements.at(-1)!;
    expect(v).toMatchObject({ kind: "vortex", gamma: 6, core: 0, x: 0, y: 0 });
    expect(store().selection).toEqual({ kind: "elements", id: v.id });
    expect(store().presetId).toBeNull();
  });

  it("moves and removes loops and markers", () => {
    store().addLoop("circle");
    const l = store().system.loops.at(-1)!;
    store().update("loops", l.id, { x: 1.5, y: -0.5 });
    expect(store().system.loops.at(-1)).toMatchObject({ x: 1.5, y: -0.5 });
    store().remove("loops", l.id);
    expect(store().system.loops.find((it) => it.id === l.id)).toBeUndefined();
    expect(store().selection).toBeNull();
  });

  it("loading a preset puts the probe on its continuity cube", () => {
    store().loadPreset("bansal-3d");
    expect(store().probe).toEqual({ x: 2, y: 1 });
  });
});

describe("analysis", () => {
  it("draws the flow net of uniform flow: horizontal streamlines, vertical equipotentials", () => {
    store().loadPreset("uniform");
    const a = analyzeKinematics(store().system, 0);
    expect(a.psi!.contours.length).toBeGreaterThan(5);
    for (const c of a.psi!.contours) for (const [, y] of c.lines.flat()) expect(-y).toBeCloseTo(c.level, 6); // ψ = −Uy
    for (const c of a.phi!.contours) for (const [x] of c.lines.flat()) expect(-x).toBeCloseTo(c.level, 6); // φ = −Ux
    expect(a.stagnation).toHaveLength(0);
  });

  it("drops the equipotentials when the flow is rotational, and maps the rotation", () => {
    store().loadPreset("forced-vortex");
    const a = analyzeKinematics(store().system, 0);
    expect(a.phi).toBeNull();
    expect(a.rotationMax).toBeCloseTo(0.6, 12);
  });

  it("finds both stagnation points of the cylinder", () => {
    store().loadPreset("cylinder");
    expect(analyzeKinematics(store().system, 0).stagnation).toHaveLength(2);
  });
});

describe("tracer simulation", () => {
  it("tracers and dye move with the flow; the clock advances", () => {
    store().loadPreset("uniform");
    const x0 = Array.from(tracers.x.slice(0, 50));
    tickTracers(0.02);
    expect(tracers.x[0]).not.toBe(x0[0]);
    run(2);
    expect(useTracerSim.getState().t).toBeCloseTo(2.02, 6);
    const live = Array.from({ length: MAX_DYE }, (_, i) => i).filter(dyeAlive);
    expect(live.length).toBeGreaterThan(200);
    expect(Math.max(...live.map((i) => dye.x[i]))).toBeGreaterThan(-4.6 + 1.5); // carried about 2 units downstream
  });

  it("in uniform flow the dyed square only translates: same shape, no rotation", () => {
    store().loadPreset("uniform");
    run(1.5);
    const sq = [...fluidSquares.values()][0].pts;
    const corner = (i: number, j: number) => [sq[2 * (j * (ELEMENT_N + 1) + i)], sq[2 * (j * (ELEMENT_N + 1) + i) + 1]];
    const [a, b] = [corner(0, 0), corner(ELEMENT_N, 0)];
    expect(b[0] - a[0]).toBeCloseTo(0.9, 6);
    expect(b[1] - a[1]).toBeCloseTo(0, 6);
  });

  it("paddle wheels: still in a free vortex (it circles), turning at ω in a forced vortex", () => {
    store().loadPreset("free-vortex");
    run(3);
    const free = wheels.get("w1")!;
    expect(Math.abs(free.angle)).toBeLessThan(1e-6);
    expect(Math.hypot(free.x - 1.5, free.y)).toBeGreaterThan(0.5); // it has moved round the centre
    store().loadPreset("forced-vortex");
    run(2);
    expect(wheels.get("w1")!.angle).toBeCloseTo(0.6 * 2, 2);
  });

  it("a timeline releases a line of dye along each rake; pathlines are recorded", () => {
    store().loadPreset("pulsing-source");
    store().setPlaying(false);
    store().releaseTimeline();
    expect(Array.from({ length: MAX_DYE }, (_, i) => i).filter((i) => dye.src[i] === TIMELINE)).toHaveLength(90);
    store().setPlaying(true);
    run(3);
    expect(paths.get("r1")!.length).toBeGreaterThanOrEqual(1);
    expect(paths.get("r1")![0].pts.length).toBeGreaterThan(20);
  });
});
