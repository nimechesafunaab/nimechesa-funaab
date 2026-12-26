export interface NavLink {
  label: string;
  href: string;
}

export const peopleNav: NavLink[] = [
  { label: "Lecturers", href: "/lecturers" },
  { label: "Excos", href: "/excos" },
  // { label: "Graduates", href: "/graduates" },
];

export const communityNav: NavLink[] = [
  { label: "Announcements", href: "/announcements" },
  { label: "Events", href: "/events" },
  { label: "Discussions", href: "/discussions" },
  { label: "Student of the week", href: "/student-of-the-week" },
];

/** Main navigation. "People" and "Community" are menus; the library sits beside them as a button. */
export const nav: (NavLink | { label: string; children: NavLink[] })[] = [
  { label: "About", href: "/about" },
  { label: "People", children: peopleNav },
  { label: "Community", children: communityNav },
  { label: "Projects", href: "/projects" },
  // { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

/** The sections the home page links to, in order. */
export const homeSections = [
  { label: "Lecturers", href: "/lecturers", blurb: "Who teaches in the department, their rank and what they work on." },
  { label: "Excos", href: "/excos", blurb: "The association's executives for the current session." },
  { label: "Graduates", href: "/graduates", blurb: "Our alumni by graduating set, and where they are now." },
  { label: "Final year projects", href: "/projects", blurb: "Titles, students, supervisors and abstracts, year by year." },
  { label: "Announcements", href: "/announcements", blurb: "Department memos and official notices, newest first." },
  { label: "Events", href: "/events", blurb: "Upcoming and past activities, with dates and venues." },
  { label: "Discussions", href: "/discussions", blurb: "Ask questions and share feedback with the department." },
  { label: "Blog", href: "/blog", blurb: "News, events and stories from the association." },
];
