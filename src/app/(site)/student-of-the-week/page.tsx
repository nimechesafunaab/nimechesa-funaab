import type { Metadata } from "next";
import { Avatar } from "@/components/site/Avatar";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PageHeader } from "@/components/site/PageHeader";
import { SampleBadge } from "@/components/site/SampleBadge";
import { EmptyNote, Section } from "@/components/site/Section";
import { getStudentsOfWeek } from "@/lib/site/students";

export const metadata: Metadata = {
  title: "Student of the week · NiMechESa FUNAAB",
};

const format = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "long",
  timeZone: "Africa/Lagos",
});

export default async function StudentOfWeekPage() {
  const students = await getStudentsOfWeek();

  return (
    <>
      <PageHeader
        eyebrow="Recognition"
        title="Student of the week"
        lead="Celebrating students in the department, newest first."
      />
      <Section>
        {students.length ? (
          <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {students.map((s) => (
              <StaggerItem key={s.id} lift>
                <article className="group relative flex h-full flex-col rounded-3xl border border-rule bg-white p-3 transition-shadow duration-300 hover:shadow-[0_24px_48px_-28px_rgb(26_20_16/0.45)]">
                  <Avatar name={s.name} photo={s.photo_url ?? undefined} />
                  <div className="flex flex-1 flex-col px-2 pt-4 pb-2">
                    <p className="font-mono text-[11px] tracking-[0.18em] text-fern uppercase">
                      Week of {format.format(new Date(s.week_start))}
                    </p>
                    <h2 className="mt-1.5 font-display text-lg leading-snug font-bold text-ink">
                      {s.name}
                    </h2>
                    <p className="mt-0.5 font-mono text-[11px] tracking-[0.12em] text-tangerine-700 uppercase">
                      {s.level}
                    </p>
                    <p className="mt-2.5 text-sm leading-relaxed text-steel">
                      {s.reason}
                    </p>
                    {s.sample && (
                      <div className="mt-auto pt-4">
                        <SampleBadge />
                      </div>
                    )}
                  </div>
                  <GearIcon
                    teeth={10}
                    className="pointer-events-none absolute top-5 right-5 size-6 text-tangerine opacity-0 transition duration-700 ease-out group-hover:rotate-90 group-hover:opacity-100 motion-reduce:transition-none"
                  />
                </article>
              </StaggerItem>
            ))}
          </Stagger>
        ) : (
          <EmptyNote>No student of the week yet.</EmptyNote>
        )}
      </Section>
    </>
  );
}
