import { z } from "zod";
import type { Id, PipeSystem } from "@/types/pipe";

const id = z.string().min(1).max(64);
const label = z.string().max(16);
const node = { id, label, x: z.number(), z: z.number() };

/** Why a pipe or pump between a and b is not allowed, or null if it is. */
export function linkProblem(sys: Pick<PipeSystem, "nodes">, a: Id, b: Id) {
  if (!sys.nodes.some((n) => n.id === a) || !sys.nodes.some((n) => n.id === b)) return "Both ends must be nodes.";
  if (a === b) return "Pick two different nodes.";
  return null;
}

export const pipeSystemSchema = z
  .object({
    fluid: z.object({ name: z.string().max(40), rho: z.number().positive(), mu: z.number().positive() }),
    nodes: z
      .array(
        z.discriminatedUnion("kind", [
          z.object({ ...node, kind: z.literal("reservoir") }),
          z.object({ ...node, kind: z.literal("outlet") }),
          z.object({ ...node, kind: z.literal("junction"), demand: z.number() }),
        ]),
      )
      .max(60),
    pipes: z
      .array(
        z.object({
          id,
          label,
          a: id,
          b: id,
          L: z.number().nonnegative(),
          D: z.number().positive(),
          roughness: z.number().nonnegative(),
          f: z.number().nonnegative().optional(),
          minorLosses: z.array(z.object({ name: z.string().max(40), K: z.number().nonnegative() })).max(30),
        }),
      )
      .max(100),
    pumps: z
      .array(
        z.object({
          id,
          label,
          a: id,
          b: id,
          H0: z.number().positive(),
          Qmax: z.number().positive(),
          speed: z.number().positive(),
          Qbep: z.number().positive(),
          etaMax: z.number().positive().max(1),
        }),
      )
      .max(20),
  })
  .superRefine((sys, ctx) => {
    const ids = [sys.nodes, sys.pipes, sys.pumps].flat().map((it) => it.id);
    const dup = ids.find((v, i) => ids.indexOf(v) !== i);
    if (dup) ctx.addIssue({ code: "custom", message: `Duplicate id "${dup}".` });
    for (const link of [...sys.pipes, ...sys.pumps]) {
      const problem = linkProblem(sys, link.a, link.b);
      if (problem) ctx.addIssue({ code: "custom", message: `${link.label}: ${problem}` });
    }
  }) satisfies z.ZodType<PipeSystem>;
