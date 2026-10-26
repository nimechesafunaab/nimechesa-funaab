import { describe, expect, it } from "vitest";
import { vibrationPresets } from "@/lib/presets/vibration";
import { vibrationSystemSchema } from "@/lib/schemas/vibration";
import { parseScene, toSceneJson } from "./scene";

const load = (text: string) => parseScene(text, "vibration", vibrationSystemSchema);
const withSystem = (patch: object) =>
  JSON.stringify({ module: "vibration", version: 1, system: { ...vibrationPresets[2].system, ...patch } });

describe("scene save/load", () => {
  it("round-trips every preset", () => {
    for (const p of vibrationPresets) {
      const result = load(toSceneJson("vibration", p.system));
      expect(result).toEqual({ ok: true, system: p.system });
    }
  });

  it("rejects text that is not JSON", () => {
    expect(load("not json")).toEqual({ ok: false, error: "File is not valid JSON." });
  });

  it("rejects a scene saved by another module", () => {
    const result = load(JSON.stringify({ module: "beams", version: 1, system: {} }));
    expect(result.ok).toBe(false);
  });

  it("rejects a non-positive mass", () => {
    const result = load(withSystem({ masses: [{ id: "m1", label: "m1", m: 0, x0: 0, v0: 0, pos: { x: 0, y: 0 } }] }));
    expect(result.ok).toBe(false);
  });

  it("rejects a spring pointing at a missing node", () => {
    const result = load(withSystem({ springs: [{ id: "k9", label: "k9", k: 10, a: "m1", b: "ghost" }] }));
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/k9/) });
  });
});
