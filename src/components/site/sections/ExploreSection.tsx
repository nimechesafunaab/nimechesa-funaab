import { Reveal } from "@/components/site/motion/primitives";
import { SectionLinks } from "@/components/site/SectionLinks";
import { department } from "@/content/site/department";

/** The sheet that slides up over the pinned hero (rack teeth along its top edge): a way into every section. */
export function ExploreSection() {
  return (
    <section
      id="explore"
      aria-labelledby="explore-title"
      className="relative z-10 min-h-svh scroll-mt-20 rounded-t-[28px] bg-white shadow-[0_-40px_60px_-40px_rgb(26_20_16/0.3)] pin:-mt-[100svh] sm:rounded-t-[36px]"
    >
      <div aria-hidden className="absolute inset-x-10 -top-3.5 drop-shadow-[0_-2px_1.5px_rgb(26_20_16/0.07)] sm:inset-x-14">
        <div className="rack-edge h-3.5 bg-white" />
      </div>

      <div className="mx-auto max-w-7xl px-5 pt-20 pb-16 sm:px-8 lg:pt-28">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <Reveal className="lg:col-span-8">
            <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">/ 00 — Explore</p>
            <h2
              id="explore-title"
              className="mt-4 font-display text-4xl leading-[1.02] font-bold tracking-[-0.03em] text-maroon font-stretch-semi-expanded sm:text-5xl lg:text-6xl"
            >
              The department, its people and its work.
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-4">
            <p className="leading-relaxed text-steel">{department.about.department[0]}</p>
          </Reveal>
        </div>
        <div className="mt-12">
          <SectionLinks />
        </div>
      </div>
    </section>
  );
}
