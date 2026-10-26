import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { cn } from "@/lib/utils";

interface Props {
  href: string;
  children: ReactNode;
  variant?: "primary" | "outline";
  className?: string;
}

/** Pill link whose arrow sits on a gear that turns on hover. Primary is tangerine with ink text (7.4:1), fern with white on hover (5.1:1). */
export function PillLink({ href, children, variant = "primary", className }: Props) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-3 rounded-full py-1.5 pr-1.5 pl-5 text-sm font-semibold text-ink transition-colors duration-300",
        variant === "primary" ? "bg-tangerine hover:bg-fern hover:text-white" : "border border-ink/15 bg-white hover:border-fern",
        className,
      )}
    >
      {children}
      <span className="relative grid size-8 place-items-center text-white">
        <GearIcon
          teeth={12}
          bore={0}
          className="absolute inset-0 size-full text-ink transition-transform duration-700 ease-out group-hover:rotate-[120deg] motion-reduce:transition-none"
        />
        <ArrowUpRight className="relative size-4" strokeWidth={2.5} />
      </span>
    </Link>
  );
}
