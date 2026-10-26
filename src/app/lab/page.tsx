import type { Metadata } from "next";
import Link from "next/link";
import { courses } from "@/lib/courses";

export const metadata: Metadata = {
  title: "Lab · MechLab",
  description: "Interactive mechanical engineering sandboxes, course by course.",
};

export default function LabPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← Home
      </Link>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">MechLab</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Interactive sandboxes for mechanical engineering. Build a system, change its parameters and see the effect
        immediately. Each module has a 2D and a 3D view and a presentation mode for the lecture hall.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => (
          <section key={course.slug} className="rounded-xl border bg-card p-4">
            <h2 className="font-semibold">{course.name}</h2>
            <ul className="mt-3 space-y-1.5 text-sm">
              {course.modules.map((m) => (
                <li key={m.name}>
                  {m.href ? (
                    <Link href={m.href} className="font-medium text-primary underline underline-offset-4">
                      {m.name}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">{m.name} (coming soon)</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
