import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { homeSections } from "@/lib/site/content";

/** The home page's way into every section: folder-tab cards numbered /01 to /06. */
export function SectionLinks() {
  return (
    <Stagger className="grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {homeSections.map((s, i) => (
        <StaggerItem key={s.href} className="relative pt-7" lift>
          {/* Folder tab */}
          <span className="absolute top-0 left-0 rounded-t-2xl border border-b-0 border-rule bg-white px-4 pt-1.5 pb-2 font-mono text-xs text-steel">
            / {String(i + 1).padStart(2, "0")}
          </span>
          <Link
            href={s.href}
            className="group flex h-full flex-col rounded-3xl rounded-tl-none border border-rule bg-white p-6 transition-colors duration-300 hover:border-tangerine hover:bg-tangerine/[0.06]"
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-2xl font-bold text-ink font-stretch-semi-expanded">{s.label}</h3>
              <span className="relative grid size-10 shrink-0 place-items-center text-white">
                <GearIcon
                  teeth={12}
                  bore={0}
                  className="absolute inset-0 size-full text-ink transition-transform duration-700 ease-out group-hover:rotate-[120deg] group-hover:text-tangerine-700 motion-reduce:transition-none"
                />
                <ArrowUpRight className="relative size-4" strokeWidth={2.5} />
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-steel">{s.blurb}</p>
          </Link>
        </StaggerItem>
      ))}
    </Stagger>
  );
}
