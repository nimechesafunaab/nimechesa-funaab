"use client";

import { MotionConfig, motion, type Variants } from "motion/react";
import type { ReactNode } from "react";

/** One easing for the whole site: quick out, long settle, like a part coming to rest. */
export const EASE = [0.22, 1, 0.36, 1] as const;
export const SPRING = { type: "spring", stiffness: 380, damping: 30, mass: 0.8 } as const;

// Reveals fire once, a little before the element is fully on screen.
const VIEWPORT = { once: true, margin: "0px 0px -12% 0px" } as const;

/** Site-wide motion settings: with "reduce motion" on, transforms are skipped and only fades remain. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/** Fades and rises into place the first time it scrolls into view. */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 24,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

const list: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } } };
const item: Variants = {
  hidden: { opacity: 0, y: 28, rotate: -1.2 },
  shown: { opacity: 1, y: 0, rotate: 0, transition: { duration: 0.65, ease: EASE } },
};

/** A list whose items stagger in as it scrolls into view (use with StaggerItem). */
export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.ul className={className} variants={list} initial="hidden" whileInView="shown" viewport={VIEWPORT}>
      {children}
    </motion.ul>
  );
}

/** One staggered item; `lift` raises it slightly on hover, like a card picked off the bench. */
export function StaggerItem({ children, className, lift }: { children: ReactNode; className?: string; lift?: boolean }) {
  return (
    <motion.li className={className} variants={item} whileHover={lift ? { y: -6, transition: SPRING } : undefined}>
      {children}
    </motion.li>
  );
}
