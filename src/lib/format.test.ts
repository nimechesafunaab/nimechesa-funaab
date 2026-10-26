import { describe, expect, it } from "vitest";
import { fmt, fmtParam, fmtSci, fmtTex } from "./format";

describe("number formatting", () => {
  it("keeps 3 significant figures for results and strips padding for inputs", () => {
    expect(fmt(5)).toBe("5.00");
    expect(fmt(1234)).toBe("1234");
    expect(fmtParam(0.05)).toBe("0.05");
    expect(fmtTex(1.23e-4)).toBe(String.raw`1.23\times10^{-4}`);
  });

  it("writes large and tiny readouts in scientific form", () => {
    expect(fmtSci(209247)).toBe("2.09 × 10⁵");
    expect(fmtSci(4.5e-4)).toBe("4.50 × 10⁻⁴");
    expect(fmtSci(1500)).toBe("1500");
  });
});
