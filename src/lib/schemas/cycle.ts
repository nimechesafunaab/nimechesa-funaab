import { z } from "zod";
import type { CycleSystem } from "@/types/cycle";

const positive = z.number().positive();

const target = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pressure"), p: positive }),
  z.object({ kind: z.literal("pressureRatio"), r: positive }),
  z.object({ kind: z.literal("volumeRatio"), r: positive }),
  z.object({ kind: z.literal("temperature"), T: positive }),
  z.object({ kind: z.literal("heat"), q: z.number() }),
  z.object({ kind: z.literal("quality"), x: z.number().min(0).max(1) }),
  z.object({ kind: z.literal("match"), property: z.enum(["p", "v", "T"]), state: z.number().int().min(1) }),
  z.object({ kind: z.literal("close") }),
]);

export const cycleSystemSchema = z
  .object({
    mode: z.enum(["piston", "flow"]),
    fluid: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("ideal-gas"), name: z.string().max(40), cp: positive, R: positive }),
      z.object({ kind: z.literal("steam") }),
    ]),
    start: z.union([z.object({ p: positive, T: positive }), z.object({ p: positive, x: z.number().min(0).max(1) })]),
    processes: z
      .array(
        z.object({
          id: z.string().min(1).max(64),
          label: z.string().max(40),
          device: z.enum(["compressor", "pump", "turbine", "piston", "combustor", "boiler", "heater", "cooler", "condenser", "valve"]),
          kind: z.enum(["isentropic", "isobaric", "isochoric", "isothermal", "throttle"]),
          target,
          efficiency: z.number().positive().max(1).optional(),
        }),
      )
      .min(2)
      .max(20),
  })
  .superRefine((sys, ctx) => {
    const ids = sys.processes.map((pr) => pr.id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "Duplicate process id." });
    sys.processes.forEach((pr) => {
      if (pr.target.kind === "match" && pr.target.state > sys.processes.length) {
        ctx.addIssue({ code: "custom", message: `${pr.label}: state ${pr.target.state} does not exist.` });
      }
    });
    if (sys.fluid.kind === "ideal-gas" && sys.fluid.R >= sys.fluid.cp) ctx.addIssue({ code: "custom", message: "cp must exceed R." });
  }) satisfies z.ZodType<CycleSystem>;
