import type { VibrationSystem } from "@/types/vibration";

export interface VibrationPreset {
  id: string;
  name: string;
  description: string;
  displayGain: number; // drawing units per metre of displacement
  system: VibrationSystem;
}

const at = (x: number, y = 0) => ({ x, y });

export const vibrationPresets: VibrationPreset[] = [
  {
    id: "1dof-free",
    name: "1-DOF damped free vibration",
    description: "m = 4 kg, k = 100 N/m, c = 4 N·s/m → ωn = 5 rad/s, ζ = 0.1. Released from 50 mm.",
    displayGain: 10,
    system: {
      masses: [{ id: "m1", label: "m1", m: 4, x0: 0.05, v0: 0, pos: at(3) }],
      anchors: [{ id: "w1", pos: at(0) }],
      springs: [{ id: "k1", label: "k1", k: 100, a: "w1", b: "m1" }],
      dampers: [{ id: "c1", label: "c1", c: 4, a: "w1", b: "m1" }],
      forces: [],
    },
  },
  {
    id: "1dof-forced",
    name: "1-DOF forced (resonance)",
    description: "Same system driven by F = 1·sin(5t) N at r = ω/ωn = 1. Amplitude builds to (F0/k)/2ζ = 50 mm.",
    displayGain: 10,
    system: {
      masses: [{ id: "m1", label: "m1", m: 4, x0: 0, v0: 0, pos: at(3) }],
      anchors: [{ id: "w1", pos: at(0) }],
      springs: [{ id: "k1", label: "k1", k: 100, a: "w1", b: "m1" }],
      dampers: [{ id: "c1", label: "c1", c: 4, a: "w1", b: "m1" }],
      forces: [{ id: "f1", label: "F1", massId: "m1", F0: 1, omega: 5 }],
    },
  },
  {
    id: "2dof",
    name: "2-DOF fixed–fixed",
    description: "Equal masses and springs: ω1 = √(k/m) (in phase), ω2 = √(3k/m) (out of phase).",
    displayGain: 10,
    system: {
      masses: [
        { id: "m1", label: "m1", m: 4, x0: 0.05, v0: 0, pos: at(3) },
        { id: "m2", label: "m2", m: 4, x0: 0, v0: 0, pos: at(6) },
      ],
      anchors: [
        { id: "w1", pos: at(0) },
        { id: "w2", pos: at(9) },
      ],
      springs: [
        { id: "k1", label: "k1", k: 100, a: "w1", b: "m1" },
        { id: "k2", label: "k2", k: 100, a: "m1", b: "m2" },
        { id: "k3", label: "k3", k: 100, a: "m2", b: "w2" },
      ],
      dampers: [],
      forces: [],
    },
  },
  {
    id: "3dof",
    name: "3-DOF chain (fixed–free)",
    description: "Three equal masses on a cantilevered chain: ω² = 0.198, 1.555, 3.247 · k/m.",
    displayGain: 10,
    system: {
      masses: [
        { id: "m1", label: "m1", m: 2, x0: 0, v0: 0, pos: at(3) },
        { id: "m2", label: "m2", m: 2, x0: 0, v0: 0, pos: at(6) },
        { id: "m3", label: "m3", m: 2, x0: 0.05, v0: 0, pos: at(9) },
      ],
      anchors: [{ id: "w1", pos: at(0) }],
      springs: [
        { id: "k1", label: "k1", k: 100, a: "w1", b: "m1" },
        { id: "k2", label: "k2", k: 100, a: "m1", b: "m2" },
        { id: "k3", label: "k3", k: 100, a: "m2", b: "m3" },
      ],
      dampers: [],
      forces: [],
    },
  },
  {
    id: "absorber",
    name: "Tuned vibration absorber",
    description: "Main mass driven at ω = 10 rad/s. Absorber tuned to √(k2/m2) = ω holds m1 still (X1 = 0).",
    displayGain: 5,
    system: {
      masses: [
        { id: "m1", label: "m1", m: 10, x0: 0, v0: 0, pos: at(3) },
        { id: "m2", label: "m2", m: 1, x0: 0, v0: 0, pos: at(6) },
      ],
      anchors: [{ id: "w1", pos: at(0) }],
      springs: [
        { id: "k1", label: "k1", k: 1000, a: "w1", b: "m1" },
        { id: "k2", label: "k2", k: 100, a: "m1", b: "m2" },
      ],
      dampers: [{ id: "c1", label: "c1", c: 10, a: "w1", b: "m1" }],
      forces: [{ id: "f1", label: "F1", massId: "m1", F0: 10, omega: 10 }],
    },
  },
];
