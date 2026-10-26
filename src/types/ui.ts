export type ViewMode = "2d" | "3d";

/** One entry in the formula panel: a heading and LaTeX with live values substituted. */
export interface Formula {
  title: string;
  tex: string;
}
