import Image from "next/image";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { cn } from "@/lib/utils";

const initials = (name: string) =>
  name
    .replace(/^((engr|dr|prof|mr|mrs|ms|miss)\.?\s+)+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Square portrait; without a photo, the person's initials on a gear plate. */
export function Avatar({ name, photo, className }: { name: string; photo?: string; className?: string }) {
  return (
    <div className={cn("relative aspect-square overflow-hidden rounded-2xl bg-paper", className)}>
      {photo ? (
        <Image src={photo} alt={name} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 45vw, 90vw" className="object-cover" />
      ) : (
        <>
          <GearIcon teeth={20} bore={5} className="absolute inset-[12%] text-tangerine/15" />
          <span
            aria-hidden
            className="absolute inset-0 grid place-items-center font-display text-4xl font-bold text-maroon/80 font-stretch-semi-expanded"
          >
            {initials(name)}
          </span>
        </>
      )}
    </div>
  );
}
