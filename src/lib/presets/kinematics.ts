import type { FlowElement, KinematicsSystem, Loop, Marker } from "@/types/kinematics";

export interface KinematicsPreset {
  id: string;
  name: string;
  description: string;
  system: KinematicsSystem;
}

const W = { x0: -5, x1: 5, y0: -3, y1: 3 };
const base = (elements: FlowElement[], loops: Loop[] = [], markers: Marker[] = [], window = W): KinematicsSystem => ({ elements, loops, markers, window, z: 0, rho: 1000 });
const circle = (id: string, x: number, y: number, d: number): Loop => ({ id, shape: "circle", x, y, w: d, h: d });
const square = (id: string, x: number, y: number, a: number): Loop => ({ id, shape: "rectangle", x, y, w: a, h: a });
const marker = (id: string, kind: Marker["kind"], x: number, y: number, size: number): Marker => ({ id, kind, x, y, size });
const uniform = (U = 1): FlowElement => ({ id: "u", kind: "uniform", U, angle: 0 });

// Cylinder of radius a in a stream U: doublet strength μ = 2πUa².
const CYL = { U: 1, a: 1.2 };
const cylinderDoublet: FlowElement = { id: "d", kind: "doublet", mu: 2 * Math.PI * CYL.U * CYL.a * CYL.a, angle: 0, x: 0, y: 0 };

export const kinematicsPresets: KinematicsPreset[] = [
  {
    id: "uniform",
    name: "Uniform flow: the simplest flow net",
    description: "ψ = −Uy and φ = −Ux: straight streamlines crossing straight equipotentials at right angles. The dyed square only translates.",
    system: base([uniform()], [square("l1", 0.5, 0, 2)], [marker("e1", "element", -3, 0.8, 0.9), marker("w1", "wheel", -3, -1.4, 0.4), marker("r1", "rake", -4.6, 0, 4)]),
  },
  {
    id: "source-sink",
    name: "Source and sink",
    description: "Streamlines run from the source to the sink. Round the source the net outflow is q; round both it is zero.",
    system: base(
      [
        { id: "s1", kind: "source", q: 6, x: -1.6, y: 0 },
        { id: "s2", kind: "source", q: -6, x: 1.6, y: 0 },
      ],
      [circle("l1", -1.6, 0, 1.6), { id: "l2", shape: "rectangle", x: 0, y: 0, w: 5.2, h: 2.4 }],
    ),
  },
  {
    id: "half-body",
    name: "Rankine half-body (uniform flow + source)",
    description: "The stagnation point sits q/(2πU) upstream of the source, and far downstream the body is q/U wide. The dividing streamline is the body's surface.",
    system: base([uniform(), { id: "s", kind: "source", q: 4, x: -2, y: 0 }], [], [marker("r1", "rake", -4.6, 0, 3.6), marker("e1", "element", -4, 1.9, 0.7)]),
  },
  {
    id: "cylinder",
    name: "Flow round a cylinder (uniform flow + doublet)",
    description: "a = √(μ/2πU). The surface speed is 2U sin θ, with stagnation points at the front and back. The circulation round the cylinder is zero.",
    system: base([uniform(CYL.U), cylinderDoublet], [circle("l1", 0, 0, 3.6)], [marker("r1", "rake", -4.6, 0, 4.4), marker("e1", "element", -4.2, 0.45, 0.6)]),
  },
  {
    id: "spinning-cylinder",
    name: "Spinning cylinder: circulation and lift",
    description: "Adding a vortex Γ moves the stagnation points to sin θ = Γ/(4πUa) and gives lift ρUΓ per unit span (the Magnus effect).",
    system: base([uniform(CYL.U), cylinderDoublet, { id: "v", kind: "vortex", gamma: -8, core: 0, x: 0, y: 0 }], [circle("l1", 0, 0, 3.6)], [marker("r1", "rake", -4.6, 0, 4.4)]),
  },
  {
    id: "free-vortex",
    name: "Free vortex: irrotational",
    description: "u_θ = Γ/(2πr). Each floating paddle wheel circles the centre but does not turn: ω = 0. Γ is the same round every loop that encloses the centre, and zero round one that does not.",
    system: base(
      [{ id: "v", kind: "vortex", gamma: 10, core: 0, x: 0, y: 0 }],
      [circle("l1", 0, 0, 3), square("l2", 2.9, 0.9, 1.3)],
      [marker("w1", "wheel", 1.5, 0, 0.45), marker("w2", "wheel", -2.4, 0, 0.45), marker("e1", "element", 0, 2, 0.6)],
    ),
  },
  {
    id: "forced-vortex",
    name: "Forced vortex: solid-body rotation",
    description: "u_θ = ωr, so every fluid element turns at ω and the vorticity is 2ω everywhere. The paddle wheels spin, and Γ = 2ω × area.",
    system: base(
      [{ id: "f", kind: "forced", omega: 0.6, x: 0, y: 0 }],
      [circle("l1", 0, 0, 3), square("l2", 2.9, 0.9, 1.3)],
      [marker("w1", "wheel", 1.5, 0, 0.45), marker("w2", "wheel", -2.4, 0, 0.45), marker("e1", "element", 0, 2, 0.6)],
    ),
  },
  {
    id: "rankine-vortex",
    name: "Rankine vortex: forced core, free outside",
    description: "Inside the core (r < a) the fluid turns as a solid body; outside, it moves as a free vortex. The paddle wheel spins only inside the core.",
    system: base(
      [{ id: "v", kind: "vortex", gamma: 10, core: 1.2, x: 0, y: 0 }],
      [circle("l1", 0, 0, 2.4), circle("l2", 0, 0, 4.6)],
      [marker("w1", "wheel", 0.7, 0, 0.35), marker("w2", "wheel", -2.4, 0, 0.45)],
    ),
  },
  {
    id: "corner",
    name: "Corner flow ψ = 2xy (Bansal)",
    description: "u = −∂ψ/∂y = −2x, v = ∂ψ/∂x = 2y. At (2, 3) the velocity is 7.21 units; the flow is irrotational, with φ = x² − y².",
    system: base([{ id: "c", kind: "custom", field: { given: "psi", psi: "2xy" } }], [], [marker("e1", "element", 3.2, 0.5, 0.6), marker("r1", "rake", 4.6, 1.6, 2.6)], { x0: 0, x1: 5, y0: 0, y1: 3.2 }),
  },
  {
    id: "shear",
    name: "Shear flow: straight streamlines, yet rotational",
    description: "u = ky. The streamlines are straight, but ω = −k/2: the dyed square shears and turns, and the paddle wheels spin clockwise. There is no velocity potential.",
    system: base([{ id: "s", kind: "shear", k: 0.5 }], [square("l1", 0, 0, 2)], [marker("e1", "element", -3, 1.2, 0.9), marker("w1", "wheel", -3, -1.5, 0.45), marker("r1", "rake", -4.6, 0, 5)]),
  },
  {
    id: "bansal-3d",
    name: "3D field: V = x²y i + y²z j − (2xyz + yz²) k (Bansal)",
    description: "∂u/∂x + ∂v/∂y + ∂w/∂z = 2xy + 2yz − (2xy + 2yz) = 0, so it is a possible flow. At (2, 1, 3): |V| = 21.59 units and |a| = 126.18 units. Shown in the plane z = 3.",
    system: { ...base([{ id: "c", kind: "custom", field: { given: "velocity", u: "x^2 y", v: "y^2 z", w: "-(2xyz + yz^2)" } }], [], [marker("c1", "cube", 2, 1, 0.4)], { x0: 0, x1: 3.5, y0: 0, y1: 2.1 }), z: 3 },
  },
  {
    id: "pulsing-source",
    name: "Pulsing source: unsteady flow",
    description: "The source strength swings ±80% every 4 s. Streamlines (dashed), pathlines (thin) and streaklines (dye) from the same rake now differ; in steady flow they coincide.",
    system: base([uniform(), { id: "s", kind: "source", q: 3, x: -1.5, y: 0, pulse: { amplitude: 0.8, period: 4 } }], [], [marker("r1", "rake", -4.4, 0.4, 1.6)]),
  },
];
