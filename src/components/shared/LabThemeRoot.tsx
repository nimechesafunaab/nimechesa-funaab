"use client";

import { useEffect } from "react";

/** Puts `.lab-theme` on <html> while a lab page is open, so menus portalled to <body> take the lab palette. */
export function LabThemeRoot() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("lab-theme");
    return () => root.classList.remove("lab-theme");
  }, []);
  return null;
}
