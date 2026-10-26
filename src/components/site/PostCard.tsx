import Image from "next/image";
import Link from "next/link";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { SampleBadge } from "@/components/site/SampleBadge";
import { formatDate } from "@/lib/site/date";
import type { Post } from "@/types/site";

/** Post cover, or a gear plate when the post has none. */
export function PostCover({ post, sizes, priority }: { post: Post; sizes: string; priority?: boolean }) {
  return (
    <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-paper">
      {post.cover ? (
        <Image src={post.cover} alt="" fill sizes={sizes} preload={priority} className="object-cover" />
      ) : (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_60%,rgb(255_132_39/0.28),transparent_60%)]" />
          <GearIcon teeth={26} bore={6} className="absolute -right-[8%] -bottom-[30%] w-[62%] text-ink/[0.07]" />
          <GearIcon teeth={14} bore={3.5} className="absolute top-[14%] left-[10%] w-[22%] text-tangerine/45" />
        </>
      )}
    </div>
  );
}

/** Blog post card for lists. */
export function PostCard({ post }: { post: Post }) {
  return (
    <article className="group relative flex flex-col rounded-3xl border border-rule bg-white p-3 transition-shadow duration-300 hover:shadow-[0_24px_48px_-28px_rgb(26_20_16/0.45)]">
      <PostCover post={post} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
      <div className="flex flex-1 flex-col px-2 pt-4 pb-2">
        <p className="font-mono text-[11px] tracking-[0.18em] text-fern uppercase">
          <time dateTime={post.date}>{formatDate(post.date)}</time>
        </p>
        <h3 className="mt-1.5 font-display text-lg leading-snug font-bold text-ink">
          <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-tangerine-700">
            {post.title}
          </Link>
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-steel">{post.excerpt}</p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4 text-xs text-steel">
          <span>By {post.author}</span>
          {post.sample && <SampleBadge />}
        </div>
      </div>
    </article>
  );
}
