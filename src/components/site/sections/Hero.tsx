"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { motion } from "motion/react";
import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { GearStage } from "@/components/site/hero/GearStage";
import { Bolt } from "@/components/site/motifs/Bolt";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { ScrollBadge } from "@/components/site/motifs/ScrollBadge";
import { EASE, SPRING } from "@/components/site/motion/primitives";
import { PillLink } from "@/components/site/PillLink";
import { LibraryLink } from "@/components/site/LibraryLink";
import { department } from "@/content/site/department";
import { gsap, PIN_QUERY, ScrollTrigger, useGSAP } from "@/lib/site/gsap";
import type { HeroMotion } from "@/types/site";

// Entrance: copy rises in after the headline. Only inner elements move, never the GSAP-pinned stage
// or the [data-hero-*] targets, so the two libraries never write the same transform.
const rise = (delay: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, ease: EASE, delay },
});

/** One headline line, rising out of a mask. */
function Line({ delay, children }: { delay: number; children: ReactNode }) {
  return (
    <span className="-mb-[0.08em] block overflow-hidden pb-[0.08em]">
      <motion.span
        className="block"
        initial={{ y: "105%" }}
        animate={{ y: 0 }}
        transition={{ duration: 0.9, ease: EASE, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}

/**
 * Pinned hero. The track is three screens tall and the stage is pinned for the first two; the next
 * section (pulled up a screen with `pin:-mt-[100svh]`) slides over the stage during the second.
 * Under reduced motion or on short screens there is no pin and the hero scrolls like any section.
 */
export function Hero() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);
  const motionRef = useRef<HeroMotion>({ progress: 0, pointerX: 0, pointerY: 0 });
  const [active, setActive] = useState(true);

  useGSAP(
    () => {
      ScrollTrigger.config({ ignoreMobileResize: true });
      gsap.matchMedia().add(PIN_QUERY, () => {
        gsap
          .timeline({
            defaults: { ease: "none", duration: 1 },
            scrollTrigger: {
              trigger: track.current,
              start: "top top",
              end: "bottom bottom",
              pin: stage.current,
              pinSpacing: false,
              anticipatePin: 1,
              scrub: 0.5,
              onUpdate: (self) => {
                motionRef.current.progress = self.progress;
              },
            },
          })
          .to("[data-hero-title]", { yPercent: -14 }, 0)
          .to("[data-turns]", { rotate: 400, transformOrigin: "50% 50%" }, 0)
          .to("[data-turns-reverse]", { rotate: -400, transformOrigin: "50% 50%" }, 0)
          .to("[data-hero-frame]", { scale: 0.94, duration: 0.5 }, 0.5);

        // Stop rendering the gear once the hero has scrolled out of view.
        ScrollTrigger.create({
          trigger: track.current,
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => setActive(self.isActive),
        });
      });
    },
    { scope: track },
  );

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    motionRef.current.pointerX = ((e.clientX - r.left) / r.width) * 2 - 1;
    motionRef.current.pointerY = ((e.clientY - r.top) / r.height) * 2 - 1;
  };
  const onPointerLeave = () => {
    motionRef.current.pointerX = 0;
    motionRef.current.pointerY = 0;
  };

  return (
    <div ref={track} className="relative pin:h-[300svh]">
      <section
        ref={stage}
        aria-labelledby="hero-title"
        className="relative h-svh min-h-[560px] p-2 sm:p-3"
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
      >
        <div data-hero-frame className="relative h-full overflow-hidden rounded-[24px] bg-paper sm:rounded-[32px]">
          <Bolt className="absolute top-4 left-4 size-4 text-ink/25 sm:top-5 sm:left-5" />
          <Bolt className="absolute top-4 right-4 size-4 text-ink/25 sm:top-5 sm:right-5" />
          <Bolt className="absolute bottom-4 left-4 size-4 text-ink/25 sm:bottom-5 sm:left-5" />
          <Bolt className="absolute right-4 bottom-4 size-4 text-ink/25 sm:right-5 sm:bottom-5" />

          <div className="relative mx-auto flex h-full max-w-7xl flex-col px-5 pt-24 pb-8 sm:px-8 sm:pt-28 lg:grid lg:grid-cols-12 lg:items-center lg:gap-6 lg:pt-20 lg:pb-12">
            <div className="relative z-10 lg:col-span-6">
              <motion.div {...rise(0.05)}>
              <Link
                href="/lab"
                className="group inline-flex items-center gap-2 rounded-full border border-rule bg-white py-1 pr-3 pl-1 text-xs font-medium text-ink transition-colors hover:border-fern"
              >
                <span className="rounded-full bg-fern px-2 py-0.5 font-semibold text-white">New</span>
                MechLab: live engineering sandboxes
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
              </motion.div>

              <h1
                id="hero-title"
                data-hero-title
                className="mt-5 font-display text-[clamp(2.4rem,9.5vw,5.6rem)] leading-[0.95] lg:text-[clamp(3.5rem,6vw,5.25rem)] font-extrabold tracking-[-0.035em] text-maroon font-stretch-semi-expanded"
              >
                <Line delay={0.12}>Engineering,</Line>
                <Line delay={0.22}>
                  set in{" "}
                  <motion.span
                    initial={{ scale: 0, rotate: -120 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ ...SPRING, delay: 0.55 }}
                    className="inline-grid size-[0.82em] translate-y-[0.06em] place-items-center rounded-full bg-tangerine align-baseline text-ink"
                  >
                    <span data-turns-reverse className="grid size-[0.62em]">
                      <GearIcon teeth={10} className="size-full" />
                    </span>
                  </motion.span>{" "}
                  motion.
                </Line>
              </h1>

              <motion.p {...rise(0.4)} className="mt-5 max-w-md text-base leading-relaxed text-steel sm:text-lg">
                {department.association} is the student association of the {department.department} at FUNAAB. Meet
                our lecturers and alumni, browse final-year projects, and follow the department.
              </motion.p>

              <motion.div {...rise(0.5)} className="mt-7 flex flex-wrap gap-3">
                <PillLink href="#explore">Explore the department</PillLink>
                <LibraryLink className="py-2.5" />
              </motion.div>

              <motion.p {...rise(0.6)} className="mt-10 hidden border-l-2 border-fern pl-3 font-mono text-xs leading-relaxed tracking-wider text-steel uppercase sm:block">
                {department.college}
                <br />
                {department.university}
              </motion.p>
            </div>

            {/* Gear: centre lines and a warm halo behind the model, like a part on a drawing sheet. */}
            <div className="relative mt-6 min-h-0 flex-1 lg:col-span-6 lg:mt-0 lg:h-full">
              <div aria-hidden className="absolute inset-0">
                <div className="absolute top-1/2 left-1/2 aspect-square w-[min(90%,40rem)] -translate-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_132_39/0.24),rgb(255_132_39/0.06)_60%,transparent)]" />
                <svg className="absolute inset-0 size-full text-fern/45">
                  <line x1="4%" y1="50%" x2="96%" y2="50%" stroke="currentColor" strokeDasharray="22 5 3 5" />
                  <line x1="50%" y1="4%" x2="50%" y2="96%" stroke="currentColor" strokeDasharray="22 5 3 5" />
                </svg>
              </div>
              <GearStage motion={motionRef} active={active} />
            </div>
          </div>

          <ScrollBadge className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 lg:block" />
        </div>
      </section>
    </div>
  );
}
