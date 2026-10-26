export interface Material {
  name: string;
  E: number; // Pa
  sigmaY: number; // Pa, yield (or bending) strength
}

// Typical room-temperature values for teaching; real grades vary.
export const materials: Material[] = [
  { name: "Structural steel", E: 200e9, sigmaY: 250e6 },
  { name: "Aluminium 6061-T6", E: 69e9, sigmaY: 276e6 },
  { name: "Titanium Ti-6Al-4V", E: 114e9, sigmaY: 880e6 },
  { name: "Softwood timber", E: 11e9, sigmaY: 40e6 },
];
