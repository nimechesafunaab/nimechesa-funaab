import { z } from "zod";
import type { Id, VibrationSystem } from "@/types/vibration";

const id = z.string().min(1).max(64);
const label = z.string().max(16);
const vec2 = z.object({ x: z.number(), y: z.number() });

/** Why a spring/damper between a and b is not allowed, or null if it is. */
export function linkProblem(sys: Pick<VibrationSystem, "masses" | "anchors">, a: Id, b: Id) {
  const isMass = (n: Id) => sys.masses.some((m) => m.id === n);
  const isAnchor = (n: Id) => sys.anchors.some((w) => w.id === n);
  if (!(isMass(a) || isAnchor(a)) || !(isMass(b) || isAnchor(b))) return "Both ends must be a mass or a wall.";
  if (a === b) return "Pick two different components.";
  if (isAnchor(a) && isAnchor(b)) return "A link between two walls carries no load.";
  return null;
}

export const vibrationSystemSchema = z
  .object({
    masses: z
      .array(z.object({ id, label, m: z.number().positive(), x0: z.number(), v0: z.number(), pos: vec2 }))
      .max(50),
    anchors: z.array(z.object({ id, pos: vec2 })).max(50),
    springs: z.array(z.object({ id, label, k: z.number().nonnegative(), a: id, b: id })).max(200),
    dampers: z.array(z.object({ id, label, c: z.number().nonnegative(), a: id, b: id })).max(200),
    forces: z
      .array(z.object({ id, label, massId: id, F0: z.number(), omega: z.number().nonnegative() }))
      .max(50),
  })
  .superRefine((sys, ctx) => {
    const ids = [sys.masses, sys.anchors, sys.springs, sys.dampers, sys.forces].flat().map((it) => it.id);
    const dup = ids.find((v, i) => ids.indexOf(v) !== i);
    if (dup) ctx.addIssue({ code: "custom", message: `Duplicate id "${dup}".` });

    for (const link of [...sys.springs, ...sys.dampers]) {
      const problem = linkProblem(sys, link.a, link.b);
      if (problem) ctx.addIssue({ code: "custom", message: `${link.label}: ${problem}` });
    }
    for (const f of sys.forces) {
      if (!sys.masses.some((m) => m.id === f.massId)) {
        ctx.addIssue({ code: "custom", message: `${f.label}: force must act on a mass.` });
      }
    }
  }) satisfies z.ZodType<VibrationSystem>;
