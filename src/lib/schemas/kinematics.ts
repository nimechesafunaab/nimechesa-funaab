import { z } from "zod";
import type { KinematicsSystem } from "@/types/kinematics";

const id = z.string().min(1).max(64);
const num = z.number();
const positive = z.number().positive();
const expr = z.string().max(200); // parsed safely when used; a bad one is reported, not run
const at = { x: num, y: num };
const pulse = z.object({ amplitude: z.number().min(0).max(1), period: positive }).optional();

export const kinematicsSystemSchema = z
  .object({
    elements: z
      .array(
        z.discriminatedUnion("kind", [
          z.object({ id, pulse, kind: z.literal("uniform"), U: num, angle: num }),
          z.object({ id, pulse, kind: z.literal("source"), q: num, ...at }),
          z.object({ id, pulse, kind: z.literal("vortex"), gamma: num, core: z.number().nonnegative(), ...at }),
          z.object({ id, pulse, kind: z.literal("doublet"), mu: num, angle: num, ...at }),
          z.object({ id, pulse, kind: z.literal("forced"), omega: num, ...at }),
          z.object({ id, pulse, kind: z.literal("shear"), k: num }),
          z.object({
            id,
            pulse,
            kind: z.literal("custom"),
            field: z.discriminatedUnion("given", [
              z.object({ given: z.literal("psi"), psi: expr }),
              z.object({ given: z.literal("phi"), phi: expr }),
              z.object({ given: z.literal("velocity"), u: expr, v: expr, w: expr }),
            ]),
          }),
        ]),
      )
      .max(20),
    loops: z.array(z.object({ id, shape: z.enum(["circle", "rectangle"]), x: num, y: num, w: positive, h: positive })).max(10),
    markers: z.array(z.object({ id, kind: z.enum(["element", "wheel", "rake", "cube"]), x: num, y: num, size: positive })).max(20),
    window: z.object({ x0: num, x1: num, y0: num, y1: num }).refine((w) => w.x1 > w.x0 && w.y1 > w.y0, "The window must have positive width and height."),
    z: num,
    rho: positive,
  })
  .superRefine((sys, ctx) => {
    const ids = [sys.elements, sys.loops, sys.markers].flat().map((it) => it.id);
    const dup = ids.find((v, i) => ids.indexOf(v) !== i);
    if (dup) ctx.addIssue({ code: "custom", message: `Duplicate id "${dup}".` });
  }) satisfies z.ZodType<KinematicsSystem>;
