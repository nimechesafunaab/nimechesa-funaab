import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PostCover } from "@/components/site/PostCard";
import { SampleBadge } from "@/components/site/SampleBadge";
import { getPost, postSlugs } from "@/lib/site/blog";
import { formatDate } from "@/lib/site/date";

// Every post is prerendered. Unknown slugs 404 (dynamicParams is unavailable with Cache Components).
export function generateStaticParams() {
  return postSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const post = await getPost((await params).slug);
  return post ? { title: `${post.title} · NiMechESa FUNAAB`, description: post.excerpt } : {};
}

// The shell (back link) renders at once; the post streams in, so navigation stays instant.
export default function PostPage({ params }: PageProps<"/blog/[slug]">) {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 pt-32 pb-20 sm:px-8 sm:pt-36">
      <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm font-medium text-steel hover:text-ink">
        <ArrowLeft className="size-4" />
        All posts
      </Link>
      <Suspense fallback={<PostSkeleton />}>
        <PostBody params={params} />
      </Suspense>
    </div>
  );
}

function PostSkeleton() {
  return (
    <div aria-hidden className="mt-6 animate-pulse space-y-4">
      <div className="h-3 w-48 rounded-full bg-paper" />
      <div className="h-12 w-4/5 rounded-2xl bg-paper" />
      <div className="aspect-[16/9] rounded-2xl bg-paper" />
    </div>
  );
}

async function PostBody({ params }: { params: PageProps<"/blog/[slug]">["params"] }) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  const { Content } = post;

  return (
    <article>
      <header className="mt-6">
        <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">
          <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.author}
        </p>
        <h1 className="mt-3 font-display text-4xl leading-[1.05] font-extrabold tracking-[-0.03em] text-maroon font-stretch-semi-expanded sm:text-5xl">
          {post.title}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-steel">{post.excerpt}</p>
        {post.sample && (
          <div className="mt-4">
            <SampleBadge />
          </div>
        )}
      </header>
      <div className="mt-8">
        <PostCover post={post} sizes="(min-width: 768px) 768px, 100vw" priority />
      </div>
      <div className="mt-10 text-ink [&_a]:font-medium [&_a]:text-tangerine-700 [&_a]:underline [&_a]:underline-offset-4 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-maroon [&_li]:leading-7 [&_p]:text-[1.0625rem] [&_p]:leading-8 [&_strong]:text-ink">
        <Content />
      </div>
    </article>
  );
}
