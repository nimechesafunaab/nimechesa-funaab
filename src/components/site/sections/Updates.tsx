import { ArrowUpRight, Calendar, Megaphone } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/site/Avatar";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { Reveal, Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PillLink } from "@/components/site/PillLink";
import { SampleBadge } from "@/components/site/SampleBadge";
import { Section } from "@/components/site/Section";
import { getAnnouncements } from "@/lib/site/announcements";
import { getEvents } from "@/lib/site/events";
import { getStudentsOfWeek } from "@/lib/site/students";

const format = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeZone: "Africa/Lagos",
});

type Item = { id: number; title: string; date: string };

function Column({
  eyebrow,
  heading,
  href,
  items,
  empty,
  icon: Icon,
}: {
  eyebrow: string;
  heading: string;
  href: string;
  items: Item[];
  empty: string;
  icon: typeof Calendar;
}) {
  return (
    <div className="flex h-full flex-col rounded-3xl border border-rule bg-white p-6 transition-shadow duration-300 hover:shadow-[0_24px_48px_-28px_rgb(26_20_16/0.45)] sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-fern uppercase">
            / {eyebrow}
          </p>
          <h3 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-ink font-stretch-semi-expanded">
            {heading}
          </h3>
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-paper text-tangerine-700">
          <Icon className="size-5" />
        </span>
      </div>

      {items.length ? (
        <ul className="mt-5 grid gap-3">
          {items.map((i) => (
            <li
              key={i.id}
              className="rounded-2xl border border-rule bg-paper/45 px-4 py-3 transition-colors hover:bg-paper"
            >
              <p className="font-mono text-[11px] tracking-[0.14em] text-fern uppercase">
                <time dateTime={i.date}>{format.format(new Date(i.date))}</time>
              </p>
              <p className="mt-1 font-medium leading-snug text-ink">{i.title}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 rounded-2xl border border-dashed border-rule p-6 text-center text-sm text-steel">
          {empty}
        </p>
      )}

      <div className="mt-auto pt-6">
        <PillLink href={href} variant="outline">
          View all
        </PillLink>
      </div>
    </div>
  );
}

export async function Updates() {
  const [{ upcoming }, announcements, [student]] = await Promise.all([
    getEvents(),
    getAnnouncements(),
    getStudentsOfWeek(),
  ]);

  return (
    <Section eyebrow="Latest" title="What's happening" className="border-t border-rule">
      {student && (
        <Reveal>
          <Link
            href="/student-of-the-week"
            className="group relative mb-6 flex flex-col gap-5 overflow-hidden rounded-3xl border border-rule bg-white p-4 transition-shadow duration-300 hover:shadow-[0_24px_48px_-28px_rgb(26_20_16/0.45)] sm:flex-row sm:items-center sm:p-5"
          >
            <Avatar
              name={student.name}
              photo={student.photo_url ?? undefined}
              className="w-full shrink-0 sm:size-32"
            />
            <div className="min-w-0 flex-1 px-1 sm:px-0">
              <p className="font-mono text-[11px] tracking-[0.18em] text-fern uppercase">
                / Student of the week
              </p>
              <h3 className="mt-1.5 font-display text-2xl leading-snug font-bold text-ink font-stretch-semi-expanded group-hover:text-tangerine-700 sm:text-3xl">
                {student.name}
              </h3>
              <p className="mt-0.5 font-mono text-[11px] tracking-[0.12em] text-tangerine-700 uppercase">
                {student.level}
              </p>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-steel sm:text-base">
                {student.reason}
              </p>
              {student.sample && (
                <div className="mt-3">
                  <SampleBadge />
                </div>
              )}
            </div>
            <span className="relative hidden size-10 shrink-0 place-items-center text-white sm:mr-2 sm:grid">
              <GearIcon
                teeth={12}
                bore={0}
                className="absolute inset-0 size-full text-ink transition-transform duration-700 ease-out group-hover:rotate-[120deg] group-hover:text-tangerine-700 motion-reduce:transition-none"
              />
              <ArrowUpRight className="relative size-4" strokeWidth={2.5} />
            </span>
          </Link>
        </Reveal>
      )}

      <Stagger className="grid gap-5 md:grid-cols-2">
        <StaggerItem lift className="h-full">
          <Column
            eyebrow="Calendar"
            heading="Upcoming events"
            href="/events"
            empty="No upcoming events yet."
            icon={Calendar}
            items={upcoming
              .slice(0, 3)
              .map((e) => ({ id: e.id, title: e.title, date: e.starts_at }))}
          />
        </StaggerItem>
        <StaggerItem lift className="h-full">
          <Column
            eyebrow="Notices"
            heading="Announcements"
            href="/announcements"
            empty="No announcements yet."
            icon={Megaphone}
            items={announcements
              .slice(0, 3)
              .map((a) => ({ id: a.id, title: a.title, date: a.published_at }))}
          />
        </StaggerItem>
      </Stagger>
    </Section>
  );
}
