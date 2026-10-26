import type { Metadata } from "next";
import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PageHeader } from "@/components/site/PageHeader";
import { PersonCard } from "@/components/site/PersonCard";
import { EmptyNote, Section } from "@/components/site/Section";
import { department } from "@/content/site/department";
import { lecturers } from "@/content/site/lecturers";
import { lecturerRanks } from "@/types/site";

export const metadata: Metadata = {
  title: "Lecturers · NiMechESa FUNAAB",
  description: `Lecturers of the ${department.department}, FUNAAB: rank, specialisation and research interests.`,
};

// Most senior first; entries keep their file order within a rank.
const sorted = lecturers
  .map((l, i) => ({ l, i }))
  .sort((a, b) => lecturerRanks.indexOf(a.l.rank) - lecturerRanks.indexOf(b.l.rank) || a.i - b.i)
  .map(({ l }) => l);

export default function LecturersPage() {
  return (
    <>
      <PageHeader
        eyebrow="People"
        title="Lecturers"
        lead="The academic staff of the department: who they are, their rank and what they work on."
      />
      <Section>
        {sorted.length ? (
          <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sorted.map((l, i) => (
              <StaggerItem key={i} lift>
                <PersonCard name={l.name} role={l.rank} body={l.citation} photo={l.photo} sample={l.sample} />
              </StaggerItem>
            ))}
          </Stagger>
        ) : (
          <EmptyNote>Lecturer profiles are coming soon.</EmptyNote>
        )}
      </Section>
    </>
  );
}
