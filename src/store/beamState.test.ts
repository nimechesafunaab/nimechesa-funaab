import { beforeEach, describe, expect, it } from "vitest";
import { parseScene, toSceneJson } from "@/lib/scene";
import { beamPresets } from "@/lib/presets/beam";
import { beamSystemSchema } from "@/lib/schemas/beam";
import { useBeamStore } from "./beamState";

const store = () => useBeamStore.getState();

describe("beam editing", () => {
  beforeEach(() => store().loadSystem({ ...beamPresets[0].system, supports: [], pointLoads: [] }));

  it("places new supports at free spots and letters them A, B, C", () => {
    store().addSupport("pin");
    store().addSupport("roller");
    store().addSupport("roller");
    expect(store().system.supports.map((s) => [s.label, s.kind, s.x])).toEqual([
      ["A", "pin", 0],
      ["B", "roller", 6],
      ["C", "roller", 3],
    ]);
    expect(store().selection?.kind).toBe("supports");
  });

  it("numbers loads P1, P2 and avoids stacking them", () => {
    store().addPointLoad();
    store().addPointLoad();
    expect(store().system.pointLoads.map((p) => [p.label, p.x])).toEqual([
      ["P1", 3],
      ["P2", 1.5],
    ]);
  });

  it("shortening the beam pulls supports and loads back onto it", () => {
    store().addSupport("pin");
    store().addSupport("roller"); // x = 6
    store().addDistributed(); // 0–6
    store().setBeam({ length: 4 });
    const sys = store().system;
    expect(sys.supports.map((s) => s.x)).toEqual([0, 4]);
    expect([sys.distributed[0].x1, sys.distributed[0].x2]).toEqual([0, 4]);
  });

  it("deleting the selected item clears the selection", () => {
    store().addMoment();
    const id = store().system.moments[0].id;
    store().remove("moments", id);
    expect(store().system.moments).toHaveLength(0);
    expect(store().selection).toBeNull();
  });
});

describe("beam scenes", () => {
  it("round-trips every preset through save/load", () => {
    for (const p of beamPresets) {
      expect(parseScene(toSceneJson("beam", p.system), "beam", beamSystemSchema)).toEqual({ ok: true, system: p.system });
    }
  });

  it("rejects a load outside the beam and an impossible I-section", () => {
    const sys = beamPresets[0].system;
    const outside = { ...sys, pointLoads: [{ id: "P9", label: "P9", x: 7, P: 1 }] };
    expect(parseScene(toSceneJson("beam", outside), "beam", beamSystemSchema).ok).toBe(false);
    const badSection = { ...sys, section: { kind: "ibeam", b: 0.1, h: 0.02, tf: 0.015, tw: 0.005 } };
    expect(parseScene(toSceneJson("beam", badSection), "beam", beamSystemSchema).ok).toBe(false);
  });
});
