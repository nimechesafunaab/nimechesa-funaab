import { fmtParam, fmtTex, texLabel } from "@/lib/format";
import { G } from "@/lib/solvers/friction";
import { pumpEfficiency, type PipeResult, type PipeSolution } from "@/lib/solvers/pipe";
import type { Id, PipeSystem } from "@/types/pipe";
import type { Formula } from "@/types/ui";

// LaTeX for the pipe formula panel. It works through the selected pipe (or the first one), the
// selected or first pump, and continuity at a selected junction, with live values substituted.

const unit = (u: string) => `\\;\\text{${u.replace("·", "}\\cdot\\text{")}}`;
const text = (s: string) => `\\text{${s}}`;
const H = (label: string) => `H_{${texLabel(label)}}`;

export interface Focus {
  pipeId?: Id;
  pumpId?: Id;
  junctionId?: Id;
}

export function pipeFormulas(sys: PipeSystem, result: PipeResult, focus: Focus): Formula[] {
  if (!result.ok) return [{ title: "Cannot solve", tex: text(result.message) }];
  const out: Formula[] = [
    {
      title: "Energy equation between two points (total head H = p/ρg + V²/2g + z)",
      tex: `\\frac{p_1}{\\rho g} + \\frac{V_1^2}{2g} + z_1 + h_{\\text{pump}} = \\frac{p_2}{\\rho g} + \\frac{V_2^2}{2g} + z_2 + h_f + h_m`,
    },
  ];
  const pipe = sys.pipes.find((p) => p.id === focus.pipeId) ?? sys.pipes[0];
  if (pipe) out.push(...pipeWorking(sys, result, pipe.id));
  const pump = sys.pumps.find((p) => p.id === focus.pumpId) ?? sys.pumps[0];
  if (pump) out.push(...pumpWorking(sys, result, pump.id));
  const junction = sys.nodes.find((n) => n.id === focus.junctionId && n.kind === "junction");
  if (junction) out.push(continuity(sys, result, junction.id));
  return out;
}

function pipeWorking(sys: PipeSystem, sol: PipeSolution, id: Id): Formula[] {
  const pipe = sys.pipes.find((p) => p.id === id)!;
  const r = sol.pipes.find((p) => p.id === id)!;
  const { rho, mu } = sys.fluid;
  const name = `pipe ${pipe.label}`;
  const vh = (r.V * r.V) / (2 * G);
  const regime = r.regime === "given" ? "" : `\\;(${text(r.regime)})`;

  let friction: Formula;
  if (r.regime === "given") {
    friction = { title: `Friction factor, ${name}`, tex: `f = ${fmtParam(r.f)}\\;${text("(given)")}` };
  } else if (r.regime === "laminar") {
    friction = { title: `Friction factor, ${name} (laminar)`, tex: `f = \\frac{64}{Re} = \\frac{64}{${fmtTex(r.Re)}} = ${fmtTex(r.f)}` };
  } else {
    friction = {
      title: `Friction factor, ${name} (Colebrook–White${r.regime === "transitional" ? ", blended with 64/Re: transitional flow" : ""})`,
      tex:
        `\\frac{1}{\\sqrt{f}} = -2\\log_{10}\\left(\\frac{\\varepsilon/D}{3.7} + \\frac{2.51}{Re\\sqrt{f}}\\right),\\quad ` +
        `\\frac{\\varepsilon}{D} = ${fmtTex(pipe.roughness / pipe.D)} \\;\\Rightarrow\\; f = ${fmtTex(r.f)}`,
    };
  }

  const [up, down] = r.Q >= 0 ? [pipe.a, pipe.b] : [pipe.b, pipe.a];
  const label = (nodeId: Id) => sys.nodes.find((n) => n.id === nodeId)!.label;
  const Ks = r.minor.map((m) => fmtParam(m.K));

  return [
    {
      title: `Mean velocity, ${name} (continuity Q = VA)`,
      tex: `V = \\frac{Q}{\\pi D^2/4} = \\frac{${fmtTex(Math.abs(r.Q))}}{\\pi \\times ${fmtParam(pipe.D)}^2/4} = ${fmtTex(r.V)}${unit("m/s")}`,
    },
    {
      title: `Reynolds number, ${name}`,
      tex: `Re = \\frac{\\rho V D}{\\mu} = \\frac{${fmtParam(rho)} \\times ${fmtTex(r.V)} \\times ${fmtParam(pipe.D)}}{${fmtTex(mu)}} = ${fmtTex(r.Re)}${regime}`,
    },
    friction,
    {
      title: `Friction loss, ${name} (Darcy–Weisbach)`,
      tex: `h_f = f\\,\\frac{L}{D}\\,\\frac{V^2}{2g} = ${fmtTex(r.f)} \\times \\frac{${fmtParam(pipe.L)}}{${fmtParam(pipe.D)}} \\times \\frac{${fmtTex(r.V)}^2}{2 \\times 9.81} = ${fmtTex(r.hf)}${unit("m")}`,
    },
    {
      title: `Minor losses, ${name}${r.minor.length ? `: ${r.minor.map((m) => m.name).join(", ")}` : ""}`,
      tex: r.minor.length
        ? `h_m = \\sum K\\,\\frac{V^2}{2g} = (${Ks.join(" + ")}) \\times ${fmtTex(vh)} = ${fmtTex(r.hm)}${unit("m")}`
        : `h_m = 0`,
    },
    {
      title: `Energy balance, ${name} (flow ${label(up)} → ${label(down)})`,
      tex:
        `${H(label(up))} - ${H(label(down))} = h_f + h_m:\\quad ` +
        `${fmtTex(sol.heads[up])} - ${fmtTex(sol.heads[down])} = ${fmtTex(r.hf)} + ${fmtTex(r.hm)}${unit("m")}`,
    },
  ];
}

function pumpWorking(sys: PipeSystem, sol: PipeSolution, id: Id): Formula[] {
  const p = sys.pumps.find((pp) => pp.id === id)!;
  const r = sol.pumps.find((pp) => pp.id === id)!;
  if (r.closed) return [{ title: `Pump ${p.label}`, tex: text(`${p.label} is shut: its shut-off head ${fmtParam(p.speed ** 2 * p.H0)} m is below the head it faces.`) }];
  const { rho } = sys.fluid;
  return [
    {
      title: `Pump ${p.label} curve at the operating point (s = N/N_rated)`,
      tex:
        `H_p = s^2 H_0 - \\frac{H_0}{Q_{\\max}^2}\\,Q^2 = ${fmtParam(p.speed)}^2 \\times ${fmtParam(p.H0)} - \\frac{${fmtParam(p.H0)}}{${fmtParam(p.Qmax)}^2} \\times ${fmtTex(r.Q)}^2 = ${fmtTex(r.H)}${unit("m")}`,
    },
    {
      title: `Pump ${p.label} shaft power`,
      tex:
        `P = \\frac{\\rho g Q H_p}{\\eta} = \\frac{${fmtParam(rho)} \\times 9.81 \\times ${fmtTex(r.Q)} \\times ${fmtTex(r.H)}}{${fmtTex(pumpEfficiency(p, r.Q))}} = ` +
        `${fmtTex(r.power / 1000)}${unit("kW")}`,
    },
  ];
}

function continuity(sys: PipeSystem, sol: PipeSolution, id: Id): Formula {
  const node = sys.nodes.find((n) => n.id === id)!;
  const inflows: number[] = [];
  const outflows: number[] = [];
  const links = [...sys.pipes.map((p) => ({ ...p, Q: sol.pipes.find((r) => r.id === p.id)!.Q })), ...sys.pumps.map((p) => ({ ...p, Q: sol.pumps.find((r) => r.id === p.id)!.Q }))];
  for (const l of links) {
    const into = (l.b === id && l.Q > 0) || (l.a === id && l.Q < 0);
    const outOf = (l.a === id && l.Q > 0) || (l.b === id && l.Q < 0);
    if (into) inflows.push(Math.abs(l.Q) * 1000);
    else if (outOf) outflows.push(Math.abs(l.Q) * 1000);
  }
  const demand = node.kind === "junction" ? node.demand * 1000 : 0;
  const list = (v: number[]) => (v.length ? v.map((q) => fmtTex(q)).join(" + ") : "0");
  return {
    title: `Continuity at ${node.label} (L/s)`,
    tex: `\\sum Q_{\\text{in}} = \\sum Q_{\\text{out}} + q:\\quad ${list(inflows)} = ${list(outflows)}${demand ? ` + ${fmtTex(demand)}` : ""}`,
  };
}
