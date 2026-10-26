import type { Metadata } from "next";
import { BeamSandbox } from "@/components/modules/BeamSandbox";
import Lesson from "@/content/strength-of-materials/beams.mdx";

export const metadata: Metadata = {
  title: "Beam sandbox · MechLab",
  description: "Build a beam, load it, and see shear force, bending moment, deflection and stress update live.",
};

export default function BeamsPage() {
  return (
    <main className="flex w-full flex-col">
      <BeamSandbox />
      <article data-chrome className="mx-auto w-full max-w-3xl px-4 pt-4 pb-16">
        <Lesson />
      </article>
    </main>
  );
}
