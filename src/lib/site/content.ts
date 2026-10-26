export interface NavLink {
  label: string;
  href: string;
}

export const peopleNav: NavLink[] = [
  { label: "Lecturers", href: "/lecturers" },
  { label: "Excos", href: "/excos" },
  { label: "Graduates", href: "/graduates" },
];

/** Main navigation. "People" is a menu of peopleNav; the library and MechLab sit beside it as buttons. */
export const nav: (NavLink | { label: string; children: NavLink[] })[] = [
  { label: "About", href: "/about" },
  { label: "People", children: peopleNav },
  { label: "Projects", href: "/projects" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

/** The sections the home page links to, in order. */
export const homeSections = [
  { label: "Lecturers", href: "/lecturers", blurb: "Who teaches in the department, their rank and what they work on." },
  { label: "Excos", href: "/excos", blurb: "The association's executives for the current session." },
  { label: "Graduates", href: "/graduates", blurb: "Our alumni by graduating set, and where they are now." },
  { label: "Final year projects", href: "/projects", blurb: "Titles, students, supervisors and abstracts, year by year." },
  { label: "Blog", href: "/blog", blurb: "News, events and stories from the association." },
  { label: "MechLab", href: "/lab", blurb: "Live engineering sandboxes: beams, pipes, vibration, cycles." },
];
