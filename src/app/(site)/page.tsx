import type { Metadata } from "next";
import { ExploreSection } from "@/components/site/sections/ExploreSection";
import { Hero } from "@/components/site/sections/Hero";
import { LatestPosts } from "@/components/site/sections/LatestPosts";
// import { MechLabFeature } from "@/components/site/sections/MechLabFeature";
import { department } from "@/content/site/department";
import { getPosts } from "@/lib/site/blog";
import { Updates } from "@/components/site/sections/Updates";

export const metadata: Metadata = {
  title: "NiMechESa FUNAAB · Mechanical Engineering",
  description: `${department.association}: the student association of the ${department.department}, ${department.university}.`,
};

export default async function HomePage() {
  const posts = await getPosts();
  return (
    <>
      <Hero />
      <ExploreSection />
      <Updates />
      <LatestPosts posts={posts} />
      {/* <MechLabFeature /> */}
    </>
  );
}
