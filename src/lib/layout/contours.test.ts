import { describe, expect, it } from "vitest";
import { contourLines, niceLevels, sampleGrid } from "./contours";

describe("contour lines", () => {
  it("draws x² + y² = 4 as one closed circle of radius 2", () => {
    const g = sampleGrid((x, y) => x * x + y * y, { x0: -3, x1: 3, y0: -3, y1: 3 }, 121, 121);
    const lines = contourLines(g, 4);
    expect(lines).toHaveLength(1);
    const line = lines[0];
    expect(line.length).toBeGreaterThan(100);
    for (const [x, y] of line) expect(Math.abs(Math.hypot(x, y) - 2)).toBeLessThan(2e-3);
    const [first, last] = [line[0], line[line.length - 1]];
    expect(Math.hypot(first[0] - last[0], first[1] - last[1])).toBeLessThan(1e-9); // closed
  });

  it("follows straight streamlines exactly", () => {
    const g = sampleGrid((x, y) => 2 * x - y, { x0: 0, x1: 4, y0: 0, y1: 4 }, 41, 41);
    for (const [x, y] of contourLines(g, 1).flat()) expect(2 * x - y).toBeCloseTo(1, 10);
  });

  it("skips a branch cut, where the field jumps", () => {
    // θ = atan2(y, x) jumps by 2π across the negative x-axis; without the guard every level would run along it.
    const g = sampleGrid((x, y) => Math.atan2(y, x), { x0: -2, x1: 2, y0: -2, y1: 2 }, 81, 81);
    const cut = contourLines(g, 3, 1).flat().filter(([x, y]) => x < -0.2 && Math.abs(y) < 0.03);
    expect(cut).toHaveLength(0);
    expect(contourLines(g, 1, 1).length).toBeGreaterThan(0); // the radial line θ = 1 is still drawn
  });

  it("picks round levels between the extremes", () => {
    const g = sampleGrid((x) => x, { x0: 0, x1: 10, y0: 0, y1: 1 }, 101, 3);
    const { levels, step } = niceLevels(g.values, 10);
    expect(step).toBe(1);
    expect(levels[0]).toBe(1);
    expect(levels[levels.length - 1]).toBe(9);
  });
});
