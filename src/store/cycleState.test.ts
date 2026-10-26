import { beforeEach, describe, expect, it } from "vitest";
import { cyclePresets } from "@/lib/presets/cycle";
import { cycleSystemSchema } from "@/lib/schemas/cycle";
import { parseScene, toSceneJson } from "@/lib/scene";
import { analyzeCycle, useCycleStore } from "./cycleState";

const store = () => useCycleStore.getState();

describe("cycle editing", () => {
  beforeEach(() => store().loadPreset("brayton"));

  it("inserts a process after the selected one and the cycle still closes", () => {
    const turbine = store().system.processes[2];
    store().select({ kind: "process", id: turbine.id });
    store().addProcess();
    const list = store().system.processes;
    expect(list.map((p) => p.label)).toEqual(["Compressor", "Combustor", "Turbine", "Heating", "Exhaust cooling"]);
    expect(analyzeCycle(store().system).ok).toBe(true);
  });

  it("moves and removes processes", () => {
    const [c, b] = store().system.processes;
    store().moveProcess(b.id, -1);
    expect(store().system.processes[0].id).toBe(b.id);
    store().removeProcess(c.id);
    expect(store().system.processes).toHaveLength(3);
  });
});

describe("cycle scenes", () => {
  it("round-trips every preset through save/load", () => {
    for (const p of cyclePresets) {
      expect(parseScene(toSceneJson("cycle", p.system), "cycle", cycleSystemSchema)).toEqual({ ok: true, system: p.system });
    }
  });

  it("rejects a match to a state that does not exist", () => {
    const sys = cyclePresets[0].system;
    const bad = { ...sys, processes: sys.processes.map((p, i) => (i === 2 ? { ...p, target: { kind: "match", property: "v", state: 9 } } : p)) };
    expect(parseScene(toSceneJson("cycle", bad), "cycle", cycleSystemSchema).ok).toBe(false);
  });
});
