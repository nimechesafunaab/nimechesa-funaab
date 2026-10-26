import { fmtParam, fmtTex, texLabel } from "@/lib/format";
import type { Matrices, ModalResult } from "@/lib/solvers/vibration";
import type { Formula } from "@/types/ui";
import type { Id, VibrationSystem } from "@/types/vibration";

// LaTeX for the formula panel, with the live values substituted in.

const bmatrix = (rows: string[][]) => `\\begin{bmatrix}${rows.map((r) => r.join(" & ")).join(" \\\\ ")}\\end{bmatrix}`;
const vector = (vals: string[]) => `\\begin{Bmatrix}${vals.join(" \\\\ ")}\\end{Bmatrix}`;
const unit = (u: string) => `\\;\\text{${u.replace("·", "}\\cdot\\text{")}}`;

/** Symbolic stiffness/damping matrix: k1 + k2 on the diagonal, −k2 off it. */
function symbolic(dofs: Id[], links: { label: string; a: Id; b: Id }[]): string[][] {
  const index = new Map(dofs.map((id, i) => [id, i]));
  const terms = dofs.map(() => dofs.map(() => [] as string[]));
  for (const l of links) {
    const i = index.get(l.a);
    const j = index.get(l.b);
    const s = texLabel(l.label);
    if (i !== undefined) terms[i][i].push(`+${s}`);
    if (j !== undefined) terms[j][j].push(`+${s}`);
    if (i !== undefined && j !== undefined) {
      terms[i][j].push(`-${s}`);
      terms[j][i].push(`-${s}`);
    }
  }
  return terms.map((row) => row.map((t) => (t.length ? t.join(" ").replace(/^\+/, "") : "0")));
}

const numeric = (A: number[][]) => A.map((row) => row.map(fmtParam));

export function vibrationFormulas(sys: VibrationSystem, mats: Matrices, result: ModalResult, amplitudes: number[][]): Formula[] {
  const n = sys.masses.length;
  if (n === 0) return [];
  return n === 1 ? singleDof(sys, mats, result, amplitudes) : multiDof(sys, mats, result, amplitudes);
}

function singleDof(sys: VibrationSystem, mats: Matrices, result: ModalResult, amplitudes: number[][]): Formula[] {
  const m = mats.M[0][0];
  const k = mats.K[0][0];
  const c = mats.C[0][0];
  const kSym = symbolic(mats.dofs, sys.springs)[0][0];
  const cSym = symbolic(mats.dofs, sys.dampers)[0][0];
  const mSym = texLabel(sys.masses[0].label);
  const keq = sys.springs.length > 1 ? `k_{eq} = ${kSym} = ${fmtParam(k)}${unit("N/m")}` : null;
  const ceq = sys.dampers.length > 1 ? `c_{eq} = ${cSym} = ${fmtParam(c)}${unit("N·s/m")}` : null;
  const kName = sys.springs.length === 1 ? kSym : "k_{eq}";
  const cName = sys.dampers.length === 1 ? cSym : "c_{eq}";
  const { omega: wn, zeta } = result.modes[0];

  const out: Formula[] = [
    {
      title: "Equation of motion",
      tex: `${mSym}\\ddot{x} + ${cName}\\dot{x} + ${kName}x = F(t)`,
    },
  ];
  if (keq || ceq) out.push({ title: "Equivalent elements (parallel)", tex: [keq, ceq].filter(Boolean).join("\\qquad ") });

  if (wn === 0) {
    out.push({ title: "Natural frequency", tex: `\\omega_n = \\sqrt{${kName}/${mSym}} = 0 \\quad\\text{(no spring to ground)}` });
    return out;
  }
  out.push({
    title: "Natural frequency",
    tex: `\\omega_n = \\sqrt{\\frac{${kName}}{${mSym}}} = \\sqrt{\\frac{${fmtParam(k)}}{${fmtParam(m)}}} = ${fmtTex(wn)}${unit("rad/s")}\\qquad f_n = \\frac{\\omega_n}{2\\pi} = ${fmtTex(wn / (2 * Math.PI))}${unit("Hz")}`,
  });

  if (c > 0) {
    const critical = Math.abs(zeta - 1) < 1e-6;
    const regime = critical ? "critically damped" : zeta < 1 ? "underdamped" : "overdamped";
    out.push({
      title: `Damping ratio (${regime})`,
      tex: `\\zeta = \\frac{${cName}}{2\\sqrt{${kName}\\,${mSym}}} = \\frac{${fmtParam(c)}}{2\\sqrt{${fmtParam(k)}\\times${fmtParam(m)}}} = ${fmtTex(zeta)}`,
    });
    if (zeta < 1 && !critical) {
      out.push({
        title: "Damped natural frequency",
        tex: `\\omega_d = \\omega_n\\sqrt{1-\\zeta^2} = ${fmtTex(wn)}\\sqrt{1-${fmtTex(zeta)}^2} = ${fmtTex(wn * Math.sqrt(1 - zeta * zeta))}${unit("rad/s")}`,
      });
    }
  }

  sys.forces.forEach((f, i) => {
    const r = f.omega / wn;
    const F = texLabel(f.label);
    out.push({
      title: `Steady-state amplitude under ${f.label}`,
      tex:
        `r = \\frac{\\omega}{\\omega_n} = \\frac{${fmtParam(f.omega)}}{${fmtTex(wn)}} = ${fmtTex(r)}\\qquad ` +
        `X = \\frac{${F}/${kName}}{\\sqrt{(1-r^2)^2 + (2\\zeta r)^2}} = ` +
        `\\frac{${fmtParam(f.F0)}/${fmtParam(k)}}{\\sqrt{(1-${fmtTex(r)}^2)^2 + (2\\times${fmtTex(zeta)}\\times${fmtTex(r)})^2}} = ${fmtTex(amplitudes[i][0] * 1000)}${unit("mm")}`,
    });
  });
  return out;
}

function multiDof(sys: VibrationSystem, mats: Matrices, result: ModalResult, amplitudes: number[][]): Formula[] {
  const n = mats.dofs.length;
  const hasDamping = sys.dampers.length > 0;
  const out: Formula[] = [
    {
      title: "Equation of motion",
      tex: `\\mathbf{M}\\ddot{\\mathbf{x}} + ${hasDamping ? "\\mathbf{C}\\dot{\\mathbf{x}} + " : ""}\\mathbf{K}\\mathbf{x} = \\mathbf{F}(t)`,
    },
  ];

  // Symbolic matrices get unreadable past 4 DOF, so show numbers only.
  const showSymbolic = n <= 4;
  if (n <= 6) {
    const mDiag = mats.M.map((row, i) => row.map((v, j) => (i === j ? texLabel(sys.masses[i].label) : "0")));
    out.push({
      title: "Mass matrix",
      tex: `\\mathbf{M} = ${showSymbolic ? `${bmatrix(mDiag)} = ` : ""}${bmatrix(numeric(mats.M))}${unit("kg")}`,
    });
    out.push({
      title: "Stiffness matrix",
      tex: `\\mathbf{K} = ${showSymbolic ? `${bmatrix(symbolic(mats.dofs, sys.springs))} = ` : ""}${bmatrix(numeric(mats.K))}${unit("N/m")}`,
    });
    if (hasDamping) {
      out.push({
        title: "Damping matrix",
        tex: `\\mathbf{C} = ${showSymbolic ? `${bmatrix(symbolic(mats.dofs, sys.dampers))} = ` : ""}${bmatrix(numeric(mats.C))}${unit("N·s/m")}`,
      });
    }
  }

  const omegas = result.modes.map((m, i) => `\\omega_{${i + 1}} = ${fmtTex(m.omega)}`).join(",\\;");
  out.push({
    title: "Natural frequencies",
    tex: `\\det\\left(\\mathbf{K} - \\omega^2\\mathbf{M}\\right) = 0 \\;\\Rightarrow\\; ${omegas}${unit("rad/s")}`,
  });
  out.push({
    title: "Mode shapes (largest component = 1)",
    tex: result.modes
      .map((m, i) => `\\boldsymbol{\\phi}_{${i + 1}} = ${vector(m.shape.map((v) => fmtTex(v)))}`)
      .join("\\quad "),
  });
  if (hasDamping) {
    const zetas = result.modes.map((m, i) => `\\zeta_{${i + 1}} = ${m.omega > 0 ? fmtTex(m.zeta) : "\\text{—}"}`).join(",\\;");
    out.push({
      title: result.proportional ? "Modal damping ratios (exact: proportional damping)" : "Modal damping ratios (approximate: damping is not proportional)",
      tex: `\\zeta_i = \\frac{\\boldsymbol{\\phi}_i^T\\mathbf{C}\\,\\boldsymbol{\\phi}_i}{2\\,\\omega_i\\,\\boldsymbol{\\phi}_i^T\\mathbf{M}\\,\\boldsymbol{\\phi}_i} \\;\\Rightarrow\\; ${zetas}`,
    });
  }

  sys.forces.forEach((f, i) => {
    const amps = amplitudes[i].map((a, j) => `X_{${j + 1}} = ${fmtTex(a * 1000)}`).join(",\\;");
    out.push({
      title: `Steady-state amplitudes under ${f.label} (ω = ${fmtParam(f.omega)} rad/s)`,
      tex: `\\mathbf{X} = \\left|\\left(\\mathbf{K} - \\omega^2\\mathbf{M}${hasDamping ? " + i\\omega\\mathbf{C}" : ""}\\right)^{-1}\\mathbf{F}_0\\right| \\;\\Rightarrow\\; ${amps}${unit("mm")}`,
    });
  });
  return out;
}
