import type { Metadata } from "next";
import { PipeSandbox } from "@/components/modules/PipeSandbox";
import Lesson from "@/content/fluid-mechanics/pipe-systems.mdx";

export const metadata: Metadata = {
  title: "Pipe systems · MechLab",
  description: "Build pipe networks with pumps and see flows, losses, grade lines and the operating point update live.",
};

export default function PipeSystemsPage() {
  return (
    <main className="flex w-full flex-col">
      <PipeSandbox />
      <article data-chrome className="mx-auto w-full max-w-3xl px-4 pt-4 pb-16">
        <Lesson />
      </article>
    </main>
  );
}
