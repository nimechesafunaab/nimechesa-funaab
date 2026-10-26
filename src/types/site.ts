/** Hero motion inputs, written by GSAP and pointer handlers, read every frame by the 3D gear. */
export interface HeroMotion {
  progress: number; // 0–1 through the pinned hero
  pointerX: number; // -1–1 across the hero, 0 when the pointer leaves
  pointerY: number;
}

// ── Site content. Entries live in src/content/site and src/content/blog; `sample: true` marks
// placeholder entries, which show a "Sample" badge until real content replaces them.

export const lecturerRanks = [
  "Professor",
  "Associate Professor",
  "Senior Lecturer",
  "Lecturer I",
  "Lecturer II",
  "Assistant Lecturer",
  "Graduate Assistant",
] as const;
export type LecturerRank = (typeof lecturerRanks)[number];

export interface Lecturer {
  name: string; // as addressed, e.g. "Engr. Dr. A. B. Surname"
  rank: LecturerRank;
  citation: string; // specialisation, research interests or a short profile
  photo?: string; // path under /public, e.g. "/images/people/lecturers/surname.jpg"
  sample?: boolean;
}

export interface Exco {
  name: string;
  position: string;
  photo?: string;
  sample?: boolean;
}

export interface Graduate {
  name: string;
  set: number; // graduating year
  role: string; // current role or achievement
  photo?: string;
  sample?: boolean;
}

export interface Project {
  title: string;
  student: string; // one or more names
  supervisor: string;
  year: number;
  abstract: string;
  sample?: boolean;
}

export interface PostMeta {
  title: string;
  author: string;
  date: string; // YYYY-MM-DD
  excerpt: string;
  cover?: string; // path under /public
  sample?: boolean;
}

export interface Post extends PostMeta {
  slug: string;
}

export interface Department {
  association: string;
  department: string;
  college: string;
  university: string;
  address: string;
  email: string;
  phone?: string;
  libraryUrl: string;
  excoSession: string; // e.g. "2025/2026"
  about: { department: string[]; association: string[] }; // paragraphs
}
