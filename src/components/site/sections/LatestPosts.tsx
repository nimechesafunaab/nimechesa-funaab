import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PillLink } from "@/components/site/PillLink";
import { PostCard } from "@/components/site/PostCard";
import { Section } from "@/components/site/Section";
import type { Post } from "@/types/site";

/** The three newest posts. Hidden while there are none. */
export function LatestPosts({ posts }: { posts: Post[] }) {
  if (!posts.length) return null;
  return (
    <Section eyebrow="Blog" title="Latest from the association" className="border-t border-rule">
      <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {posts.slice(0, 3).map((p) => (
          <StaggerItem key={p.slug} lift>
            <PostCard post={p} />
          </StaggerItem>
        ))}
      </Stagger>
      <PillLink href="/blog" variant="outline" className="mt-8">
        All posts
      </PillLink>
    </Section>
  );
}
