import type { Metadata } from "next";
import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PageHeader } from "@/components/site/PageHeader";
import { PersonCard } from "@/components/site/PersonCard";
import { EmptyNote, Section } from "@/components/site/Section";
import { department } from "@/content/site/department";
import { excos } from "@/content/site/excos";

export const metadata: Metadata = {
  title: "Excos · NiMechESa FUNAAB",
  description: `The ${department.excoSession} executives of NiMechESa FUNAAB.`,
};

export default function ExcosPage() {
  return (
    <>
      <PageHeader
        eyebrow="People"
        title="Executives"
        lead={`The NiMechESa FUNAAB executive council for the ${department.excoSession} session.`}
      />
      <Section>
        {excos.length ? (
          <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {excos.map((e, i) => (
              <StaggerItem key={i} lift>
                <PersonCard name={e.name} role={e.position} photo={e.photo} sample={e.sample} />
              </StaggerItem>
            ))}
          </Stagger>
        ) : (
          <EmptyNote>The executive council will be listed here.</EmptyNote>
        )}
      </Section>
    </>
  );
}
