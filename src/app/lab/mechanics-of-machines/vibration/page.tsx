import type { Metadata } from "next";
import { VibrationSandbox } from "@/components/modules/VibrationSandbox";
import Lesson from "@/content/mechanics-of-machines/vibration.mdx";

export const metadata: Metadata = {
  title: "Vibration sandbox · MechLab",
  description: "Build mass–spring–damper systems and watch them vibrate.",
};

export default function VibrationPage() {
  return (
    <main className="flex w-full flex-col">
      <VibrationSandbox />
      <article data-chrome className="mx-auto w-full max-w-3xl px-4 pt-4 pb-16">
        <Lesson />
      </article>
    </main>
  );
}
