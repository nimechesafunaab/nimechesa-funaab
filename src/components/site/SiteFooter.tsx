import { Mail, MapPin } from "lucide-react";
import Link from "next/link";
import { LibraryLink } from "@/components/site/LibraryLink";
import { Bolt } from "@/components/site/motifs/Bolt";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { department } from "@/content/site/department";
import { nav } from "@/lib/site/content";

const links = nav.flatMap((item) => ("children" in item ? item.children : [item]));

/** Site footer: the association, every page, contact details and the library. */
export function SiteFooter() {
  return (
    <footer className="p-2 sm:p-3">
      <div className="relative overflow-hidden rounded-[24px] bg-paper sm:rounded-[32px]">
        <Bolt className="absolute top-4 left-4 size-4 text-ink/25 sm:top-5 sm:left-5" />
        <Bolt className="absolute top-4 right-4 size-4 text-ink/25 sm:top-5 sm:right-5" />
        <GearIcon
          teeth={24}
          bore={6}
          className="pointer-events-none absolute -right-24 -bottom-24 size-80 text-ink/[0.04]"
        />

        <div className="relative mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-display text-2xl font-bold text-maroon font-stretch-semi-expanded">
              {department.association}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-steel">
              The student association of the {department.department}, {department.university}.
            </p>
            <LibraryLink className="mt-6 px-5 py-3 text-base" />
          </div>

          <nav aria-label="Footer" className="md:col-span-3">
            <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">Pages</p>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-1">
              {[{ label: "Home", href: "/" }, ...links, { label: "MechLab", href: "/lab" }].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-ink hover:text-tangerine-700">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:col-span-4">
            <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">Contact</p>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <a href={`mailto:${department.email}`} className="inline-flex gap-2 text-ink hover:text-tangerine-700">
                  <Mail className="mt-0.5 size-4 shrink-0 text-steel" />
                  {department.email}
                </a>
              </li>
              <li className="flex gap-2 text-steel">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                {department.address}
              </li>
            </ul>
          </div>
        </div>

        <div className="relative mx-auto max-w-7xl border-t border-rule px-5 py-5 text-xs text-steel sm:px-8">
          {department.association} · {department.department}, {department.college}, FUNAAB
        </div>
      </div>
    </footer>
  );
}
