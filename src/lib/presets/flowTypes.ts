import type { FlowFluid, FlowTypesSystem, Injector, Meter, PipeSection } from "@/types/flowTypes";
import { fluids } from "./fluids";

export interface FlowTypesPreset {
  id: string;
  name: string;
  description: string;
  system: FlowTypesSystem;
  timeScale?: number; // slow motion to start with, for fast flows
}

export const air: FlowFluid = { name: "Air, 20 °C", rho: 1.204, mu: 1.81e-5, gas: { k: 1.4, R: 287, T0: 293.15 } };
export const flowFluids: FlowFluid[] = [...fluids, air];
const water = fluids[0];

/** Flow rate giving Reynolds number Re in a pipe of diameter D (liquid at the inlet). */
export const flowForRe = (Re: number, D: number, fluid: FlowFluid) => (Re * fluid.mu * Math.PI * D) / (4 * fluid.rho);

const section = (id: string, length: number, dIn: number, dOut = dIn): PipeSection => ({ id, length, dIn, dOut });
const needle = (id: string, x: number, r: number): Injector => ({ id, x, r });
const meter = (id: string, x: number, r: number): Meter => ({ id, x, r });

// The classic apparatus: a 20 mm glass tube, 1.5 m long, with the dye needle in the bell-mouth.
const D = 0.02;
const reynolds = (Re: number): FlowTypesSystem => ({
  fluid: water,
  sections: [section("s1", 1.5, D)],
  flow: { kind: "steady", Q: flowForRe(Re, D, water) },
  injectors: [needle("i1", 0, 0)],
  meters: [meter("m1", 1.0, 0.6), meter("m2", 1.3, 0)],
});

export const flowTypesPresets: FlowTypesPreset[] = [
  {
    id: "laminar",
    name: "Reynolds' experiment: laminar",
    description: "Re ≈ 1200. The dye stays one straight thread: layers of water slide over each other without mixing.",
    system: reynolds(1200),
  },
  {
    id: "transitional",
    name: "Reynolds' experiment: transitional",
    description: "Re ≈ 3000. Turbulent puffs come and go, so the thread breaks up in bursts and recovers between them.",
    system: reynolds(3000),
  },
  {
    id: "turbulent",
    name: "Reynolds' experiment: turbulent",
    description: "Re ≈ 8000. Eddies mix the dye across the whole pipe within a few diameters of the needle.",
    system: reynolds(8000),
  },
  {
    id: "valve-opening",
    name: "Opening the valve (unsteady)",
    description: "The valve opens over 30 s, taking Re from 800 to 6000. Watch the thread break up as Re passes 2000 and 4000.",
    system: { ...reynolds(800), flow: { kind: "ramp", Q0: flowForRe(800, D, water), Q1: flowForRe(6000, D, water), duration: 30 } },
  },
  {
    id: "pulsating",
    name: "Pulsating flow (unsteady, periodic)",
    description: "Q swings ±50% every 4 s, like blood in an artery. The flow is unsteady even though it repeats.",
    system: {
      ...reynolds(1000),
      flow: { kind: "pulsating", Q: flowForRe(1000, D, water), amplitude: 0.5, period: 4 },
      injectors: [needle("i1", 0, 0), needle("i2", 0, 0.55)],
    },
  },
  {
    id: "contraction",
    name: "Contraction (non-uniform flow)",
    description: "D halves from 30 to 15 mm, so V = Q/A quadruples and Re doubles: laminar upstream, puffs downstream.",
    system: {
      fluid: water,
      sections: [section("s1", 0.5, 0.03), section("s2", 0.3, 0.03, 0.015), section("s3", 0.7, 0.015)],
      flow: { kind: "steady", Q: flowForRe(1400, 0.03, water) },
      injectors: [needle("i1", 0, 0), needle("i2", 0, 0.5), needle("i3", 0, -0.5)],
      meters: [meter("m1", 0.3, 0.6), meter("m2", 1.3, 0.6)],
    },
  },
  {
    id: "entrance",
    name: "Entrance region: irrotational core",
    description: "Re = 500 in a 25 mm pipe, so Le = 0.06 Re D = 0.75 m. Release a dye line to see the profile grow; the paddle in the core does not turn.",
    system: {
      fluid: water,
      sections: [section("s1", 1.5, 0.025)],
      flow: { kind: "steady", Q: flowForRe(500, 0.025, water) },
      injectors: [needle("i1", 0, -0.7), needle("i2", 0, 0), needle("i3", 0, 0.7)],
      meters: [meter("m1", 0.2, 0.3), meter("m2", 0.2, 0.85), meter("m3", 1.25, 0.5)],
    },
  },
  {
    id: "air-duct",
    name: "Air duct at high speed (compressible)",
    description: "Air enters at M ≈ 0.25 and reaches M ≈ 0.55 in the throat. ρ falls about 13%, so ρAV = const, not AV. Shown at 1/200 speed.",
    timeScale: 0.005,
    system: {
      fluid: air,
      sections: [section("s1", 0.5, 0.025), section("s2", 0.3, 0.025, 0.018), section("s3", 0.5, 0.018)],
      flow: { kind: "steady", Q: 85 * ((Math.PI * 0.025 ** 2) / 4) },
      injectors: [needle("i1", 0, 0)],
      meters: [meter("m1", 1.1, 0.6)],
    },
  },
];
