import { describe, expect, it } from "vitest";
import { colebrook, frictionFactor, haaland } from "./friction";

describe("Darcy friction factor", () => {
  it("laminar: f = 64/Re", () => {
    expect(frictionFactor(1000, 0.001)).toEqual({ f: 0.064, regime: "laminar" });
  });

  it("Colebrook–White is satisfied to round-off across the Moody chart", () => {
    for (const Re of [5e3, 1e5, 1e6, 1e8]) {
      for (const rr of [0, 1e-5, 1e-3, 0.05]) {
        const f = colebrook(Re, rr);
        const residual = 1 / Math.sqrt(f) + 2 * Math.log10(rr / 3.7 + 2.51 / (Re * Math.sqrt(f)));
        expect(Math.abs(residual)).toBeLessThan(1e-10);
      }
    }
  });

  it("agrees with Haaland's explicit formula to within 2%", () => {
    for (const Re of [5e3, 1e5, 1e6, 1e8]) {
      for (const rr of [0, 1e-5, 1e-3, 0.01]) {
        expect(Math.abs(haaland(Re, rr) - colebrook(Re, rr)) / colebrook(Re, rr)).toBeLessThan(0.02);
      }
    }
  });

  it("reads like the Moody chart: Re = 10⁵, ε/D = 0.001 → f ≈ 0.022", () => {
    expect(colebrook(1e5, 0.001)).toBeCloseTo(0.0222, 3);
  });

  it("approaches von Kármán's fully rough limit 1/√f = −2 log10(ε/3.7D)", () => {
    const rough = 1 / (-2 * Math.log10(0.01 / 3.7)) ** 2;
    expect(Math.abs(colebrook(1e10, 0.01) - rough) / rough).toBeLessThan(1e-3);
  });

  it("is continuous through the transitional range", () => {
    expect(frictionFactor(2000, 1e-4).f).toBeCloseTo(64 / 2000, 12);
    expect(frictionFactor(4000, 1e-4).f).toBeCloseTo(colebrook(4000, 1e-4), 12);
    expect(frictionFactor(3000, 1e-4).regime).toBe("transitional");
  });
});
