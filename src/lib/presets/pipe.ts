import type { Pipe, PipeSystem, Pump } from "@/types/pipe";
import { fluids } from "./fluids";

export interface PipePreset {
  id: string;
  name: string;
  description: string;
  system: PipeSystem;
}

const water = fluids[0];
const steel = 0.045e-3;
const entrance = { name: "Sharp entrance", K: 0.5 };
const elbow = { name: "90° elbow (flanged)", K: 0.3 };

const pipe = (id: string, a: string, b: string, L: number, D: number, extra: Partial<Pipe> = {}): Pipe => ({
  id,
  label: id,
  a,
  b,
  L,
  D,
  roughness: steel,
  minorLosses: [],
  ...extra,
});

const liftPump = (speed: number): Pump => ({
  id: "P1",
  label: "P1",
  a: "R1",
  b: "J1",
  H0: 40,
  Qmax: 0.1,
  speed,
  Qbep: 0.06,
  etaMax: 0.78,
});

const pumpedLift = (speed: number): PipeSystem => ({
  fluid: water,
  nodes: [
    { id: "R1", label: "Sump", kind: "reservoir", x: 0, z: 0 },
    { id: "J1", label: "J1", kind: "junction", x: 12, z: 0, demand: 0 },
    { id: "R2", label: "Tank", kind: "reservoir", x: 80, z: 25 },
  ],
  pipes: [
    pipe("1", "J1", "R2", 200, 0.15, {
      minorLosses: [elbow, elbow, { name: "Gate valve, open", K: 0.15 }, { name: "Swing check valve", K: 2 }],
    }),
  ],
  pumps: [liftPump(speed)],
});

export const pipePresets: PipePreset[] = [
  {
    id: "drain",
    name: "Reservoir draining through a pipe",
    description: "Bernoulli with losses: set f = 0 on pipe 1 to recover Torricelli's V = √(2gh).",
    system: {
      fluid: water,
      nodes: [
        { id: "R1", label: "R1", kind: "reservoir", x: 0, z: 20 },
        { id: "O1", label: "O1", kind: "outlet", x: 40, z: 0 },
      ],
      pipes: [pipe("1", "R1", "O1", 50, 0.05, { minorLosses: [entrance, { name: "Gate valve, open", K: 0.15 }] })],
      pumps: [],
    },
  },
  {
    id: "series",
    name: "Pipes in series (reducer)",
    description: "Same flow in both pipes; the narrow pipe runs faster, loses more head, and its HGL drops.",
    system: {
      fluid: water,
      nodes: [
        { id: "R1", label: "R1", kind: "reservoir", x: 0, z: 30 },
        { id: "J1", label: "J1", kind: "junction", x: 40, z: 10, demand: 0 },
        { id: "O1", label: "O1", kind: "outlet", x: 80, z: 0 },
      ],
      pipes: [pipe("1", "R1", "J1", 60, 0.1, { minorLosses: [entrance] }), pipe("2", "J1", "O1", 40, 0.06, { minorLosses: [elbow] })],
      pumps: [],
    },
  },
  {
    id: "parallel",
    name: "Pipes in parallel",
    description: "Both branches lose the same head; the larger, shorter branch carries most of the flow.",
    system: {
      fluid: water,
      nodes: [
        { id: "R1", label: "R1", kind: "reservoir", x: 0, z: 40 },
        { id: "J1", label: "J1", kind: "junction", x: 20, z: 15, demand: 0 },
        { id: "J2", label: "J2", kind: "junction", x: 70, z: 15, demand: 0 },
        { id: "R2", label: "R2", kind: "reservoir", x: 90, z: 0 },
      ],
      pipes: [
        pipe("1", "R1", "J1", 30, 0.2, { minorLosses: [entrance] }),
        pipe("2", "J1", "J2", 200, 0.15),
        pipe("3", "J1", "J2", 150, 0.1),
        pipe("4", "J2", "R2", 30, 0.2),
      ],
      pumps: [],
    },
  },
  {
    id: "three-reservoir",
    name: "Three-reservoir problem",
    description: "Which way does pipe 2 flow? Raise or lower R2 and watch the junction head decide.",
    system: {
      fluid: water,
      nodes: [
        { id: "R1", label: "R1", kind: "reservoir", x: 0, z: 100 },
        { id: "R2", label: "R2", kind: "reservoir", x: 100, z: 80 },
        { id: "R3", label: "R3", kind: "reservoir", x: 70, z: 40 },
        { id: "J1", label: "J1", kind: "junction", x: 45, z: 50, demand: 0 },
      ],
      pipes: [
        pipe("1", "R1", "J1", 1000, 0.3, { f: 0.02 }),
        pipe("2", "R2", "J1", 800, 0.25, { f: 0.02 }),
        pipe("3", "R3", "J1", 600, 0.2, { f: 0.02 }),
      ],
      pumps: [],
    },
  },
  {
    id: "pumped-lift",
    name: "Pumped lift: operating point",
    description: "The pump settles where its curve meets the system curve: 25 m of static lift plus losses.",
    system: pumpedLift(1),
  },
  {
    id: "pump-speed",
    name: "Pump speed change (affinity laws)",
    description: "Same lift at 80% speed: H ∝ N², Q ∝ N. Below about 79% speed the pump cannot reach the tank.",
    system: pumpedLift(0.8),
  },
];
