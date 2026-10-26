import type { ReactNode } from "react";
import { Reveal } from "@/components/site/motion/primitives";
import { cn } from "@/lib/utils";

/** Standard page body section: centred, padded, with an optional mono eyebrow and heading. */
export function Section({
  eyebrow,
  title,
  id,
  className,
  children,
}: {
  eyebrow?: string;
  title?: string;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn("mx-auto w-full max-w-7xl scroll-mt-28 px-5 py-14 sm:px-8 lg:py-20", className)}>
      {(eyebrow || title) && (
        <Reveal>
          {eyebrow && <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">/ {eyebrow}</p>}
          {title && (
            <h2 className="mt-3 mb-8 font-display text-3xl leading-tight font-bold tracking-[-0.02em] text-maroon font-stretch-semi-expanded sm:text-4xl">
              {title}
            </h2>
          )}
        </Reveal>
      )}
      {children}
    </section>
  );
}

/** Shown when a data-driven list has no entries yet. */
export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="rounded-3xl border border-dashed border-rule p-8 text-center text-steel">{children}</p>;
}
