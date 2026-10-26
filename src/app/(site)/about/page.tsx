import type { Metadata } from "next";
import { LibraryLink } from "@/components/site/LibraryLink";
import { Reveal } from "@/components/site/motion/primitives";
import { PageHeader } from "@/components/site/PageHeader";
import { PillLink } from "@/components/site/PillLink";
import { Section } from "@/components/site/Section";
import { department } from "@/content/site/department";

export const metadata: Metadata = {
  title: "About · NiMechESa FUNAAB",
  description: `About the ${department.department} at FUNAAB and its student association, NiMechESa FUNAAB.`,
};

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="About"
        title="The department and its association"
        lead={`${department.department}, ${department.college}, ${department.university}.`}
      />
      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-14 sm:px-8 lg:grid-cols-2 lg:py-20">
        {[
          { eyebrow: "The department", title: department.department, body: department.about.department },
          { eyebrow: "The association", title: department.association, body: department.about.association },
        ].map((b, i) => (
          <Reveal key={b.eyebrow} delay={i * 0.1}>
            <article className="h-full rounded-3xl border border-rule bg-white p-6 sm:p-8">
              <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">/ {b.eyebrow}</p>
              <h2 className="mt-3 font-display text-2xl font-bold text-maroon font-stretch-semi-expanded sm:text-3xl">
                {b.title}
              </h2>
              {b.body.map((p) => (
                <p key={p} className="mt-4 leading-relaxed text-steel">
                  {p}
                </p>
              ))}
            </article>
          </Reveal>
        ))}
      </div>
      <Section eyebrow="Get in touch" title="Visit, write, or read" className="pt-0 lg:pt-0">
        <p className="max-w-2xl text-steel">{department.address}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <PillLink href="/contact">Contact us</PillLink>
          <LibraryLink className="py-2.5" />
        </div>
      </Section>
    </>
  );
}
