import katex from "katex";
import { describe, expect, it } from "vitest";
import { beamPresets } from "@/lib/presets/beam";
import { solveBeam } from "@/lib/solvers/beam";
import { beamFormulas } from "./beam";

const formulasFor = (id: string) => {
  const sys = beamPresets.find((p) => p.id === id)!.system;
  return beamFormulas(sys, solveBeam(sys));
};
const tex = (id: string, title: string) => formulasFor(id).find((f) => f.title.startsWith(title))!.tex;

describe("beam formulas", () => {
  for (const preset of beamPresets) {
    it(`renders valid LaTeX for preset "${preset.name}"`, () => {
      const formulas = beamFormulas(preset.system, solveBeam(preset.system));
      expect(formulas.length).toBeGreaterThan(3);
      for (const f of formulas) {
        expect(() => katex.renderToString(f.tex, { throwOnError: true, strict: "error" })).not.toThrow();
      }
    });
  }

  it("works the simply supported case by statics, with numbers", () => {
    expect(tex("ss-point", "Moments about A")).toContain("R_{\\text{B}}\\,(6.00) = P_{1}\\,(3.00) = 20.0(3.00)");
    expect(tex("ss-point", "Moments about A")).toContain("R_{\\text{B}} = 10.0");
    expect(tex("ss-point", "Vertical equilibrium")).toContain("R_{\\text{A}} = P_{1} - R_{\\text{B}} = 20.0 - 10.0 = 10.0");
  });

  it("substitutes into σ = Mc/I in N·mm (45 MPa for the central-load preset)", () => {
    expect(tex("ss-point", "Second moment")).toContain("\\frac{100 \\times 200^3}{12} = 6.67\\times10^{7}");
    expect(tex("ss-point", "Maximum bending stress")).toContain("= 45.0");
  });

  it("explains indeterminate beams instead of pretending statics is enough", () => {
    expect(formulasFor("propped").some((f) => f.title === "Statically indeterminate to degree 1")).toBe(true);
    expect(tex("propped", "Reactions")).toContain("R_{\\text{B}} = 22.5");
  });

  it("reports an unstable beam", () => {
    const sys = { ...beamPresets[0].system, supports: [beamPresets[0].system.supports[0]] };
    expect(beamFormulas(sys, solveBeam(sys))[0].title).toBe("Unstable beam");
  });
});
