import { z } from "zod";
import type { Scene } from "@/types/scene";

export function toSceneJson<T>(module: string, system: T): string {
  const scene: Scene<T> = { module, version: 1, system };
  return JSON.stringify(scene, null, 2);
}

/** Parses and validates a scene file. Loaded files are untrusted, so every field is checked. */
export function parseScene<T>(
  text: string,
  module: string,
  systemSchema: z.ZodType<T>,
): { ok: true; system: T } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "File is not valid JSON." };
  }
  const result = z
    .object({ module: z.literal(module), version: z.literal(1), system: systemSchema })
    .safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue.path.length ? ` (${issue.path.join(".")})` : "";
    return { ok: false, error: `Not a valid ${module} scene: ${issue.message}${where}` };
  }
  return { ok: true, system: result.data.system };
}
