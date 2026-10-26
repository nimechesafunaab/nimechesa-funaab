import { z } from "zod";
import type { FlowTypesSystem } from "@/types/flowTypes";

const id = z.string().min(1).max(64);
const positive = z.number().positive();
const point = z.object({ id, x: z.number().nonnegative(), r: z.number().min(-1).max(1) });

export const flowTypesSystemSchema = z
  .object({
    fluid: z.object({
      name: z.string().max(40),
      rho: positive,
      mu: positive,
      gas: z.object({ k: z.number().gt(1), R: positive, T0: positive }).optional(),
    }),
    sections: z.array(z.object({ id, length: positive, dIn: positive, dOut: positive })).min(1).max(12),
    flow: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("steady"), Q: z.number().nonnegative() }),
      z.object({ kind: z.literal("ramp"), Q0: z.number().nonnegative(), Q1: z.number().nonnegative(), duration: positive }),
      z.object({ kind: z.literal("pulsating"), Q: z.number().nonnegative(), amplitude: z.number().min(0).max(1), period: positive }),
    ]),
    injectors: z.array(point).max(8),
    meters: z.array(point).max(8),
  })
  .superRefine((sys, ctx) => {
    const ids = [sys.sections, sys.injectors, sys.meters].flat().map((it) => it.id);
    const dup = ids.find((v, i) => ids.indexOf(v) !== i);
    if (dup) ctx.addIssue({ code: "custom", message: `Duplicate id "${dup}".` });
  }) satisfies z.ZodType<FlowTypesSystem>;
