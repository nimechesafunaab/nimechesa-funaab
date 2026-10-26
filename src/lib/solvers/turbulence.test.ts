import { describe, expect, it } from "vitest";
import { eddyVelocity, makeEddyField, seededRandom } from "./turbulence";

const field = makeEddyField(7);

describe("synthetic eddy field", () => {
  it("is the same for the same seed and different for another", () => {
    expect(eddyVelocity(makeEddyField(7), 1.3, -0.4, 2.2, 0.5)).toEqual(eddyVelocity(field, 1.3, -0.4, 2.2, 0.5));
    expect(eddyVelocity(makeEddyField(8), 1.3, -0.4, 2.2, 0.5)).not.toEqual(eddyVelocity(field, 1.3, -0.4, 2.2, 0.5));
  });

  it("has zero mean and ⟨|u|²⟩ = 3 (unit rms per component)", () => {
    const rand = seededRandom(1);
    const sum = [0, 0, 0];
    const sq = [0, 0, 0];
    const N = 40000;
    for (let i = 0; i < N; i++) {
      const u = eddyVelocity(field, 400 * rand(), 400 * rand(), 400 * rand(), 100 * rand());
      for (let j = 0; j < 3; j++) {
        sum[j] += u[j];
        sq[j] += u[j] * u[j];
      }
    }
    for (let j = 0; j < 3; j++) {
      expect(Math.abs(sum[j] / N)).toBeLessThan(0.05);
      expect(sq[j] / N).toBeGreaterThan(0.6); // finite mode count: each component is near 1
      expect(sq[j] / N).toBeLessThan(1.4);
    }
    expect(Math.abs((sq[0] + sq[1] + sq[2]) / N - 3)).toBeLessThan(0.1);
  });

  it("is divergence-free, like an incompressible velocity field", () => {
    const h = 1e-5;
    for (const [x, y, z, t] of [
      [0.3, 0.1, -0.2, 0],
      [5, -2, 1, 3],
      [-1.7, 0.8, 0.4, 10],
    ]) {
      const du = eddyVelocity(field, x + h, y, z, t)[0] - eddyVelocity(field, x - h, y, z, t)[0];
      const dv = eddyVelocity(field, x, y + h, z, t)[1] - eddyVelocity(field, x, y - h, z, t)[1];
      const dw = eddyVelocity(field, x, y, z + h, t)[2] - eddyVelocity(field, x, y, z - h, t)[2];
      expect(Math.abs(du / (2 * h))).toBeGreaterThan(1e-3); // the terms themselves are not zero
      expect(Math.abs((du + dv + dw) / (2 * h))).toBeLessThan(1e-5);
    }
  });
});
