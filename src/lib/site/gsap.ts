import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Scroll-pinned motion runs only when this matches. Keep in step with the `pin` variant in globals.css. */
export const PIN_QUERY = "(prefers-reduced-motion: no-preference) and (min-height: 560px)";

export { gsap, ScrollTrigger, useGSAP };
