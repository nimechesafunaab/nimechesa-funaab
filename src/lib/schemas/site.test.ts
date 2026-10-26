import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { department } from "@/content/site/department";
import { excos } from "@/content/site/excos";
import { graduates } from "@/content/site/graduates";
import { lecturers } from "@/content/site/lecturers";
import { projects } from "@/content/site/projects";
import {
  departmentSchema,
  excoSchema,
  graduateSchema,
  lecturerSchema,
  projectSchema,
} from "@/lib/schemas/site";

const publicFile = (p: string) => existsSync(path.join(process.cwd(), "public", p));

describe("site content", () => {
  it("department details are valid", () => {
    expect(() => departmentSchema.parse(department)).not.toThrow();
  });

  it.each([
    ["lecturers", lecturers, lecturerSchema],
    ["excos", excos, excoSchema],
    ["graduates", graduates, graduateSchema],
    ["projects", projects, projectSchema],
  ] as const)("every %s entry is valid", (_, entries, schema) => {
    for (const e of entries) {
      const result = schema.safeParse(e);
      expect(result.success, JSON.stringify(e) + (result.error?.message ?? "")).toBe(true);
    }
  });

  it("every photo points at a file in public/", () => {
    for (const p of [...lecturers, ...excos, ...graduates]) if (p.photo) expect(publicFile(p.photo), p.photo).toBe(true);
  });
});

describe("blog posts", () => {
  const dir = path.join(process.cwd(), "src/content/blog");
  const files = readdirSync(dir).filter((f) => f.endsWith(".mdx"));

  it("there is at least one post (the post route needs one to prerender)", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)("%s has a URL-safe name and a meta export", (file) => {
    expect(file).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*\.mdx$/);
    expect(readFileSync(path.join(dir, file), "utf8")).toMatch(/^export const meta = \{/m);
  });
});
