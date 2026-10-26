import type { Metadata } from "next";
import { CycleSandbox } from "@/components/modules/CycleSandbox";
import Lesson from "@/content/applied-thermodynamics/cycles.mdx";

export const metadata: Metadata = {
  title: "Thermodynamic cycles · MechLab",
  description: "Build Otto, Diesel, Brayton, Carnot and Rankine cycles process by process, with live T-s and P-v diagrams.",
};

export default function CyclesPage() {
  return (
    <main className="flex w-full flex-col">
      <CycleSandbox />
      <article data-chrome className="mx-auto w-full max-w-3xl px-4 pt-4 pb-16">
        <Lesson />
      </article>
    </main>
  );
}
