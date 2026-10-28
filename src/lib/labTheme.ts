// The lab's light/dark choice: where it is saved, and the script that applies it before first paint.

export const THEME_KEY = "mechlab-theme";

/** Inline in the lab layout, so a saved (or system) dark theme does not flash light while loading. */
export const themeScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;
