import { Reveal } from "@/components/site/motion/primitives";
import { PillLink } from "@/components/site/PillLink";
import { CourseStrip } from "@/components/site/sections/CourseStrip";

/** MechLab on the home page: what it is, and the courses it covers running past. */
export function MechLabFeature() {
  return (
    <section aria-labelledby="mechlab-title" className="border-t border-rule py-14 lg:py-20">
      <div className="mx-auto grid max-w-7xl gap-6 px-5 sm:px-8 lg:grid-cols-12 lg:items-end">
        <Reveal className="lg:col-span-7">
          <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">/ MechLab</p>
          <h2
            id="mechlab-title"
            className="mt-3 font-display text-3xl leading-tight font-bold tracking-[-0.02em] text-maroon font-stretch-semi-expanded sm:text-4xl"
          >
            Every number on the board, live.
          </h2>
          <p className="mt-4 max-w-xl leading-relaxed text-steel">
            Interactive sandboxes for the lecture hall: build a beam, a pipe network, a vibrating system or a power
            cycle, change one value and watch the results respond in 2D and 3D.
          </p>
        </Reveal>
        <Reveal delay={0.12} className="lg:col-span-5 lg:justify-self-end">
          <PillLink href="/lab">Open MechLab</PillLink>
        </Reveal>
      </div>
      <Reveal delay={0.2} y={0} className="mt-10">
        <CourseStrip />
      </Reveal>
    </section>
  );
}
