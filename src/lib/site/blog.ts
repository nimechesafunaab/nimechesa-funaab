import { readdirSync } from "node:fs";
import path from "node:path";
import type { MDXContent } from "mdx/types";
import { postMetaSchema } from "@/lib/schemas/site";
import type { Post } from "@/types/site";

// A post is one MDX file in src/content/blog: `export const meta = {...}` and the body. The file name is the slug.
const DIR = path.join(process.cwd(), "src/content/blog");

export function postSlugs() {
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => f.slice(0, -".mdx".length));
}

async function load(slug: string) {
  if (!postSlugs().includes(slug)) return null;
  const mod = (await import(`@/content/blog/${slug}.mdx`)) as { default: MDXContent; meta: unknown };
  const meta = postMetaSchema.safeParse(mod.meta);
  if (!meta.success) throw new Error(`Blog post "${slug}": ${meta.error.message}`);
  return { post: { slug, ...meta.data } satisfies Post, Content: mod.default };
}

/** A post's validated meta and body, or null for an unknown slug. Invalid meta fails the build. */
export async function getPost(slug: string): Promise<(Post & { Content: MDXContent }) | null> {
  const loaded = await load(slug);
  return loaded && { ...loaded.post, Content: loaded.Content };
}

/** All posts, newest first. */
export async function getPosts(): Promise<Post[]> {
  const loaded = await Promise.all(postSlugs().map(load));
  return loaded.flatMap((l) => (l ? [l.post] : [])).sort((a, b) => b.date.localeCompare(a.date));
}
