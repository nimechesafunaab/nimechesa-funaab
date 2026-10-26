import type { Metadata } from "next";
import { Stagger, StaggerItem } from "@/components/site/motion/primitives";
import { PageHeader } from "@/components/site/PageHeader";
import { PostCard } from "@/components/site/PostCard";
import { EmptyNote, Section } from "@/components/site/Section";
import { getPosts } from "@/lib/site/blog";

export const metadata: Metadata = {
  title: "Blog · NiMechESa FUNAAB",
  description: "News, events and stories from NiMechESa FUNAAB.",
};

export default async function BlogPage() {
  const posts = await getPosts();
  return (
    <>
      <PageHeader eyebrow="Blog" title="News and stories" lead="Events, announcements and writing from the association." />
      <Section>
        {posts.length ? (
          <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <StaggerItem key={p.slug} lift>
                <PostCard post={p} />
              </StaggerItem>
            ))}
          </Stagger>
        ) : (
          <EmptyNote>The first posts are on their way.</EmptyNote>
        )}
      </Section>
    </>
  );
}
