import type { Lecturer } from "@/types/site";

// One entry per lecturer. The page sorts by rank, then keeps this order within a rank.
// Photos go in public/images/people/lecturers/ (square, at least 600 px).
export const lecturers: Lecturer[] = [
  {
    name: "Lecturer name",
    rank: "Professor",
    citation: "Specialisation, research interests or a short profile, in one or two sentences.",
    sample: true,
  },
  {
    name: "Lecturer name",
    rank: "Senior Lecturer",
    citation: "Specialisation, research interests or a short profile, in one or two sentences.",
    sample: true,
  },
  {
    name: "Lecturer name",
    rank: "Lecturer I",
    citation: "Specialisation, research interests or a short profile, in one or two sentences.",
    sample: true,
  },
];
