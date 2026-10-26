import { GearIcon } from "@/components/site/motifs/GearIcon";
import { courses } from "@/lib/courses";

const tiles = courses.map((c) => ({ name: c.name, live: c.modules.filter((m) => m.href).length }));

/**
 * The MechLab courses running past. The list is drawn twice so the loop is seamless; the copy is
 * hidden from screen readers, and under reduced motion the strip becomes a static wrapped list.
 */
export function CourseStrip() {
  return (
    <div className="group overflow-hidden py-2 mask-x-from-90% mask-x-to-100% motion-reduce:mask-none">
      <ul className="flex w-max animate-marquee gap-4 pr-4 group-hover:[animation-play-state:paused] motion-reduce:w-auto motion-reduce:animate-none motion-reduce:flex-wrap">
        {[...tiles, ...tiles].map((t, i) => {
          const copy = i >= tiles.length;
          return (
            <li
              key={i}
              aria-hidden={copy || undefined}
              data-copy={copy || undefined}
              className="flex shrink-0 items-center gap-4 rounded-2xl border border-rule bg-white px-6 py-5 motion-reduce:data-[copy]:hidden"
            >
              <GearIcon teeth={8 + (i % tiles.length) * 2} className="size-7 text-tangerine" />
              <span className="font-display text-lg font-semibold whitespace-nowrap text-ink">{t.name}</span>
              {t.live > 0 ? (
                <span className="rounded-full bg-fern px-2.5 py-0.5 text-xs font-semibold text-white">{t.live} live</span>
              ) : (
                <span className="text-xs whitespace-nowrap text-steel">Coming soon</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
