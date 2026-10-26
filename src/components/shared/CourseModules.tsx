import Link from "next/link";
import { courses } from "@/lib/courses";

/** A course's module list; built modules link to their sandbox. */
export function CourseModules({ slug }: { slug: string }) {
  const course = courses.find((c) => c.slug === slug)!;
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <Link href="/lab" className="text-sm text-muted-foreground hover:text-foreground">
        ← All courses
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">{course.name}</h1>
      <ul className="mt-6 space-y-2">
        {course.modules.map((m) => (
          <li key={m.name} className="rounded-lg border bg-card px-4 py-3">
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
    </main>
  );
}
