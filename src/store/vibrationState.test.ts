import { beforeEach, describe, expect, it } from "vitest";
import { useVibrationStore } from "./vibrationState";

const store = () => useVibrationStore.getState();
const empty = { masses: [], anchors: [], springs: [], dampers: [], forces: [] };

describe("vibration editing", () => {
  beforeEach(() => store().loadSystem(empty));

  it("connects a spring from the selected mass to a clicked wall", () => {
    store().addAnchor();
    const wall = store().system.anchors[0].id;
    store().addMass();
    const mass = store().system.masses[0];
    expect(mass.label).toBe("m1");
    expect(mass.pos).toEqual({ x: 3, y: 0 }); // placed right of the wall

    store().startTool("spring"); // the selected mass becomes the first end
    expect(store().tool).toEqual({ kind: "spring", from: mass.id });
    store().clickNode(wall);

    const [spring] = store().system.springs;
    expect(spring).toMatchObject({ label: "k1", a: mass.id, b: wall });
    expect(store().tool).toBeNull();
    expect(store().selection).toEqual({ kind: "springs", id: spring.id });
  });

  it("refuses a damper between two walls", () => {
    store().addAnchor();
    store().addAnchor();
    const [w1, w2] = store().system.anchors.map((a) => a.id);
    store().select(null);
    store().startTool("damper");
    store().clickNode(w1);
    store().clickNode(w2);
    expect(store().system.dampers).toHaveLength(0);
    expect(store().message).toMatch(/two walls/);
  });

  it("adds a force tuned to the first natural frequency", () => {
    store().addAnchor();
    const wall = store().system.anchors[0].id;
    store().addMass();
    const mass = store().system.masses[0].id;
    store().update("masses", mass, { m: 4 });
    store().startTool("spring");
    store().clickNode(wall); // k = 100 N/m by default → ωn = 5 rad/s
    store().select({ kind: "masses", id: mass });
    store().startTool("force");
    expect(store().system.forces[0]).toMatchObject({ label: "F1", massId: mass, omega: 5 });
  });

  it("deleting a mass removes its springs, dampers and forces", () => {
    store().loadPreset("absorber");
    store().remove("masses", "m1");
    const sys = store().system;
    expect(sys.masses.map((m) => m.id)).toEqual(["m2"]);
    expect(sys.springs).toHaveLength(0); // k1 (wall–m1) and k2 (m1–m2) both touched m1
    expect(sys.dampers).toHaveLength(0);
    expect(sys.forces).toHaveLength(0);
  });
});
