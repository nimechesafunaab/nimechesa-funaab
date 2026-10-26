"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { EASE } from "@/components/site/motion/primitives";

/**
 * Page transition: a paper plate, rack teeth along its lower edge, that lifts off the new page while a
 * gear turns at its centre. It sits under the header, so the navigation stays put. Removed once it has lifted.
 */
export function PageCurtain() {
  const reduce = useReducedMotion();
  const [done, setDone] = useState(false);
  if (reduce || done) return null;

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-40 bg-paper"
      initial={{ y: "0%" }}
      animate={{ y: "-104%" }}
      transition={{ duration: 0.7, ease: EASE, delay: 0.12 }}
      onAnimationComplete={() => setDone(true)}
    >
      <div className="rack-edge absolute inset-x-0 top-full h-3.5 rotate-180 bg-paper" />
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-1/2 text-tangerine"
        initial={{ rotate: 0, scale: 1 }}
        animate={{ rotate: 140, scale: 0.85 }}
        transition={{ duration: 0.8, ease: EASE }}
      >
        <GearIcon teeth={14} bore={4} className="size-16" />
      </motion.div>
    </motion.div>
  );
}
