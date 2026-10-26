"use client";

import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useId, useState } from "react";
import { EASE } from "@/components/site/motion/primitives";
import { SampleBadge } from "@/components/site/SampleBadge";
import type { Project } from "@/types/site";

/** One final-year project; the abstract slides open in place. */
export function ProjectItem({ project: p }: { project: Project }) {
  const [open, setOpen] = useState(false);
  const panel = useId();

  return (
    <article className="rounded-3xl border border-rule bg-white">
      <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:gap-6 sm:p-6">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg leading-snug font-bold text-ink sm:text-xl">{p.title}</h3>
          <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-steel">
            <div>
              <dt className="inline">Student: </dt>
              <dd className="inline text-ink">{p.student}</dd>
            </div>
            <div>
              <dt className="inline">Supervisor: </dt>
              <dd className="inline text-ink">{p.supervisor}</dd>
            </div>
          </dl>
          {p.sample && (
            <div className="mt-3">
              <SampleBadge />
            </div>
          )}
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-paper px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-tangerine/15"
        >
          Abstract
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.3, ease: EASE }}>
            <ChevronDown className="size-4" />
          </motion.span>
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panel}
            key="abstract"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="overflow-hidden"
          >
            <p className="border-t border-rule px-5 py-5 leading-relaxed text-steel sm:px-6">{p.abstract}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
