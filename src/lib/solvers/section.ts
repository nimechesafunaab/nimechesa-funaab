import type { Section } from "@/types/section";

export interface SectionProps {
  A: number; // area, m²
  I: number; // second moment of area about the bending axis, m⁴
  c: number; // neutral axis to extreme fibre, m
  Z: number; // elastic section modulus I/c, m³
}

/** Area properties of a symmetric section bending about its horizontal axis. */
export function sectionProps(s: Section): SectionProps {
  let A: number;
  let I: number;
  let c: number;
  switch (s.kind) {
    case "rect":
      A = s.b * s.h;
      I = (s.b * s.h ** 3) / 12;
      c = s.h / 2;
      break;
    case "circle":
      A = (Math.PI * s.d ** 2) / 4;
      I = (Math.PI * s.d ** 4) / 64;
      c = s.d / 2;
      break;
    case "ibeam": {
      // Outer rectangle minus the two voids beside the web.
      const hw = s.h - 2 * s.tf;
      A = 2 * s.b * s.tf + hw * s.tw;
      I = (s.b * s.h ** 3 - (s.b - s.tw) * hw ** 3) / 12;
      c = s.h / 2;
      break;
    }
  }
  return { A, I, c, Z: I / c };
}
