import type { Metadata } from "next";
import { FlowTypesSandbox } from "@/components/modules/FlowTypesSandbox";
import Lesson from "@/content/fluid-mechanics/flow-types.mdx";

export const metadata: Metadata = {
  title: "Types of flow · MechLab",
  description: "Reynolds' experiment with live dye: steady and unsteady, uniform and non-uniform, laminar and turbulent, rotational, compressible and 1D/2D/3D flow.",
};

export default function FlowTypesPage() {
  return (
    <main className="flex w-full flex-col">
      <FlowTypesSandbox />
      <article data-chrome className="mx-auto w-full max-w-3xl px-4 pt-4 pb-16">
        <Lesson />
      </article>
    </main>
  );
}
