import { Mail, MapPin } from "lucide-react";
import Link from "next/link";
import { LibraryLink } from "@/components/site/LibraryLink";
import { Bolt } from "@/components/site/motifs/Bolt";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { department } from "@/content/site/department";
import { nav } from "@/lib/site/content";
import { FaInstagram, FaLinkedinIn, FaXTwitter } from "react-icons/fa6";
import { cacheLife } from "next/cache"; // with your other imports
import Image from "next/image";
import { SecretAdminLink } from "./SecretAdminLink";

async function Year() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

const links = nav.flatMap((item) =>
  "children" in item ? item.children : [item],
);

const socials = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/nimeche_funaab",
    Icon: FaInstagram,
    hover: "hover:border-[#E4405F] hover:bg-[#E4405F]",
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/nimechesa-funaab/",
    Icon: FaLinkedinIn,
    hover: "hover:border-[#0A66C2] hover:bg-[#0A66C2]",
  },
  {
    label: "X (Twitter)",
    href: "https://x.com/NIMecheSAFunaab",
    Icon: FaXTwitter,
    hover: "hover:border-black hover:bg-black",
  },
];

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
            <div className="flex items-center gap-2">
              <Image
                src="/logo.jpeg"
                alt=""
                width={36}
                height={36}
                preload
                className="size-9 rounded-full object-cover"
              />
              <p className="font-display text-2xl font-bold text-maroon font-stretch-semi-expanded">
                {department.association}
              </p>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-steel">
              The student association of the {department.department},{" "}
              {department.university}.
            </p>
            <LibraryLink className="mt-6 px-5 py-3 text-base" />
          </div>

          <nav aria-label="Footer" className="md:col-span-3">
            <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">
              Pages
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-1">
              {[{ label: "Home", href: "/" }, ...links].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-ink hover:text-tangerine-700"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:col-span-4">
            <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">
              Contact
            </p>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <a
                  href={`mailto:${department.email}`}
                  className="inline-flex gap-2 text-ink hover:text-tangerine-700"
                >
                  <Mail className="mt-0.5 size-4 shrink-0 text-steel" />
                  {department.email}
                </a>
              </li>
              <li className="flex gap-2 text-steel">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                {department.address}
              </li>
            </ul>

            {/* socials */}
            <div className="mt-6 border-t border-rule pt-5">
              <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">
                Follow us
              </p>
              <ul className="mt-3 flex gap-3">
                {socials.map(({ label, href, Icon, hover }) => (
                  <li key={href}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`NiMechESa FUNAAB on ${label}`}
                      title={label}
                      className={`grid size-11 place-items-center rounded-full border border-rule bg-white text-ink transition hover:-translate-y-0.5 hover:text-white hover:shadow-md motion-reduce:transform-none ${hover}`}
                    >
                      <Icon aria-hidden className="size-5" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* <div className="relative mx-auto max-w-7xl border-t border-rule px-5 py-5 text-xs text-steel sm:px-8">
          {department.association} · {department.department},{" "}
          {department.college}, FUNAAB
        </div> */}

        <div className="relative mx-auto flex max-w-7xl flex-col gap-1 border-t border-rule px-5 py-5 text-xs text-steel sm:flex-row sm:justify-between sm:px-8">
          <SecretAdminLink>
            © <Year /> {department.association}. All rights reserved.
          </SecretAdminLink>
          <p>
            {department.department}, {department.college}
          </p>
        </div>
      </div>
    </footer>
  );
}
