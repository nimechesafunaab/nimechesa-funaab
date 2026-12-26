import { FileText } from "lucide-react";
import type { Metadata } from "next";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PageHeader } from "@/components/site/PageHeader";
import { SampleBadge } from "@/components/site/SampleBadge";
import { EmptyNote, Section } from "@/components/site/Section";
import { getAnnouncements } from "@/lib/site/announcements";

export const metadata: Metadata = {
  title: "Announcements · NiMechESa FUNAAB",
  description: "Announcements and memos from NiMechESa FUNAAB.",
};

const format = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "long",
  timeZone: "Africa/Lagos",
});

export default async function AnnouncementsPage() {
  const items = await getAnnouncements();

  return (
    <>
      <PageHeader
        eyebrow="Notices"
        title="Announcements"
        lead="Announcements and memos, newest first."
      />
      <Section>
        {items.length ? (
          <Stagger className="grid gap-5">
            {items.map((a) => (
              <StaggerItem key={a.id} lift>
                <article className="group relative flex flex-col rounded-3xl border border-rule bg-white p-6 transition-shadow duration-300 hover:shadow-[0_24px_48px_-28px_rgb(26_20_16/0.45)] sm:p-7">
                  <p className="font-mono text-[11px] tracking-[0.18em] text-fern uppercase">
                    <time dateTime={a.published_at}>
                      {format.format(new Date(a.published_at))}
                    </time>
                  </p>
                  <h2 className="mt-2 max-w-3xl font-display text-xl leading-snug font-bold text-ink sm:text-2xl">
                    {a.title}
                  </h2>
                  <p className="mt-3 max-w-4xl whitespace-pre-line text-sm leading-relaxed text-steel sm:text-base">
                    {a.body}
                  </p>
                  {(a.file_url || a.sample) && (
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      {a.file_url && (
                        <a
                          href={a.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-tangerine/15"
                        >
                          <FileText className="size-4 text-tangerine-700" />
                          Open memo (PDF)
                        </a>
                      )}
                      {a.sample && <SampleBadge />}
                    </div>
                  )}
                  <GearIcon
                    teeth={10}
                    className="pointer-events-none absolute top-5 right-5 size-6 text-tangerine opacity-0 transition duration-700 ease-out group-hover:rotate-90 group-hover:opacity-100 motion-reduce:transition-none"
                  />
                </article>
              </StaggerItem>
            ))}
          </Stagger>
        ) : (
          <EmptyNote>No announcements yet.</EmptyNote>
        )}
      </Section>
    </>
  );
}
