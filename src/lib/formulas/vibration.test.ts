import katex from "katex";
import { describe, expect, it } from "vitest";
import { vibrationPresets } from "@/lib/presets/vibration";
import { assemble, modal, steadyStateAmplitude } from "@/lib/solvers/vibration";
import { vibrationFormulas } from "./vibration";

describe("vibration formulas", () => {
  for (const preset of vibrationPresets) {
    it(`renders valid LaTeX for preset "${preset.name}"`, () => {
      const mats = assemble(preset.system);
      const amps = preset.system.forces.map((f) => steadyStateAmplitude(mats, f));
      const formulas = vibrationFormulas(preset.system, mats, modal(mats), amps);
      expect(formulas.length).toBeGreaterThan(2);
      for (const f of formulas) {
        expect(() => katex.renderToString(f.tex, { throwOnError: true, strict: "error" })).not.toThrow();
      }
    });
  }

  it("substitutes live values into the 1-DOF natural frequency", () => {
    const sys = vibrationPresets[0].system;
    const mats = assemble(sys);
    const tex = vibrationFormulas(sys, mats, modal(mats), []).find((f) => f.title === "Natural frequency")!.tex;
    expect(tex).toContain("\\sqrt{\\frac{100}{4}} = 5.00");
  });

  it("writes the symbolic 2-DOF stiffness matrix", () => {
    const sys = vibrationPresets[2].system;
    const mats = assemble(sys);
    const tex = vibrationFormulas(sys, mats, modal(mats), []).find((f) => f.title === "Stiffness matrix")!.tex;
    expect(tex).toContain("k_{1} +k_{2} & -k_{2} \\\\ -k_{2} & k_{2} +k_{3}");
    expect(tex).toContain("200 & -100 \\\\ -100 & 200");
  });
});
