import type { Metadata } from "next";
import { KinematicsSandbox } from "@/components/modules/KinematicsSandbox";
import Lesson from "@/content/fluid-mechanics/kinematics.mdx";

export const metadata: Metadata = {
  title: "Flow kinematics · MechLab",
  description: "Stream function, velocity potential and flow nets, continuity in three dimensions, rotation, vorticity and circulation, live on a flow table.",
};

export default function KinematicsPage() {
  return (
    <main className="flex w-full flex-col">
      <KinematicsSandbox />
      <article data-chrome className="mx-auto w-full max-w-3xl px-4 pt-4 pb-16">
        <Lesson />
      </article>
    </main>
  );
}
