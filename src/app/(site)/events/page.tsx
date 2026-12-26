import { Calendar, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PageHeader } from "@/components/site/PageHeader";
import { SampleBadge } from "@/components/site/SampleBadge";
import { EmptyNote, Section } from "@/components/site/Section";
import { department } from "@/content/site/department";
import { getEvents } from "@/lib/site/events";
import type { SiteEvent } from "@/types/site";

export const metadata: Metadata = {
  title: "Events · NiMechESa FUNAAB",
  description: `Major events and activities in the ${department.department}, FUNAAB.`,
};

const format = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "Africa/Lagos",
});

function EventCard({ event }: { event: SiteEvent }) {
  return (
    <article className="group relative flex h-full flex-col rounded-3xl border border-rule bg-white p-6 transition-shadow duration-300 hover:shadow-[0_24px_48px_-28px_rgb(26_20_16/0.45)] sm:p-7">
      <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-fern uppercase">
        <Calendar className="size-3.5 shrink-0 text-tangerine-700" />
        <time dateTime={event.starts_at}>
          {format.format(new Date(event.starts_at))}
        </time>
      </p>
      <h3 className="mt-2.5 font-display text-lg leading-snug font-bold text-ink sm:text-xl">
        {event.title}
      </h3>
      {event.location && (
        <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink/80">
          <MapPin className="size-4 shrink-0 text-tangerine-700" />
          <span>{event.location}</span>
        </p>
      )}
      {event.description && (
        <p className="mt-3 text-sm leading-relaxed text-steel">
          {event.description}
        </p>
      )}
      {event.sample && (
        <div className="mt-auto pt-4">
          <SampleBadge />
        </div>
      )}
      <GearIcon
        teeth={10}
        className="pointer-events-none absolute top-5 right-5 size-6 text-tangerine opacity-0 transition duration-700 ease-out group-hover:rotate-90 group-hover:opacity-100 motion-reduce:transition-none"
      />
    </article>
  );
}

function EventList({ events }: { events: SiteEvent[] }) {
  return (
    <Stagger className="grid gap-5 md:grid-cols-2">
      {events.map((e) => (
        <StaggerItem key={e.id} lift className="h-full">
          <EventCard event={e} />
        </StaggerItem>
      ))}
    </Stagger>
  );
}

export default async function EventsPage() {
  const { upcoming, past } = await getEvents();

  return (
    <>
      <PageHeader
        eyebrow="Calendar"
        title="Events"
        lead="Major events and activities in the department, with dates and venues."
      >
        {upcoming.length > 0 && past.length > 0 && (
          <nav aria-label="Event sections" className="flex flex-wrap gap-2">
            <a
              href="#upcoming"
              className="rounded-full border border-rule bg-white px-3.5 py-1.5 text-sm font-medium text-ink transition-colors hover:border-fern"
            >
              Upcoming
            </a>
            <a
              href="#past"
              className="rounded-full border border-rule bg-white px-3.5 py-1.5 text-sm font-medium text-ink transition-colors hover:border-fern"
            >
              Past
            </a>
          </nav>
        )}
      </PageHeader>
      <Section
        id="upcoming"
        eyebrow="Next"
        title="Upcoming"
        className="pb-0 lg:pb-0 last:pb-20"
      >
        {upcoming.length ? (
          <EventList events={upcoming} />
        ) : (
          <EmptyNote>No upcoming events yet.</EmptyNote>
        )}
      </Section>
      {past.length > 0 && (
        <Section id="past" eyebrow="Archive" title="Past">
          <EventList events={past} />
        </Section>
      )}
    </>
  );
}
