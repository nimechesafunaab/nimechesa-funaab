import { Avatar } from "@/components/site/Avatar";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { SampleBadge } from "@/components/site/SampleBadge";

interface Props {
  name: string;
  role: string; // rank, position or graduating set
  body?: string; // citation or current role
  photo?: string;
  sample?: boolean;
}

/** One person: lecturer, exco or graduate. */
export function PersonCard({ name, role, body, photo, sample }: Props) {
  return (
    <article className="group relative flex flex-col rounded-3xl border border-rule bg-white p-3 transition-shadow duration-300 hover:shadow-[0_24px_48px_-28px_rgb(26_20_16/0.45)]">
      <Avatar name={name} photo={photo} />
      <div className="flex flex-1 flex-col px-2 pt-4 pb-2">
        <p className="font-mono text-[11px] tracking-[0.18em] text-fern uppercase">{role}</p>
        <h3 className="mt-1.5 font-display text-lg leading-snug font-bold text-ink">{name}</h3>
        {body && <p className="mt-2 text-sm leading-relaxed text-steel">{body}</p>}
        {sample && (
          <div className="mt-auto pt-4">
            <SampleBadge />
          </div>
        )}
      </div>
      <GearIcon
        teeth={10}
        className="absolute top-5 right-5 size-6 text-tangerine opacity-0 transition duration-700 ease-out group-hover:rotate-90 group-hover:opacity-100 motion-reduce:transition-none"
      />
    </article>
  );
}
