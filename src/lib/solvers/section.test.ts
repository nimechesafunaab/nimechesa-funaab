import { describe, expect, it } from "vitest";
import { sectionProps } from "./section";

describe("section properties", () => {
  it("rectangle: I = bh³/12, c = h/2", () => {
    const p = sectionProps({ kind: "rect", b: 0.1, h: 0.2 });
    expect(p.A).toBeCloseTo(0.02, 12);
    expect(p.I).toBeCloseTo((0.1 * 0.2 ** 3) / 12, 15);
    expect(p.c).toBe(0.1);
    expect(p.Z).toBeCloseTo((0.1 * 0.2 ** 2) / 6, 15); // Z = bh²/6
  });

  it("solid circle: I = πd⁴/64", () => {
    const p = sectionProps({ kind: "circle", d: 0.05 });
    expect(p.A).toBeCloseTo((Math.PI * 0.05 ** 2) / 4, 15);
    expect(p.I).toBeCloseTo((Math.PI * 0.05 ** 4) / 64, 18);
    expect(p.Z).toBeCloseTo((Math.PI * 0.05 ** 3) / 32, 15); // Z = πd³/32
  });

  it("I-section matches flanges + web by the parallel-axis theorem", () => {
    const [b, h, tf, tw] = [0.1, 0.2, 0.01, 0.006];
    const p = sectionProps({ kind: "ibeam", b, h, tf, tw });
    const hw = h - 2 * tf;
    const flange = (b * tf ** 3) / 12 + b * tf * ((h - tf) / 2) ** 2;
    const web = (tw * hw ** 3) / 12;
    expect(p.I).toBeCloseTo(2 * flange + web, 15);
    expect(p.A).toBeCloseTo(2 * b * tf + hw * tw, 15);
  });
});
