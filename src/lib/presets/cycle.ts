import type { CycleSystem, Device, Fluid, Process, ProcessKind, Target } from "@/types/cycle";

export interface CyclePreset {
  id: string;
  name: string;
  description: string;
  system: CycleSystem;
}

export const gases: Extract<Fluid, { kind: "ideal-gas" }>[] = [
  { kind: "ideal-gas", name: "Air (k = 1.4)", cp: 1004.5, R: 287 },
  { kind: "ideal-gas", name: "Helium (k = 1.67)", cp: 5193, R: 2077 },
  { kind: "ideal-gas", name: "Argon (k = 1.67)", cp: 520.3, R: 208.1 },
];
const air = gases[0];

const p = (id: string, label: string, device: Device, kind: ProcessKind, target: Target, efficiency?: number): Process => ({
  id,
  label,
  device,
  kind,
  target,
  ...(efficiency !== undefined && { efficiency }),
});

const brayton = (etaC?: number, etaT?: number): CycleSystem => ({
  mode: "flow",
  fluid: air,
  start: { p: 100e3, T: 300 },
  processes: [
    p("c", "Compressor", "compressor", "isentropic", { kind: "pressureRatio", r: 8 }, etaC),
    p("b", "Combustor", "combustor", "isobaric", { kind: "temperature", T: 1300 }),
    p("t", "Turbine", "turbine", "isentropic", { kind: "match", property: "p", state: 1 }, etaT),
    p("x", "Exhaust cooling", "cooler", "isobaric", { kind: "close" }),
  ],
});

const rankine = (etaT?: number, etaP?: number): CycleSystem => ({
  mode: "flow",
  fluid: { kind: "steam" },
  start: { p: 75e3, x: 0 },
  processes: [
    p("pump", "Pump", "pump", "isentropic", { kind: "pressure", p: 3e6 }, etaP),
    p("boil", "Boiler", "boiler", "isobaric", { kind: "temperature", T: 623.15 }),
    p("turb", "Turbine", "turbine", "isentropic", { kind: "match", property: "p", state: 1 }, etaT),
    p("cond", "Condenser", "condenser", "isobaric", { kind: "close" }),
  ],
});

export const cyclePresets: CyclePreset[] = [
  {
    id: "otto",
    name: "Otto (spark ignition)",
    description: "r = 8, q_in = 800 kJ/kg, cold air: η = 1 − 1/r^(k−1) = 56.5%. Heat is added at constant volume.",
    system: {
      mode: "piston",
      fluid: air,
      start: { p: 100e3, T: 290 },
      processes: [
        p("c", "Compression", "piston", "isentropic", { kind: "volumeRatio", r: 1 / 8 }),
        p("h", "Combustion", "piston", "isochoric", { kind: "heat", q: 800e3 }),
        p("e", "Power stroke", "piston", "isentropic", { kind: "match", property: "v", state: 1 }),
        p("r", "Exhaust", "piston", "isochoric", { kind: "close" }),
      ],
    },
  },
  {
    id: "diesel",
    name: "Diesel (compression ignition)",
    description: "r = 16, cut-off ratio 2: heat is added at constant pressure while the piston moves. η = 61.4%.",
    system: {
      mode: "piston",
      fluid: air,
      start: { p: 95e3, T: 300 },
      processes: [
        p("c", "Compression", "piston", "isentropic", { kind: "volumeRatio", r: 1 / 16 }),
        p("h", "Combustion", "piston", "isobaric", { kind: "volumeRatio", r: 2 }),
        p("e", "Power stroke", "piston", "isentropic", { kind: "match", property: "v", state: 1 }),
        p("r", "Exhaust", "piston", "isochoric", { kind: "close" }),
      ],
    },
  },
  {
    id: "brayton",
    name: "Brayton (gas turbine), ideal",
    description: "Pressure ratio 8, turbine inlet 1300 K: η = 1 − 1/rp^((k−1)/k) = 44.8%.",
    system: brayton(),
  },
  {
    id: "brayton-real",
    name: "Brayton with compressor and turbine losses",
    description: "Same cycle with ηc = 80% and ηt = 85%: the back-work ratio climbs and η drops sharply.",
    system: brayton(0.8, 0.85),
  },
  {
    id: "carnot",
    name: "Carnot (air, piston)",
    description: "Two isotherms and two isentropes between 1000 K and 300 K: η = 1 − T_L/T_H = 70%, the limit for any cycle.",
    system: {
      mode: "piston",
      fluid: air,
      start: { p: 2e6, T: 1000 },
      processes: [
        p("a", "Isothermal expansion", "piston", "isothermal", { kind: "volumeRatio", r: 2 }),
        p("b", "Isentropic expansion", "piston", "isentropic", { kind: "temperature", T: 300 }),
        p("c", "Isothermal compression", "piston", "isothermal", { kind: "volumeRatio", r: 0.5 }),
        p("d", "Isentropic compression", "piston", "isentropic", { kind: "close" }),
      ],
    },
  },
  {
    id: "rankine",
    name: "Rankine (steam), simple ideal",
    description: "3 MPa, 350 °C, condenser at 75 kPa: η ≈ 26%. Steam properties from IAPWS-IF97.",
    system: rankine(),
  },
  {
    id: "rankine-real",
    name: "Rankine with turbine and pump losses",
    description: "Same cycle with a turbine of 87% and a pump of 85% isentropic efficiency.",
    system: rankine(0.87, 0.85),
  },
  {
    id: "rankine-reheat",
    name: "Rankine with reheat",
    description: "15 MPa / 600 °C, reheat at 4 MPa back to 600 °C, 10 kPa condenser: η ≈ 45% and a drier turbine exit.",
    system: {
      mode: "flow",
      fluid: { kind: "steam" },
      start: { p: 10e3, x: 0 },
      processes: [
        p("pump", "Pump", "pump", "isentropic", { kind: "pressure", p: 15e6 }),
        p("boil", "Boiler", "boiler", "isobaric", { kind: "temperature", T: 873.15 }),
        p("hp", "HP turbine", "turbine", "isentropic", { kind: "pressure", p: 4e6 }),
        p("reheat", "Reheater", "boiler", "isobaric", { kind: "temperature", T: 873.15 }),
        p("lp", "LP turbine", "turbine", "isentropic", { kind: "match", property: "p", state: 1 }),
        p("cond", "Condenser", "condenser", "isobaric", { kind: "close" }),
      ],
    },
  },
];
