import type { Metadata } from "next";
import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PageHeader } from "@/components/site/PageHeader";
import { ProjectItem } from "@/components/site/ProjectItem";
import { EmptyNote, Section } from "@/components/site/Section";
import { department } from "@/content/site/department";
import { projects } from "@/content/site/projects";

export const metadata: Metadata = {
  title: "Final year projects · NiMechESa FUNAAB",
  description: `Final-year projects in the ${department.department}, FUNAAB: titles, students, supervisors and abstracts.`,
};

const years = [...new Set(projects.map((p) => p.year))].sort((a, b) => b - a);

export default function ProjectsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Work"
        title="Final year projects"
        lead="Every project with its student, supervisor and abstract, newest year first. Open a project to read its abstract."
      >
        {years.length > 1 && (
          <nav aria-label="Years" className="flex flex-wrap gap-2">
            {years.map((y) => (
              <a key={y} href={`#year-${y}`} className="rounded-full border border-rule bg-white px-3.5 py-1.5 text-sm font-medium text-ink hover:border-fern">
                {y}
              </a>
            ))}
          </nav>
        )}
      </PageHeader>
      {years.length ? (
        years.map((y) => (
          <Section key={y} id={`year-${y}`} eyebrow="Year" title={String(y)} className="pb-0 lg:pb-0 last:pb-20">
            <Stagger className="grid gap-4">
              {projects
                .filter((p) => p.year === y)
                .map((p, i) => (
                  <StaggerItem key={i}>
                    <ProjectItem project={p} />
                  </StaggerItem>
                ))}
            </Stagger>
          </Section>
        ))
      ) : (
        <Section>
          <EmptyNote>Final year projects are coming soon.</EmptyNote>
        </Section>
      )}
    </>
  );
}
