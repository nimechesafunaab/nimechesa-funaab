// Cross-sections, dimensions in metres. Bending is about the horizontal centroidal axis.
export type Section =
  | { kind: "rect"; b: number; h: number }
  | { kind: "circle"; d: number }
  | { kind: "ibeam"; b: number; h: number; tf: number; tw: number }; // flange width, depth, flange and web thickness
