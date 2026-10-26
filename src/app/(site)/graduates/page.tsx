import type { Metadata } from "next";
import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PageHeader } from "@/components/site/PageHeader";
import { PersonCard } from "@/components/site/PersonCard";
import { EmptyNote, Section } from "@/components/site/Section";
import { department } from "@/content/site/department";
import { graduates } from "@/content/site/graduates";

export const metadata: Metadata = {
  title: "Graduates · NiMechESa FUNAAB",
  description: `Alumni of the ${department.department}, FUNAAB, by graduating set.`,
};

const sets = [...new Set(graduates.map((g) => g.set))].sort((a, b) => b - a);

export default function GraduatesPage() {
  return (
    <>
      <PageHeader
        eyebrow="People"
        title="Graduates"
        lead="Our alumni by graduating set, and where their engineering has taken them."
      >
        {sets.length > 1 && (
          <nav aria-label="Graduating sets" className="flex flex-wrap gap-2">
            {sets.map((s) => (
              <a key={s} href={`#set-${s}`} className="rounded-full border border-rule bg-white px-3.5 py-1.5 text-sm font-medium text-ink hover:border-fern">
                {s}
              </a>
            ))}
          </nav>
        )}
      </PageHeader>
      {sets.length ? (
        sets.map((s) => (
          <Section key={s} id={`set-${s}`} eyebrow="Graduating set" title={`Class of ${s}`} className="pb-0 lg:pb-0 last:pb-20">
            <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {graduates
                .filter((g) => g.set === s)
                .map((g, i) => (
                  <StaggerItem key={i} lift>
                    <PersonCard name={g.name} role={`Class of ${g.set}`} body={g.role} photo={g.photo} sample={g.sample} />
                  </StaggerItem>
                ))}
            </Stagger>
          </Section>
        ))
      ) : (
        <Section>
          <EmptyNote>Alumni profiles are coming soon.</EmptyNote>
        </Section>
      )}
    </>
  );
}
