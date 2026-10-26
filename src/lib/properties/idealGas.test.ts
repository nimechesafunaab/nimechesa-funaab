import { describe, expect, it } from "vitest";
import { gasPS, gasPT, gasTS, gasVS, gasVT, kOf } from "./idealGas";

const air = { cp: 1004.5, R: 287 }; // k = 1.4

describe("ideal gas (constant specific heats)", () => {
  it("k = cp/cv and pv = RT", () => {
    expect(kOf(air)).toBeCloseTo(1.4, 12);
    const st = gasPT(air, 100e3, 300);
    expect(st.p * st.v).toBeCloseTo(air.R * 300, 9);
  });

  it("isentropic relations: T₂/T₁ = (p₂/p₁)^((k−1)/k) = (v₁/v₂)^(k−1)", () => {
    const s1 = gasPT(air, 100e3, 300);
    expect(gasPS(air, 800e3, s1.s).T).toBeCloseTo(300 * 8 ** (0.4 / 1.4), 9);
    expect(gasVS(air, s1.v / 8, s1.s).T).toBeCloseTo(300 * 8 ** 0.4, 9);
  });

  it("entropy round-trips between the (T, s), (v, T) and (p, T) forms", () => {
    const st = gasPT(air, 250e3, 640);
    expect(gasTS(air, 640, st.s).p).toBeCloseTo(250e3, 6);
    expect(gasVT(air, st.v, 640).s).toBeCloseTo(st.s, 9);
  });
});
