import { describe, expect, it } from "vitest";
import { compile, exprProblem, usesVariable } from "./expr";

const at = (src: string, x = 0, y = 0, z = 0, t = 0) => compile(src)({ x, y, z, t });

describe("typed expressions", () => {
  it("follows the usual precedence", () => {
    expect(at("1 + 2*3")).toBe(7);
    expect(at("(1 + 2)*3")).toBe(9);
    expect(at("2^3^2")).toBe(512); // right-associative
    expect(at("-x^2", 3)).toBe(-9); // the power binds tighter than the minus
    expect(at("x^-2", 2)).toBe(0.25);
    expect(at("10/4/5")).toBe(0.5);
    expect(at("2**3")).toBe(8);
  });

  it("reads textbook shorthand: implicit multiplication and adjacent variables", () => {
    expect(at("2xy", 2, 3)).toBe(12);
    expect(at("5(x^2 - y^2)", 4, 5)).toBe(-45);
    expect(at("x^2y", 2, 3)).toBe(12);
    expect(at("3 sin(pi/2)")).toBeCloseTo(3, 12);
    expect(at("2e")).toBeCloseTo(2 * Math.E, 12);
    expect(at("xy^2 - yz^2 + xy", 1, 2, 3)).toBe(4 - 18 + 2);
  });

  it("knows the functions and constants", () => {
    expect(at("sqrt(x^2 + y^2)", 3, 4)).toBe(5);
    expect(at("atan2(y, x)", 1, 1)).toBeCloseTo(Math.PI / 4, 12);
    expect(at("ln(e^2)")).toBeCloseTo(2, 12);
    expect(at("log(1000)")).toBeCloseTo(3, 12);
    expect(at("sinh(0) + cosh(0)")).toBe(1);
    expect(at("cos(t)", 0, 0, 0, Math.PI)).toBeCloseTo(-1, 12);
    expect(at("1.5e3 + .5")).toBe(1500.5);
    expect(at("2 × 3 − 1 ÷ 2")).toBe(5.5);
  });

  it("explains mistakes instead of evaluating them", () => {
    expect(exprProblem("2xq")).toMatch(/Unknown name "q"/);
    expect(exprProblem("(x + 1")).toMatch(/Expected "\)"/);
    expect(exprProblem("x +")).toMatch(/ends too soon/);
    expect(exprProblem("atan2(x)")).toMatch(/2 arguments/);
    expect(exprProblem("alert(1)")).toMatch(/Unknown name/);
    expect(exprProblem("")).toMatch(/Type an expression/);
    expect(exprProblem("x^2 + y^2")).toBeNull();
  });

  it("reports which variables an expression uses", () => {
    expect(usesVariable("x^2 + y", "z")).toBe(false);
    expect(usesVariable("2xyz", "z")).toBe(true);
    expect(usesVariable("sin(t) x", "t")).toBe(true);
    expect(usesVariable("tan(x)", "t")).toBe(false);
  });
});
