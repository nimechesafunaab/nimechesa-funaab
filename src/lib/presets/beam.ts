import type { BeamSystem } from "@/types/beam";
import type { Section } from "@/types/section";

export interface BeamPreset {
  id: string;
  name: string;
  description: string;
  system: BeamSystem;
}

const rect: Section = { kind: "rect", b: 0.1, h: 0.2 }; // 100 × 200 mm
const ipe200: Section = { kind: "ibeam", b: 0.1, h: 0.2, tf: 0.0085, tw: 0.0056 }; // close to an IPE 200
const steel = { E: 200e9, sigmaY: 250e6 };

const base = (length: number, section: Section = rect): BeamSystem => ({
  length,
  ...steel,
  section,
  supports: [],
  pointLoads: [],
  moments: [],
  distributed: [],
});

export const beamPresets: BeamPreset[] = [
  {
    id: "ss-point",
    name: "Simply supported, central point load",
    description: "L = 6 m, P = 20 kN at midspan → M_max = PL/4 = 30 kN·m, v_max = PL³/48EI.",
    system: {
      ...base(6),
      supports: [
        { id: "A", label: "A", kind: "pin", x: 0 },
        { id: "B", label: "B", kind: "roller", x: 6 },
      ],
      pointLoads: [{ id: "P1", label: "P1", x: 3, P: 20e3 }],
    },
  },
  {
    id: "ss-udl",
    name: "Simply supported, uniform load",
    description: "w = 10 kN/m over 6 m → M_max = wL²/8 = 45 kN·m, v_max = 5wL⁴/384EI.",
    system: {
      ...base(6),
      supports: [
        { id: "A", label: "A", kind: "pin", x: 0 },
        { id: "B", label: "B", kind: "roller", x: 6 },
      ],
      distributed: [{ id: "w1", label: "w1", x1: 0, x2: 6, w1: 10e3, w2: 10e3 }],
    },
  },
  {
    id: "ss-triangle",
    name: "Simply supported, triangular load",
    description: "0 → 9 kN/m over 6 m → R_A = w₀L/6, R_B = w₀L/3, M_max = w₀L²/9√3 at x = L/√3.",
    system: {
      ...base(6),
      supports: [
        { id: "A", label: "A", kind: "pin", x: 0 },
        { id: "B", label: "B", kind: "roller", x: 6 },
      ],
      distributed: [{ id: "w1", label: "w1", x1: 0, x2: 6, w1: 0, w2: 9e3 }],
    },
  },
  {
    id: "cantilever",
    name: "Cantilever, end load",
    description: "L = 3 m, P = 10 kN at the free end → M_A = PL = 30 kN·m, v = PL³/3EI.",
    system: {
      ...base(3),
      supports: [{ id: "A", label: "A", kind: "fixed", x: 0 }],
      pointLoads: [{ id: "P1", label: "P1", x: 3, P: 10e3 }],
    },
  },
  {
    id: "overhang",
    name: "Overhanging beam (I-section)",
    description: "Uniform load between the supports and a point load on the overhang: sagging and hogging in one beam.",
    system: {
      ...base(8, ipe200),
      supports: [
        { id: "A", label: "A", kind: "pin", x: 0 },
        { id: "B", label: "B", kind: "roller", x: 6 },
      ],
      distributed: [{ id: "w1", label: "w1", x1: 0, x2: 6, w1: 5e3, w2: 5e3 }],
      pointLoads: [{ id: "P1", label: "P1", x: 8, P: 10e3 }],
    },
  },
  {
    id: "propped",
    name: "Propped cantilever (indeterminate)",
    description: "Fixed at A, roller at B, w = 10 kN/m → R_B = 3wL/8, M_A = −wL²/8. One redundant reaction.",
    system: {
      ...base(6),
      supports: [
        { id: "A", label: "A", kind: "fixed", x: 0 },
        { id: "B", label: "B", kind: "roller", x: 6 },
      ],
      distributed: [{ id: "w1", label: "w1", x1: 0, x2: 6, w1: 10e3, w2: 10e3 }],
    },
  },
  {
    id: "continuous",
    name: "Two-span continuous beam",
    description: "Two equal 6 m spans, w = 10 kN/m → middle reaction 10wL/8, hogging −wL²/8 over B.",
    system: {
      ...base(12),
      supports: [
        { id: "A", label: "A", kind: "pin", x: 0 },
        { id: "B", label: "B", kind: "roller", x: 6 },
        { id: "C", label: "C", kind: "roller", x: 12 },
      ],
      distributed: [{ id: "w1", label: "w1", x1: 0, x2: 12, w1: 10e3, w2: 10e3 }],
    },
  },
];
