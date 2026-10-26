import { Mail, MapPin, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LibraryLink } from "@/components/site/LibraryLink";
import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PageHeader } from "@/components/site/PageHeader";
import { Section } from "@/components/site/Section";
import { department } from "@/content/site/department";

export const metadata: Metadata = {
  title: "Contact · NiMechESa FUNAAB",
  description: `Contact NiMechESa FUNAAB, the student association of the ${department.department}, FUNAAB.`,
};

const card = "rounded-3xl border border-rule bg-white p-6 sm:p-8";
const label = "font-mono text-xs tracking-[0.2em] text-fern uppercase";

export default function ContactPage() {
  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title="Get in touch"
        lead="Questions about the department, the association or this site? Write to us and the executives will reply."
      >
        <a
          href={`mailto:${department.email}?subject=${encodeURIComponent("Message from the NiMechESa FUNAAB website")}`}
          className="inline-flex items-center gap-3 rounded-full bg-tangerine py-3 pr-6 pl-5 font-semibold text-ink transition-colors hover:bg-fern hover:text-white"
        >
          <Mail className="size-5" />
          Email the association
        </a>
      </PageHeader>
      <Section>
        <Stagger className="grid gap-5 md:grid-cols-3">
          <StaggerItem className={card}>
            <Mail className="size-6 text-tangerine-700" />
            <p className={`${label} mt-5`}>Email</p>
            <a href={`mailto:${department.email}`} className="mt-2 block font-medium break-all text-ink hover:text-tangerine-700">
              {department.email}
            </a>
            {department.phone && <p className="mt-2 text-steel">{department.phone}</p>}
          </StaggerItem>
          <StaggerItem className={card}>
            <MapPin className="size-6 text-tangerine-700" />
            <p className={`${label} mt-5`}>Address</p>
            <p className="mt-2 leading-relaxed text-ink">{department.address}</p>
          </StaggerItem>
          <StaggerItem className={card}>
            <Users className="size-6 text-tangerine-700" />
            <p className={`${label} mt-5`}>Executives</p>
            <p className="mt-2 leading-relaxed text-steel">
              For association matters, reach the{" "}
              <Link href="/excos" className="font-medium text-ink underline underline-offset-4 hover:text-tangerine-700">
                current executives
              </Link>
              .
            </p>
            <LibraryLink className="mt-5" />
          </StaggerItem>
        </Stagger>
      </Section>
    </>
  );
}
