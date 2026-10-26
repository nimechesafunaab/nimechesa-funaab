import katex from "katex";
import { describe, expect, it } from "vitest";
import { pipePresets } from "@/lib/presets/pipe";
import { solvePipeSystem } from "@/lib/solvers/pipe";
import { pipeFormulas } from "./pipe";

describe("pipe formulas", () => {
  for (const preset of pipePresets) {
    it(`solves and renders valid LaTeX for preset "${preset.name}"`, () => {
      const result = solvePipeSystem(preset.system);
      expect(result.ok).toBe(true);
      const junction = preset.system.nodes.find((n) => n.kind === "junction");
      const formulas = pipeFormulas(preset.system, result, { junctionId: junction?.id });
      expect(formulas.length).toBeGreaterThan(5);
      for (const f of formulas) {
        expect(() => katex.renderToString(f.tex, { throwOnError: true, strict: "error" })).not.toThrow();
      }
    });
  }

  it("works Darcy–Weisbach with the pipe's numbers", () => {
    const sys = pipePresets[0].system;
    const formulas = pipeFormulas(sys, solvePipeSystem(sys), {});
    const darcy = formulas.find((f) => f.title.startsWith("Friction loss"))!.tex;
    expect(darcy).toContain("\\frac{50}{0.05}");
  });

  it("explains a shut pump instead of quoting its curve", () => {
    const sys = { ...pipePresets[5].system, pumps: [{ ...pipePresets[5].system.pumps[0], speed: 0.7 }] };
    const formulas = pipeFormulas(sys, solvePipeSystem(sys), {});
    expect(formulas.find((f) => f.title === "Pump P1")!.tex).toContain("shut");
  });
});
