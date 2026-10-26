import type { ReactNode } from "react";
import { Bolt } from "@/components/site/motifs/Bolt";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { Reveal } from "@/components/site/motion/primitives";

interface Props {
  eyebrow: string; // e.g. "People"
  title: string;
  lead?: ReactNode;
  children?: ReactNode; // actions or extra facts under the lead
}

/** Inner-page header: the hero's bolted plate, without the 3D. Its lines rise in one after another. */
export function PageHeader({ eyebrow, title, lead, children }: Props) {
  return (
    <section className="p-2 sm:p-3">
      <div className="relative overflow-hidden rounded-[24px] bg-paper sm:rounded-[32px]">
        <Bolt className="absolute top-4 left-4 size-4 text-ink/25 sm:top-5 sm:left-5" />
        <Bolt className="absolute top-4 right-4 size-4 text-ink/25 sm:top-5 sm:right-5" />
        <GearIcon
          teeth={28}
          bore={7}
          className="pointer-events-none absolute -right-20 -bottom-28 size-96 animate-[spin_90s_linear_infinite] text-tangerine/10 motion-reduce:animate-none sm:-right-10"
        />
        <div className="relative mx-auto max-w-7xl px-5 pt-32 pb-14 sm:px-8 sm:pt-36 lg:pb-20">
          <Reveal y={12}>
            <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">/ {eyebrow}</p>
          </Reveal>
          <Reveal delay={0.06}>
            <h1 className="mt-4 max-w-4xl font-display text-4xl leading-[1.02] font-extrabold tracking-[-0.03em] text-maroon font-stretch-semi-expanded sm:text-5xl lg:text-6xl">
              {title}
            </h1>
          </Reveal>
          {lead && (
            <Reveal delay={0.14}>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-steel sm:text-lg">{lead}</p>
            </Reveal>
          )}
          {children && (
            <Reveal delay={0.22} className="mt-7">
              {children}
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}
