import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Bolt } from "@/components/site/motifs/Bolt";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { PillLink } from "@/components/site/PillLink";

const quickLinks = [
  { label: "Lecturers", href: "/lecturers" },
  { label: "Announcements", href: "/announcements" },
  { label: "Events", href: "/events" },
  { label: "Projects", href: "/projects" },
  { label: "Contact", href: "/contact" },
];

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-white p-2 sm:p-3">
      <div className="relative flex flex-1 flex-col overflow-hidden rounded-[24px] bg-paper p-5 sm:rounded-[32px] sm:p-8">
        <Bolt className="absolute top-4 left-4 size-4 text-ink/25 sm:top-5 sm:left-5" />
        <Bolt className="absolute top-4 right-4 size-4 text-ink/25 sm:top-5 sm:right-5" />
        <Bolt className="absolute bottom-4 left-4 size-4 text-ink/25 sm:bottom-5 sm:left-5" />
        <Bolt className="absolute right-4 bottom-4 size-4 text-ink/25 sm:right-5 sm:bottom-5" />

        <GearIcon
          teeth={28}
          bore={7}
          className="pointer-events-none absolute -right-24 -bottom-28 size-96 animate-[spin_90s_linear_infinite] text-tangerine/10 motion-reduce:animate-none sm:-right-12"
        />
        <GearIcon
          teeth={16}
          bore={4}
          className="pointer-events-none absolute -top-16 -left-16 size-56 text-ink/[0.04]"
        />

        <header className="relative mx-auto flex w-full max-w-7xl items-center justify-between pt-2">
          <Link
            href="/"
            className="group inline-flex items-center gap-2.5 rounded-full pr-2"
          >
            <span className="grid size-9 place-items-center rounded-full bg-tangerine text-ink">
              <GearIcon
                teeth={9}
                className="size-6 transition-transform duration-700 ease-out group-hover:rotate-[160deg] motion-reduce:transition-none"
              />
            </span>
            <span className="leading-none">
              <span className="block font-display text-base font-bold tracking-tight text-ink font-stretch-semi-expanded">
                NiMechESa
              </span>
              <span className="block font-mono text-[10px] tracking-[0.25em] text-steel">
                FUNAAB
              </span>
            </span>
          </Link>
        </header>

        <main className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center py-12 text-center">
          <div
            aria-hidden
            className="flex items-center justify-center gap-1 font-display text-[clamp(5.5rem,20vw,9.5rem)] leading-none font-extrabold tracking-[-0.06em] text-maroon font-stretch-semi-expanded sm:gap-2"
          >
            <span>4</span>
            <span className="grid size-[0.82em] place-items-center rounded-full bg-tangerine text-ink">
              <GearIcon
                teeth={10}
                className="size-[0.62em] animate-[spin_18s_linear_infinite] motion-reduce:animate-none"
              />
            </span>
            <span>4</span>
          </div>

          <p className="mt-6 font-mono text-xs tracking-[0.2em] text-fern uppercase">
            / Error 404
          </p>
          <h1 className="mt-3 font-display text-3xl leading-[1.05] font-extrabold tracking-[-0.03em] text-maroon font-stretch-semi-expanded sm:text-5xl">
            Page not found
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-steel">
            This page has moved, been removed, or the address has a typo. Head
            back home or jump to a section below.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <PillLink href="/">Back to home</PillLink>
            <Link
              href="/blog"
              className="group inline-flex items-center gap-2 rounded-full border border-ink/15 bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-fern"
            >
              Read the blog
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <nav aria-label="Popular pages" className="mt-10">
            <p className="font-mono text-[10px] tracking-[0.2em] text-steel uppercase">
              / Quick links
            </p>
            <ul className="mt-3 flex flex-wrap justify-center gap-2">
              {quickLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="inline-flex rounded-full border border-rule bg-white px-4 py-1.5 text-sm font-medium text-ink transition-colors hover:border-fern hover:text-tangerine-700"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </main>
      </div>
    </div>
  );
}
