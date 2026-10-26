import type { Fluid, MinorLoss } from "@/types/pipe";

// Typical textbook property values; real fluids and fittings vary.

export const fluids: Fluid[] = [
  { name: "Water, 20 °C", rho: 998, mu: 1.002e-3 },
  { name: "Water, 60 °C", rho: 983, mu: 0.467e-3 },
  { name: "SAE 30 oil, 20 °C", rho: 891, mu: 0.29 },
  { name: "Glycerin, 20 °C", rho: 1260, mu: 1.49 },
];

/** Absolute roughness ε, m. */
export const pipeMaterials = [
  { name: "Smooth (PVC, glass)", roughness: 0.0015e-3 },
  { name: "Commercial steel", roughness: 0.045e-3 },
  { name: "Galvanised iron", roughness: 0.15e-3 },
  { name: "Cast iron", roughness: 0.26e-3 },
  { name: "Concrete", roughness: 1e-3 },
];

export const fittings: MinorLoss[] = [
  { name: "Sharp entrance", K: 0.5 },
  { name: "Rounded entrance", K: 0.04 },
  { name: "90° elbow (flanged)", K: 0.3 },
  { name: "90° elbow (threaded)", K: 0.9 },
  { name: "45° elbow", K: 0.2 },
  { name: "Gate valve, open", K: 0.15 },
  { name: "Globe valve, open", K: 10 },
  { name: "Ball valve, open", K: 0.05 },
  { name: "Swing check valve", K: 2 },
  { name: "Tee, branch flow", K: 1 },
];
