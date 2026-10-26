import { z } from "zod";
import type { BeamSystem } from "@/types/beam";
import type { Section } from "@/types/section";

const id = z.string().min(1).max(64);
const label = z.string().max(16);
const dim = z.number().positive().max(10); // metres

export const sectionSchema = z
  .discriminatedUnion("kind", [
    z.object({ kind: z.literal("rect"), b: dim, h: dim }),
    z.object({ kind: z.literal("circle"), d: dim }),
    z.object({ kind: z.literal("ibeam"), b: dim, h: dim, tf: dim, tw: dim }),
  ])
  .superRefine((s, ctx) => {
    if (s.kind !== "ibeam") return;
    if (2 * s.tf >= s.h) ctx.addIssue({ code: "custom", message: "Flanges must be thinner than half the depth." });
    if (s.tw > s.b) ctx.addIssue({ code: "custom", message: "The web cannot be wider than the flange." });
  }) satisfies z.ZodType<Section>;

export const beamSystemSchema = z
  .object({
    length: z.number().positive().max(100),
    E: z.number().positive(),
    sigmaY: z.number().positive(),
    section: sectionSchema,
    supports: z
      .array(z.object({ id, label, kind: z.enum(["pin", "roller", "fixed"]), x: z.number() }))
      .max(20),
    pointLoads: z.array(z.object({ id, label, x: z.number(), P: z.number() })).max(50),
    moments: z.array(z.object({ id, label, x: z.number(), M: z.number() })).max(50),
    distributed: z
      .array(z.object({ id, label, x1: z.number(), x2: z.number(), w1: z.number(), w2: z.number() }))
      .max(50),
  })
  .superRefine((sys, ctx) => {
    const inside = (x: number) => x >= 0 && x <= sys.length;
    const ids = [sys.supports, sys.pointLoads, sys.moments, sys.distributed].flat().map((it) => it.id);
    const dup = ids.find((v, i) => ids.indexOf(v) !== i);
    if (dup) ctx.addIssue({ code: "custom", message: `Duplicate id "${dup}".` });
    for (const it of [...sys.supports, ...sys.pointLoads, ...sys.moments]) {
      if (!inside(it.x)) ctx.addIssue({ code: "custom", message: `${it.label} lies outside the beam.` });
    }
    for (const d of sys.distributed) {
      if (!inside(d.x1) || !inside(d.x2) || d.x1 >= d.x2) {
        ctx.addIssue({ code: "custom", message: `${d.label} must start before it ends, within the beam.` });
      }
    }
  }) satisfies z.ZodType<BeamSystem>;
