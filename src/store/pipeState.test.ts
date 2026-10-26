import { beforeEach, describe, expect, it } from "vitest";
import { pipePresets } from "@/lib/presets/pipe";
import { parseScene, toSceneJson } from "@/lib/scene";
import { pipeSystemSchema } from "@/lib/schemas/pipe";
import { usePipeStore } from "./pipeState";

const store = () => usePipeStore.getState();

describe("pipe editing", () => {
  beforeEach(() => store().loadSystem({ ...pipePresets[0].system, nodes: [], pipes: [], pumps: [] }));

  it("connects a pipe between two clicked nodes, starting at the drawn length", () => {
    store().addNode("reservoir");
    store().addNode("outlet"); // 20 m to the right
    const [r, o] = store().system.nodes;
    expect([r.label, o.label]).toEqual(["R1", "O1"]);
    store().select(null);
    store().startTool("pipe");
    store().clickNode(r.id);
    store().clickNode(o.id);
    expect(store().system.pipes[0]).toMatchObject({ label: "1", a: r.id, b: o.id, L: 20 });
    expect(store().tool).toBeNull();
  });

  it("refuses a pump from a node to itself", () => {
    store().addNode("junction");
    const j = store().system.nodes[0].id;
    store().startTool("pump"); // the selected junction becomes the first end
    store().clickNode(j);
    expect(store().system.pumps).toHaveLength(0);
    expect(store().message).toMatch(/two different/);
  });

  it("deleting a node removes the pipes and pumps attached to it", () => {
    store().loadPreset("pumped-lift");
    store().remove("nodes", "J1");
    expect(store().system.pipes).toHaveLength(0);
    expect(store().system.pumps).toHaveLength(0);
  });
});

describe("pipe scenes", () => {
  it("round-trips every preset through save/load", () => {
    for (const p of pipePresets) {
      expect(parseScene(toSceneJson("pipe", p.system), "pipe", pipeSystemSchema)).toEqual({ ok: true, system: p.system });
    }
  });

  it("rejects a pipe to a missing node", () => {
    const sys = pipePresets[0].system;
    const bad = { ...sys, pipes: [{ ...sys.pipes[0], b: "ghost" }] };
    expect(parseScene(toSceneJson("pipe", bad), "pipe", pipeSystemSchema).ok).toBe(false);
  });
});
