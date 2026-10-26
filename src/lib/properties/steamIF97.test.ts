import { describe, expect, it } from "vitest";
import { pB23, psat, saturation, steamPH, steamPS, steamPT, steamPX, Tsat } from "./steamIF97";

// Verification values published with the IAPWS-IF97 release (Tables 5, 15, 35 and 36).
const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe("IAPWS-IF97 verification values", () => {
  it("region 1 (compressed liquid)", () => {
    const cases = [
      { p: 3e6, T: 300, v: 0.100215168e-2, h: 0.115331273e3, s: 0.392294792 },
      { p: 3e6, T: 500, v: 0.120241800e-2, h: 0.975542239e3, s: 0.258041912e1 },
    ];
    for (const c of cases) {
      const st = steamPT(c.p, c.T);
      expect(rel(st.v, c.v)).toBeLessThan(1e-8);
      expect(rel(st.h, c.h * 1e3)).toBeLessThan(1e-8);
      expect(rel(st.s, c.s * 1e3)).toBeLessThan(1e-8);
    }
  });

  it("region 2 (vapour)", () => {
    const cases = [
      { p: 0.0035e6, T: 300, v: 0.394913866e2, h: 0.254991145e4, s: 0.852238967e1 },
      { p: 0.0035e6, T: 700, v: 0.923015898e2, h: 0.333568375e4, s: 0.101749996e2 },
    ];
    for (const c of cases) {
      const st = steamPT(c.p, c.T);
      expect(rel(st.v, c.v)).toBeLessThan(1e-8);
      expect(rel(st.h, c.h * 1e3)).toBeLessThan(1e-8);
      expect(rel(st.s, c.s * 1e3)).toBeLessThan(1e-8);
    }
  });

  it("region 4 (saturation line)", () => {
    expect(rel(psat(300), 0.353658941e-2 * 1e6)).toBeLessThan(1e-8);
    expect(rel(psat(500), 0.263889776e1 * 1e6)).toBeLessThan(1e-8);
    expect(rel(psat(600), 0.123443146e2 * 1e6)).toBeLessThan(1e-8);
    expect(rel(Tsat(0.1e6), 0.372755919e3)).toBeLessThan(1e-8);
    expect(rel(Tsat(1e6), 0.453035632e3)).toBeLessThan(1e-8);
    expect(rel(Tsat(10e6), 0.584149488e3)).toBeLessThan(1e-8);
  });

  it("region 2–3 boundary: p = 16.5291643 MPa at 623.15 K", () => {
    expect(rel(pB23(623.15), 0.165291643e2 * 1e6)).toBeLessThan(1e-8);
  });
});

describe("steam states used by cycles", () => {
  it("saturated liquid and vapour at 100 kPa match the steam tables (h_f ≈ 417.5, h_g ≈ 2675 kJ/kg)", () => {
    const sat = saturation(100e3);
    expect(sat.liquid.h / 1e3).toBeCloseTo(417.5, 0);
    expect(sat.vapour.h / 1e3).toBeCloseTo(2675.0, 0);
    expect(sat.T - 273.15).toBeCloseTo(99.61, 1);
  });

  it("p–h and p–s inverses return the state they came from, in every phase", () => {
    for (const st of [steamPT(3e6, 623.15), steamPT(75e3, 320), steamPX(75e3, 0.6)]) {
      expect(rel(steamPH(st.p, st.h).T, st.T)).toBeLessThan(1e-9);
      expect(rel(steamPS(st.p, st.s).h, st.h)).toBeLessThan(1e-9);
    }
    expect(steamPS(75e3, steamPX(75e3, 0.6).s).x).toBeCloseTo(0.6, 9);
  });

  it("rejects states outside the supported range", () => {
    expect(() => steamPT(20e6, 700)).toThrow(/region 3/);
    expect(() => steamPT(1e6, 1200)).toThrow(/800 °C/);
  });
});
