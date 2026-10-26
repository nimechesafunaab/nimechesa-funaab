"use client";

import { useEffect, useState } from "react";
import { PageCurtain } from "@/components/site/motion/PageCurtain";

// The template remounts on every navigation inside the site. The first load gets no curtain, so the
// page (and the hero's LCP) paints straight away; every later navigation lifts the curtain off.
let navigated = false;

export default function SiteTemplate({ children }: { children: React.ReactNode }) {
  const [curtain] = useState(() => navigated);
  useEffect(() => {
    navigated = true;
  }, []);

  return (
    <>
      {curtain && <PageCurtain />}
      {children}
    </>
  );
}
