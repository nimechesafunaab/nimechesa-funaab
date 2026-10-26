/** Marks a placeholder entry, so sample content is never mistaken for real people or work. */
export function SampleBadge() {
  return (
    <span className="inline-flex rounded-full border border-dashed border-steel/50 px-2 py-0.5 font-mono text-[10px] tracking-wider text-steel uppercase">
      Sample entry
    </span>
  );
}
