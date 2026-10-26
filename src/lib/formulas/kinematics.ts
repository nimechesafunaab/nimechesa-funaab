import { fmtParam, fmtTex } from "@/lib/format";
import { cylinders } from "@/lib/layout/kinematics";
import { fieldProblem, isThreeD, kinematicsAt, loopIntegrals, potentials, strength } from "@/lib/solvers/kinematics";
import type { FlowElement, Id, KinematicsSystem } from "@/types/kinematics";
import type { Formula } from "@/types/ui";

// LaTeX for the kinematics formula panel (Bansal's signs), worked at the probe point with live
// values: velocity from ψ and φ, continuity, the four types of motion, acceleration, the slopes
// of the flow net, circulation and outflow round a loop, and the elementary flows in use.

const text = (s: string) => `\\text{${s}}`;
const n = (v: number) => fmtTex(v, 4);
const paren = (v: number) => (v < 0 ? `(${n(v)})` : n(v));

export interface Focus {
  probe: { x: number; y: number };
  loopId?: Id;
}

/** A typed expression as LaTeX: powers grouped, functions upright, pi as π. */
export function texOfExpr(src: string): string {
  let s = src.replace(/\*\*/g, "^").replace(/×/g, "*").replace(/−/g, "-").replace(/÷/g, "/");
  // x^(a + b) → x^{a + b}; x^2.5 → x^{2.5}
  let out = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== "^") {
      out += s[i];
      continue;
    }
    const rest = s.slice(i + 1).trimStart();
    const skipped = s.length - (i + 1) - rest.length;
    if (rest[0] === "(") {
      let depth = 0;
      let j = 0;
      for (; j < rest.length; j++) {
        if (rest[j] === "(") depth++;
        else if (rest[j] === ")" && --depth === 0) break;
      }
      out += `^{${rest.slice(1, j)}}`;
      i += skipped + j + 1;
    } else {
      const m = /^-?[A-Za-z0-9.]+/.exec(rest)?.[0] ?? rest[0] ?? "";
      out += `^{${m}}`;
      i += skipped + m.length;
    }
  }
  s = out.replace(/\b(sinh|cosh|tanh|asin|acos|atan2|atan|sin|cos|tan|exp|ln|log|sqrt|abs)\b/g, "\\operatorname{$1}").replace(/\bpi\b/g, "\\pi ").replace(/\*/g, "\\cdot ");
  return s;
}

export function kinematicsFormulas(sys: KinematicsSystem, t: number, focus: Focus): Formula[] {
  const problem = fieldProblem(sys);
  if (problem) return [{ title: "Cannot evaluate the typed field", tex: text(problem.replace(/[{}\\^_#&%$]/g, "")) }];
  if (sys.elements.length === 0) return [{ title: "No flow yet", tex: text("Add an elementary flow or type a field.") }];

  const { x, y } = focus.probe;
  const z = sys.z;
  const threeD = isThreeD(sys);
  const k = kinematicsAt(sys, x, y, z, t);
  const [u, v, w] = k.V;
  const [[ux, uy, uz], [vx, vy, vz], [wx, wy, wz]] = k.grad;
  const { psi, phi } = potentials(sys, t);
  const P = threeD ? `(${fmtParam(x)}, ${fmtParam(y)}, ${fmtParam(z)})` : `(${fmtParam(x)}, ${fmtParam(y)})`;
  const out: Formula[] = [];

  out.push(
    psi
      ? {
          title: `Velocity at P${P} from the stream function (Bansal: u = −∂ψ/∂y, v = ∂ψ/∂x)`,
          tex: `\\psi = ${n(k.psi)},\\quad u = -\\frac{\\partial \\psi}{\\partial y} = ${n(u)},\\quad v = \\frac{\\partial \\psi}{\\partial x} = ${n(v)}`,
        }
      : {
          title: `Velocity at P${P}`,
          tex: `u = ${n(u)},\\quad v = ${n(v)}${threeD ? `,\\quad w = ${n(w)}` : ""}\\quad ${text("(no stream function: the plane flow breaks continuity)")}`,
        },
    phi
      ? {
          title: "Velocity potential (Bansal: u = −∂φ/∂x, v = −∂φ/∂y): it exists because the flow is irrotational",
          tex: `\\phi = ${n(k.phi)},\\quad u = -\\frac{\\partial \\phi}{\\partial x} = ${n(u)},\\quad v = -\\frac{\\partial \\phi}{\\partial y} = ${n(v)}${threeD ? `,\\quad w = -\\frac{\\partial \\phi}{\\partial z} = ${n(w)}` : ""}`,
        }
      : { title: "Velocity potential", tex: `${text("No velocity potential: the flow is rotational, so no ")}\\phi${text(" gives ")}\\mathbf{V} = -\\nabla\\phi` },
    {
      title: "Resultant velocity",
      tex: threeD ? `V = \\sqrt{u^2 + v^2 + w^2} = \\sqrt{${paren(u)}^2 + ${paren(v)}^2 + ${paren(w)}^2} = ${n(k.speed)}` : `V = \\sqrt{u^2 + v^2} = \\sqrt{${paren(u)}^2 + ${paren(v)}^2} = ${n(k.speed)}`,
    },
    {
      title: `Continuity (incompressible, ${threeD ? "three" : "two"} dimensions)`,
      tex: threeD
        ? `\\frac{\\partial u}{\\partial x} + \\frac{\\partial v}{\\partial y} + \\frac{\\partial w}{\\partial z} = ${n(ux)} + ${paren(vy)} + ${paren(wz)} = ${n(k.divergence)}`
        : `\\frac{\\partial u}{\\partial x} + \\frac{\\partial v}{\\partial y} = ${n(ux)} + ${paren(vy)} = ${n(k.divergence)}`,
    },
    {
      title: "Linear deformation (rate of stretching)",
      tex: `\\frac{\\partial u}{\\partial x} = ${n(ux)},\\quad \\frac{\\partial v}{\\partial y} = ${n(vy)}${threeD ? `,\\quad \\frac{\\partial w}{\\partial z} = ${n(wz)}` : ""}`,
    },
    {
      title: "Angular deformation (shear strain rate)",
      tex: `\\frac{1}{2}\\left(\\frac{\\partial v}{\\partial x} + \\frac{\\partial u}{\\partial y}\\right) = \\frac{1}{2}\\left(${n(vx)} + ${paren(uy)}\\right) = ${n(k.angular[0])}`,
    },
    {
      title: "Rotation and vorticity (vorticity = 2 × rotation)",
      tex:
        `\\omega_z = \\frac{1}{2}\\left(\\frac{\\partial v}{\\partial x} - \\frac{\\partial u}{\\partial y}\\right) = \\frac{1}{2}\\left(${n(vx)} - ${paren(uy)}\\right) = ${n(k.rotation[2])},\\quad 2\\omega_z = ${n(2 * k.rotation[2])}` +
        (threeD ? `,\\quad \\omega_x = \\frac{1}{2}\\left(\\frac{\\partial w}{\\partial y} - \\frac{\\partial v}{\\partial z}\\right) = ${n(k.rotation[0])},\\quad \\omega_y = \\frac{1}{2}\\left(\\frac{\\partial u}{\\partial z} - \\frac{\\partial w}{\\partial x}\\right) = ${n(k.rotation[1])}` : ""),
    },
  );

  const accel = (name: string, comp: string, d: [number, number, number], local: number, total: number) =>
    `a_${name} = \\frac{\\partial ${comp}}{\\partial t} + u\\frac{\\partial ${comp}}{\\partial x} + v\\frac{\\partial ${comp}}{\\partial y}${threeD ? ` + w\\frac{\\partial ${comp}}{\\partial z}` : ""} = ` +
    `${n(local)} + ${paren(u)}${paren(d[0])} + ${paren(v)}${paren(d[1])}${threeD ? ` + ${paren(w)}${paren(d[2])}` : ""} = ${n(total)}`;
  out.push({
    title: "Acceleration: local (∂/∂t) plus convective",
    tex: [
      accel("x", "u", [ux, uy, uz], k.local[0], k.acceleration[0]),
      accel("y", "v", [vx, vy, vz], k.local[1], k.acceleration[1]),
      ...(threeD ? [accel("z", "w", [wx, wy, wz], k.local[2], k.acceleration[2])] : []),
      `|a| = ${n(Math.hypot(...k.acceleration))}`,
    ].join(" \\\\ "),
  });

  if (psi && phi && Math.abs(u) > 1e-12 && Math.abs(v) > 1e-12) {
    out.push({
      title: "Flow net: streamlines and equipotentials cross at right angles",
      tex: `\\left.\\frac{dy}{dx}\\right|_{\\psi} = \\frac{v}{u} = ${n(v / u)},\\quad \\left.\\frac{dy}{dx}\\right|_{\\phi} = -\\frac{u}{v} = ${n(-u / v)},\\quad \\text{product} = -1`,
    });
  }

  const loop = sys.loops.find((l) => l.id === focus.loopId) ?? sys.loops[0];
  if (loop) {
    const r = loopIntegrals(sys, loop, t);
    const i = sys.loops.indexOf(loop) + 1;
    out.push(
      { title: `Circulation round loop ${i} (anticlockwise) and Stokes' theorem`, tex: `\\Gamma = \\oint \\mathbf{V}\\cdot d\\mathbf{s} = ${n(r.circulation)},\\qquad \\iint 2\\omega_z\\, dA = ${n(r.enclosedVorticity)}` },
      { title: `Net outflow through loop ${i}: zero unless it encloses a source or sink`, tex: `\\oint \\mathbf{V}\\cdot\\mathbf{n}\\, ds = ${n(r.outflow)},\\qquad \\textstyle\\sum q_{\\text{inside}} = ${n(r.enclosedSources)}` },
    );
  }

  for (const el of sys.elements) out.push(elementFormula(el, t));

  for (const c of cylinders(sys)) {
    const U = sys.elements.find((e) => e.kind === "uniform") as Extract<FlowElement, { kind: "uniform" }>;
    const d = sys.elements.find((e) => e.id === c.id) as Extract<FlowElement, { kind: "doublet" }>;
    const [Us, mus] = [U.U * strength(U, t), d.mu * strength(d, t)];
    out.push({
      title: "Cylinder: radius from the doublet, and the surface speed",
      tex: `a = \\sqrt{\\frac{\\mu}{2\\pi U}} = \\sqrt{\\frac{${n(mus)}}{2\\pi \\times ${n(Us)}}} = ${n(Math.sqrt(mus / (2 * Math.PI * Us)))},\\quad u_\\theta = 2U\\sin\\theta \\le 2U = ${n(2 * Us)}`,
    });
    if (c.spin !== 0) {
      // Γ is anticlockwise-positive, as everywhere here: a clockwise Γ (< 0) lifts a stream moving in +x.
      const vortex = sys.elements.find((e) => e.kind === "vortex" && e.x === c.x && e.y === c.y)!;
      const G = c.spin * strength(vortex, t);
      const sin = G / (4 * Math.PI * Us * c.a);
      const L = -sys.rho * Us * G;
      out.push({
        title: "Spinning cylinder: stagnation points and lift (Kutta–Joukowski), per unit span",
        tex:
          `\\sin\\theta_s = \\frac{\\Gamma}{4\\pi U a} = \\frac{${n(G)}}{4\\pi \\times ${n(Us)} \\times ${n(c.a)}} = ${n(sin)}${Math.abs(sin) > 1 ? "\\;" + text("(beyond 1: the stagnation point leaves the surface)") : ""},\\quad ` +
          `L = -\\rho U \\Gamma = ${n(L)}\\;${text(L > 0 ? "(upwards)" : "(downwards)")}`,
      });
    }
  }

  const sources = sys.elements.filter((e): e is Extract<FlowElement, { kind: "source" }> => e.kind === "source");
  const streams = sys.elements.filter((e): e is Extract<FlowElement, { kind: "uniform" }> => e.kind === "uniform");
  if (sources.length === 1 && streams.length === 1 && sources[0].q > 0 && cylinders(sys).length === 0) {
    const [q, U] = [sources[0].q * strength(sources[0], t), streams[0].U * strength(streams[0], t)];
    out.push({
      title: "Rankine half-body: stagnation point and width",
      tex: `x_s = -\\frac{q}{2\\pi U} = -\\frac{${n(q)}}{2\\pi \\times ${n(U)}} = ${n(-q / (2 * Math.PI * U))}\\;${text("from the source")},\\quad y_{\\max} = \\frac{q}{2U} = ${n(q / (2 * U))}`,
    });
  }
  return out;
}

function elementFormula(el: FlowElement, t: number): Formula {
  const s = strength(el, t);
  const pulsing = el.pulse && el.pulse.amplitude > 0 ? ` (pulsing: × ${fmtParam(Number(s.toPrecision(3)))} now)` : "";
  switch (el.kind) {
    case "uniform":
      return el.angle === 0
        ? { title: `Uniform flow${pulsing}`, tex: `\\psi = -Uy,\\quad \\phi = -Ux,\\quad U = ${n(el.U * s)}` }
        : { title: `Uniform flow at ${fmtParam(el.angle)}°${pulsing}`, tex: `\\psi = U(x\\sin\\alpha - y\\cos\\alpha),\\quad \\phi = -U(x\\cos\\alpha + y\\sin\\alpha),\\quad U = ${n(el.U * s)}` };
    case "source":
      return {
        title: `${el.q >= 0 ? "Source" : "Sink"} at (${fmtParam(el.x)}, ${fmtParam(el.y)})${pulsing}`,
        tex: `\\psi = -\\frac{q\\theta}{2\\pi},\\quad \\phi = -\\frac{q}{2\\pi}\\ln r,\\quad u_r = \\frac{q}{2\\pi r},\\quad q = ${n(el.q * s)}`,
      };
    case "vortex":
      return el.core > 0
        ? {
            title: `Rankine vortex at (${fmtParam(el.x)}, ${fmtParam(el.y)})${pulsing}`,
            tex: `u_\\theta = \\frac{\\Gamma r}{2\\pi a^2}\\;(r < a),\\quad u_\\theta = \\frac{\\Gamma}{2\\pi r}\\;(r \\ge a),\\quad \\Gamma = ${n(el.gamma * s)},\\; a = ${n(el.core)},\\; \\omega_{\\text{core}} = \\frac{\\Gamma}{2\\pi a^2} = ${n((el.gamma * s) / (2 * Math.PI * el.core * el.core))}`,
          }
        : {
            title: `Free vortex at (${fmtParam(el.x)}, ${fmtParam(el.y)})${pulsing}`,
            tex: `\\psi = \\frac{\\Gamma}{2\\pi}\\ln r,\\quad \\phi = -\\frac{\\Gamma\\theta}{2\\pi},\\quad u_\\theta = \\frac{\\Gamma}{2\\pi r},\\quad \\Gamma = ${n(el.gamma * s)}`,
          };
    case "doublet":
      return {
        title: `Doublet at (${fmtParam(el.x)}, ${fmtParam(el.y)})${pulsing}`,
        tex: `\\psi = \\frac{\\mu\\sin\\theta}{2\\pi r},\\quad \\phi = -\\frac{\\mu\\cos\\theta}{2\\pi r},\\quad \\mu = ${n(el.mu * s)}`,
      };
    case "forced":
      return {
        title: `Forced vortex (solid-body rotation) at (${fmtParam(el.x)}, ${fmtParam(el.y)})${pulsing}`,
        tex: `u_\\theta = \\omega r,\\quad \\psi = \\frac{\\omega r^2}{2},\\quad \\omega_z = \\omega = ${n(el.omega * s)},\\quad 2\\omega = ${n(2 * el.omega * s)}\\;(\\text{no } \\phi)`,
      };
    case "shear":
      return { title: `Shear flow${pulsing}`, tex: `u = ky,\\quad \\psi = -\\frac{k y^2}{2},\\quad \\omega_z = -\\frac{k}{2} = ${n((-el.k * s) / 2)}\\;(\\text{no } \\phi)` };
    case "custom": {
      const f = el.field;
      const tex = f.given === "psi" ? `\\psi = ${texOfExpr(f.psi)}` : f.given === "phi" ? `\\phi = ${texOfExpr(f.phi)}` : `u = ${texOfExpr(f.u)},\\quad v = ${texOfExpr(f.v)},\\quad w = ${texOfExpr(f.w)}`;
      return { title: `Typed field${pulsing}`, tex };
    }
  }
}
