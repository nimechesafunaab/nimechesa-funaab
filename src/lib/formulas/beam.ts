import { fmtParam, fmtTex, texLabel } from "@/lib/format";
import { resultant, type BeamResult, type BeamSolution } from "@/lib/solvers/beam";
import type { BeamSystem } from "@/types/beam";
import type { Formula } from "@/types/ui";

// LaTeX for the beam formula panel, with the live values substituted in.
// Section and stress use N, mm and MPa, the way most textbooks work them.

const unit = (u: string) => `\\;\\text{${u.replace("·", "}\\cdot\\text{")}}`;
const kN = (N: number) => fmtTex(N / 1000);
const mm = (m: number) => fmtParam(m * 1000);
const sub = (symbol: string, label: string) => `${symbol}_{${texLabel(label)}}`;
const text = (s: string) => `\\text{${s}}`;
/** Joins signed terms, turning "+ -x" into "- x". */
const sum = (terms: string[]) => (terms.length ? terms.join(" + ").replace(/\+ -/g, "- ") : "0");

export function beamFormulas(sys: BeamSystem, result: BeamResult): Formula[] {
  if (!result.stable) return [{ title: "Unstable beam", tex: text(result.message) }];
  return [
    sectionFormula(sys, result),
    ...resultantFormulas(sys),
    ...equilibriumFormulas(sys, result),
    ...stressFormulas(sys, result),
    deflectionFormula(sys, result),
  ];
}

function sectionFormula(sys: BeamSystem, sol: BeamSolution): Formula {
  const s = sys.section;
  const I = `${fmtTex(sol.section.I * 1e12)}${unit("mm")}^4`;
  const c = `c = ${mm(sol.section.c)}${unit("mm")}`;
  switch (s.kind) {
    case "rect":
      return {
        title: "Second moment of area (rectangle)",
        tex: `I = \\frac{bh^3}{12} = \\frac{${mm(s.b)} \\times ${mm(s.h)}^3}{12} = ${I},\\qquad ${c}`,
      };
    case "circle":
      return {
        title: "Second moment of area (solid circle)",
        tex: `I = \\frac{\\pi d^4}{64} = \\frac{\\pi \\times ${mm(s.d)}^4}{64} = ${I},\\qquad ${c}`,
      };
    case "ibeam":
      return {
        title: "Second moment of area (I-section)",
        tex:
          `I = \\frac{bh^3 - (b - t_w)(h - 2t_f)^3}{12} = ` +
          `\\frac{${mm(s.b)} \\times ${mm(s.h)}^3 - (${mm(s.b)} - ${mm(s.tw)})(${mm(s.h)} - 2 \\times ${mm(s.tf)})^3}{12} = ${I},\\qquad ${c}`,
      };
  }
}

function resultantFormulas(sys: BeamSystem): Formula[] {
  return sys.distributed.map((d, i) => {
    const { W, xBar } = resultant(d);
    return {
      title: `Resultant of distributed load ${d.label}`,
      tex:
        `W_{${i + 1}} = \\tfrac{1}{2}(w_a + w_b)(x_b - x_a) = \\tfrac{1}{2}(${kN(d.w1)} + ${kN(d.w2)})(${fmtTex(d.x2)} - ${fmtTex(d.x1)}) = ${kN(W)}${unit("kN")}` +
        `\\quad ${text("at")}\\; \\bar{x} = ${fmtTex(xBar)}${unit("m")}`,
    };
  });
}

// Every downward load as (symbol, value N, x), with distributed loads replaced by their resultants.
function forces(sys: BeamSystem) {
  return [
    ...sys.pointLoads.map((p) => ({ sym: texLabel(p.label), P: p.P, x: p.x })),
    ...sys.distributed.map((d, i) => {
      const { W, xBar } = resultant(d);
      return { sym: `W_{${i + 1}}`, P: W, x: xBar };
    }),
  ];
}

function equilibriumFormulas(sys: BeamSystem, sol: BeamSolution): Formula[] {
  const supports = [...sys.supports].sort((a, b) => a.x - b.x);
  const R = (id: string) => sol.reactions.find((r) => r.supportId === id)!;
  const loads = forces(sys);
  const couples = sys.moments.map((m) => ({ sym: texLabel(m.label), M: m.M }));
  const totalDown = loads.reduce((s, l) => s + l.P, 0);

  if (sol.indeterminacy > 0) {
    const unknowns = sol.indeterminacy + 2;
    const values = supports.flatMap((s) => {
      const r = R(s.id);
      const out = [`${sub("R", s.label)} = ${kN(r.F)}${unit("kN")}`];
      if (s.kind === "fixed") out.push(`${sub("M", s.label)} = ${kN(r.M)}${unit("kN·m")}`);
      return out;
    });
    return [
      {
        title: `Statically indeterminate to degree ${sol.indeterminacy}`,
        tex:
          `${text(`${unknowns} unknown reactions, 2 equilibrium equations`)}\\;\\Rightarrow\\; ` +
          `${text("add compatibility:")}\\; v = 0 ${text(" at each support")}` +
          (supports.some((s) => s.kind === "fixed") ? `,\\; \\theta = 0 ${text(" at fixed ends")}` : ""),
      },
      { title: "Reactions (stiffness method)", tex: values.join(",\\quad ") },
    ];
  }

  const A = supports[0];
  if (A.kind === "fixed") {
    // Cantilever: one fixed support carries everything.
    const d = (x: number) => fmtTex(x - A.x);
    const r = R(A.id);
    return [
      {
        title: "Vertical equilibrium: ΣFy = 0",
        tex: `${sub("R", A.label)} = ${sum(loads.map((l) => l.sym))} = ${sum(loads.map((l) => kN(l.P)))} = ${kN(r.F)}${unit("kN")}`,
      },
      {
        title: `Moments about ${A.label}: ΣM = 0 (counter-clockwise +)`,
        tex:
          `${sub("M", A.label)} = ${sum([...loads.map((l) => `${l.sym}\\,(${d(l.x)})`), ...couples.map((c) => `-${c.sym}`)])} = ` +
          `${sum([...loads.map((l) => `${kN(l.P)}(${d(l.x)})`), ...couples.map((c) => kN(-c.M))])} = ${kN(r.M)}${unit("kN·m")}`,
      },
    ];
  }

  const B = supports[1];
  const d = (x: number) => fmtTex(x - A.x);
  const RA = R(A.id).F;
  const RB = R(B.id).F;
  return [
    {
      title: `Moments about ${A.label}: ΣM = 0 (counter-clockwise +)`,
      tex:
        `${sub("R", B.label)}\\,(${d(B.x)}) = ${sum([...loads.map((l) => `${l.sym}\\,(${d(l.x)})`), ...couples.map((c) => `-${c.sym}`)])} = ` +
        `${sum([...loads.map((l) => `${kN(l.P)}(${d(l.x)})`), ...couples.map((c) => kN(-c.M))])}` +
        `\\;\\Rightarrow\\; ${sub("R", B.label)} = ${kN(RB)}${unit("kN")}`,
    },
    {
      title: "Vertical equilibrium: ΣFy = 0",
      tex:
        `${sub("R", A.label)} = ${sum([...loads.map((l) => l.sym), `-${sub("R", B.label)}`])} = ` +
        `${sum([kN(totalDown), kN(-RB)])} = ${kN(RA)}${unit("kN")}`,
    },
  ];
}

function stressFormulas(sys: BeamSystem, sol: BeamSolution): Formula[] {
  const sag = sol.maxSagging;
  const hog = sol.maxHogging;
  const governing = !hog || (sag && sag.value >= -hog.value) ? sag : hog;
  if (!governing) return [{ title: "Bending moment", tex: `M(x) = 0 ${text(" everywhere: the beam is unloaded")}` }];
  const extremes = [
    sag && `M_{\\max}^{+} = ${kN(sag.value)}${unit("kN·m")}\\;(x = ${fmtTex(sag.x)}${unit("m")})`,
    hog && `M_{\\max}^{-} = ${kN(hog.value)}${unit("kN·m")}\\;(x = ${fmtTex(hog.x)}${unit("m")})`,
  ].filter(Boolean);
  const M_Nmm = Math.abs(governing.value) * 1000;
  return [
    {
      title: "Extreme bending moments (+ sagging, − hogging)",
      tex: extremes.join(",\\qquad "),
    },
    {
      title: "Maximum bending stress",
      tex:
        `\\sigma_{\\max} = \\frac{|M|_{\\max}\\, c}{I} = \\frac{${fmtTex(M_Nmm)} \\times ${mm(sol.section.c)}}{${fmtTex(sol.section.I * 1e12)}} = ` +
        `${fmtTex(sol.sigmaMax / 1e6)}${unit("MPa")}`,
    },
    {
      title: "Factor of safety against yield",
      tex: `n = \\frac{\\sigma_y}{\\sigma_{\\max}} = \\frac{${fmtParam(sys.sigmaY / 1e6)}}{${fmtTex(sol.sigmaMax / 1e6)}} = ${fmtTex(sol.safetyFactor)}`,
    },
  ];
}

function deflectionFormula(sys: BeamSystem, sol: BeamSolution): Formula {
  const { x, value } = sol.maxDeflection;
  return {
    title: "Elastic curve and maximum deflection",
    tex:
      `EI\\,\\frac{d^2 v}{dx^2} = M(x),\\quad EI = ${fmtParam(sys.E / 1e9)}${unit("GPa")} \\times I = ${fmtTex(sol.EI)}${unit("N·m")}^2` +
      `\\qquad v_{\\max} = ${fmtTex(value * 1000)}${unit("mm")}\\;(x = ${fmtTex(x)}${unit("m")})`,
  };
}
