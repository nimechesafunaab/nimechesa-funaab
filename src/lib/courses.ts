export interface CourseModule {
  name: string;
  href?: string; // set once the module is built
}

export interface Course {
  slug: string;
  name: string;
  modules: CourseModule[];
}

export const courses: Course[] = [
  {
    slug: "strength-of-materials",
    name: "Strength of Materials",
    modules: [
      { name: "Beams: SFD, BMD and deflection", href: "/lab/strength-of-materials/beams" },
      { name: "Torsion" },
      { name: "Stress and strain" },
      { name: "Mohr's circle" },
      { name: "Columns" },
    ],
  },
  {
    slug: "fluid-mechanics",
    name: "Fluid Mechanics",
    modules: [
      { name: "Types of flow: Reynolds' experiment", href: "/lab/fluid-mechanics/flow-types" },
      { name: "Flow kinematics: stream function, potential, vorticity", href: "/lab/fluid-mechanics/kinematics" },
      { name: "Pipe systems: Bernoulli, losses and pumps", href: "/lab/fluid-mechanics/pipe-systems" },
    ],
  },
  {
    slug: "applied-thermodynamics",
    name: "Applied Thermodynamics",
    modules: [
      { name: "Power cycles: Otto, Diesel, Brayton, Carnot, Rankine", href: "/lab/applied-thermodynamics/cycles" },
      { name: "Refrigeration cycle" },
    ],
  },
  {
    slug: "mechanics-of-machines",
    name: "Mechanics of Machines",
    modules: [
      { name: "Vibration: mass–spring–damper", href: "/lab/mechanics-of-machines/vibration" },
      { name: "Gear trains" },
      { name: "Cams" },
      { name: "Governors" },
      { name: "Balancing" },
    ],
  },
  {
    slug: "machine-design",
    name: "Machine Design",
    modules: [
      { name: "Shafts" },
      { name: "Keys" },
      { name: "Bearings" },
      { name: "Springs" },
      { name: "Bolted joints" },
      { name: "Gears" },
    ],
  },
  {
    slug: "automobiles",
    name: "Automobiles",
    modules: [
      { name: "Engine cycle" },
      { name: "Transmission and gear ratios" },
      { name: "Braking" },
      { name: "Suspension (quarter-car)" },
      { name: "Steering geometry" },
    ],
  },
];
