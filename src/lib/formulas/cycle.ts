import { fmtParam, fmtTex } from "@/lib/format";
import { stateLabel } from "@/lib/layout/cycle";
import type { CycleResult, CycleSolution } from "@/lib/solvers/cycle";
import type { CycleSystem, Process } from "@/types/cycle";
import type { Formula } from "@/types/ui";

// LaTeX for the cycle formula panel: each process worked with its numbers, then the cycle totals.
// Energies in kJ/kg, temperatures in K.

const unit = (u: string) => `\\;\\text{${u.replace("·", "}\\cdot\\text{")}}`;
const text = (s: string) => `\\text{${s}}`;
const kJ = (J: number) => fmtTex(J / 1e3);
const pct = (f: number) => `${fmtTex(f * 100)}\\%`;

export function cycleFormulas(sys: CycleSystem, result: CycleResult): Formula[] {
  if (!result.ok) return [{ title: "Cannot solve", tex: text(result.message) }];
  return [...sys.processes.flatMap((p, i) => processFormulas(sys, result, p, i)), ...summary(sys, result)];
}

function processFormulas(sys: CycleSystem, sol: CycleSolution, proc: Process, i: number): Formula[] {
  const n = sys.processes.length;
  const [ai, bi] = [i, (i + 1) % n];
  const [a, b] = [sol.states[ai], sol.states[bi]];
  const [A, B] = [ai + 1, bi + 1];
  const r = sol.processes[i];
  const title = `${stateLabel(sys, i)} ${proc.label}`;
  const T = (s: number) => `T_{${s}}`;
  const h = (s: number) => `h_{${s}}`;

  if (sys.fluid.kind === "steam") {
    if (proc.kind === "isentropic") {
      const eta = r.ideal ? proc.efficiency ?? 1 : 1;
      const xText = b.x !== null ? `,\\; x_{${B}} = ${fmtTex(b.x)}` : "";
      const end = r.ideal
        ? b.p > a.p
          ? `h_{${B}s} = ${kJ(r.ideal.h)},\\; ${h(B)} = ${h(A)} + \\frac{h_{${B}s} - ${h(A)}}{\\eta} = ${kJ(a.h)} + \\frac{${kJ(r.ideal.h)} - ${kJ(a.h)}}{${fmtParam(eta)}} = ${kJ(b.h)}`
          : `h_{${B}s} = ${kJ(r.ideal.h)},\\; ${h(B)} = ${h(A)} - \\eta(${h(A)} - h_{${B}s}) = ${kJ(a.h)} - ${fmtParam(eta)}(${kJ(a.h)} - ${kJ(r.ideal.h)}) = ${kJ(b.h)}`
        : `s_{${B}} = s_{${A}} = ${fmtTex(a.s / 1e3)}${unit("kJ/(kg·K)")} \\Rightarrow ${h(B)} = ${kJ(b.h)}`;
      return [
        { title, tex: `${end}${unit("kJ/kg")}${xText}` },
        { title: `${title}: work`, tex: `w = ${h(A)} - ${h(B)} = ${kJ(a.h)} - ${kJ(b.h)} = ${kJ(r.w)}${unit("kJ/kg")}` },
      ];
    }
    if (proc.kind === "throttle") return [{ title, tex: `${h(B)} = ${h(A)} = ${kJ(a.h)}${unit("kJ/kg")}` }];
    const xText = b.x !== null ? `\\quad x_{${B}} = ${fmtTex(b.x)}` : "";
    return [{ title, tex: `q = ${h(B)} - ${h(A)} = ${kJ(b.h)} - ${kJ(a.h)} = ${kJ(r.q)}${unit("kJ/kg")}${xText}` }];
  }

  const { cp, R } = sys.fluid;
  const cv = cp - R;
  const k = cp / cv;
  const piston = sys.mode === "piston";
  const c = piston ? "c_v" : "c_p";
  const cVal = piston ? cv : cp;
  switch (proc.kind) {
    case "isentropic": {
      let temp: string;
      if (r.ideal) {
        const eta = fmtParam(proc.efficiency ?? 1);
        const Ts = `T_{${B}s} = ${T(A)}\\left(\\frac{p_{${B}}}{p_{${A}}}\\right)^{(k-1)/k} = ${fmtTex(r.ideal.T)}`;
        temp =
          b.p > a.p
            ? `${Ts},\\quad ${T(B)} = ${T(A)} + \\frac{T_{${B}s} - ${T(A)}}{\\eta_c} = ${fmtTex(a.T)} + \\frac{${fmtTex(r.ideal.T)} - ${fmtTex(a.T)}}{${eta}} = ${fmtTex(b.T)}`
            : `${Ts},\\quad ${T(B)} = ${T(A)} - \\eta_t(${T(A)} - T_{${B}s}) = ${fmtTex(a.T)} - ${eta}(${fmtTex(a.T)} - ${fmtTex(r.ideal.T)}) = ${fmtTex(b.T)}`;
      } else if (proc.target.kind === "volumeRatio" || (proc.target.kind === "match" && proc.target.property === "v")) {
        temp = `${T(B)} = ${T(A)}\\left(\\frac{v_{${A}}}{v_{${B}}}\\right)^{k-1} = ${fmtTex(a.T)} \\times ${fmtTex(a.v / b.v)}^{${fmtTex(k - 1)}} = ${fmtTex(b.T)}`;
      } else if (proc.target.kind === "temperature" || proc.target.kind === "close") {
        temp = `${T(B)} = ${fmtTex(b.T)}\\;${text("(given)")},\\quad \\frac{v_{${B}}}{v_{${A}}} = \\left(\\frac{${T(A)}}{${T(B)}}\\right)^{1/(k-1)} = ${fmtTex(b.v / a.v)}`;
      } else {
        temp = `${T(B)} = ${T(A)}\\left(\\frac{p_{${B}}}{p_{${A}}}\\right)^{(k-1)/k} = ${fmtTex(a.T)} \\times ${fmtTex(b.p / a.p)}^{${fmtTex((k - 1) / k)}} = ${fmtTex(b.T)}`;
      }
      return [
        { title, tex: `${temp}${unit("K")}` },
        { title: `${title}: work (q = 0)`, tex: `w = ${c}(${T(A)} - ${T(B)}) = ${fmtParam(cVal)} \\times (${fmtTex(a.T)} - ${fmtTex(b.T)}) = ${kJ(r.w)}${unit("kJ/kg")}` },
      ];
    }
    case "isochoric":
      return [{ title, tex: `q = c_v(${T(B)} - ${T(A)}) = ${fmtParam(cv)} \\times (${fmtTex(b.T)} - ${fmtTex(a.T)}) = ${kJ(r.q)}${unit("kJ/kg")},\\quad w = 0` }];
    case "isobaric": {
      const work = piston ? `,\\quad w = p(v_{${B}} - v_{${A}}) = R(${T(B)} - ${T(A)}) = ${kJ(r.w)}${unit("kJ/kg")}` : "";
      return [{ title, tex: `q = c_p(${T(B)} - ${T(A)}) = ${fmtParam(cp)} \\times (${fmtTex(b.T)} - ${fmtTex(a.T)}) = ${kJ(r.q)}${unit("kJ/kg")}${work}` }];
    }
    case "isothermal":
      return [{ title, tex: `q = w = RT\\ln\\frac{v_{${B}}}{v_{${A}}} = ${fmtParam(R)} \\times ${fmtTex(a.T)} \\times \\ln ${fmtTex(b.v / a.v)} = ${kJ(r.q)}${unit("kJ/kg")}` }];
    case "throttle":
      return [{ title, tex: `h_{${B}} = h_{${A}} \\Rightarrow ${T(B)} = ${T(A)} = ${fmtTex(b.T)}${unit("K")}` }];
  }
}

function summary(sys: CycleSystem, sol: CycleSolution): Formula[] {
  const out: Formula[] = [
    {
      title: "Thermal efficiency",
      tex: `\\eta = \\frac{w_{\\text{net}}}{q_{\\text{in}}} = \\frac{${kJ(sol.wNet)}}{${kJ(sol.qIn)}} = ${pct(sol.efficiency)}`,
    },
    {
      title: "Carnot limit between the cycle's extreme temperatures",
      tex: `\\eta_{\\text{Carnot}} = 1 - \\frac{T_{\\min}}{T_{\\max}} = 1 - \\frac{${fmtTex(sol.Tmin)}}{${fmtTex(sol.Tmax)}} = ${pct(sol.carnot)}`,
    },
  ];
  if (sol.mep !== null) {
    const vs = sol.states.map((s) => s.v);
    out.push({
      title: "Mean effective pressure",
      tex: `\\text{MEP} = \\frac{w_{\\text{net}}}{v_{\\max} - v_{\\min}} = \\frac{${kJ(sol.wNet)}}{${fmtTex(Math.max(...vs))} - ${fmtTex(Math.min(...vs))}} = ${fmtTex(sol.mep / 1e3)}${unit("kPa")}`,
    });
  }
  if (sol.backWork !== null) {
    out.push({ title: "Back-work ratio", tex: `r_{bw} = \\frac{|w_{\\text{compressor, pump}}|}{w_{\\text{turbine}}} = ${pct(sol.backWork)}` });
  }
  const check = closedForm(sys, sol);
  if (check) out.push(check);
  return out;
}

// For the textbook ideal cycles, the closed-form efficiency as a check on the step-by-step result.
function closedForm(sys: CycleSystem, sol: CycleSolution): Formula | null {
  if (sys.fluid.kind !== "ideal-gas" || sys.processes.length !== 4) return null;
  const k = sys.fluid.cp / (sys.fluid.cp - sys.fluid.R);
  const kinds = sys.processes.map((p) => p.kind).join(",");
  const reversible = sol.processes.every((p) => p.reversible);
  const [s1, s2, s3] = sol.states;
  if (!reversible) return null;
  if (sys.mode === "piston" && kinds === "isentropic,isochoric,isentropic,isochoric") {
    const r = s1.v / s2.v;
    return { title: "Check: ideal Otto efficiency", tex: `\\eta_{\\text{Otto}} = 1 - \\frac{1}{r^{k-1}} = 1 - \\frac{1}{${fmtTex(r)}^{${fmtTex(k - 1)}}} = ${pct(1 - r ** -(k - 1))}` };
  }
  if (sys.mode === "piston" && kinds === "isentropic,isobaric,isentropic,isochoric") {
    const [r, rc] = [s1.v / s2.v, s3.v / s2.v];
    const eta = 1 - (rc ** k - 1) / (k * (rc - 1) * r ** (k - 1));
    return {
      title: "Check: ideal Diesel efficiency",
      tex: `\\eta_{\\text{Diesel}} = 1 - \\frac{1}{r^{k-1}}\\,\\frac{r_c^k - 1}{k(r_c - 1)},\\quad r = ${fmtTex(r)},\\; r_c = ${fmtTex(rc)} \\Rightarrow ${pct(eta)}`,
    };
  }
  if (sys.mode === "flow" && kinds === "isentropic,isobaric,isentropic,isobaric") {
    const rp = s2.p / s1.p;
    return { title: "Check: ideal Brayton efficiency", tex: `\\eta_{\\text{Brayton}} = 1 - \\frac{1}{r_p^{(k-1)/k}} = 1 - \\frac{1}{${fmtTex(rp)}^{${fmtTex((k - 1) / k)}}} = ${pct(1 - rp ** -((k - 1) / k))}` };
  }
  return null;
}
