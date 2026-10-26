import { fmtParam, fmtTex } from "@/lib/format";
import { colebrook, RE_TURBULENT } from "@/lib/solvers/friction";
import {
  densityRatio,
  entranceLength,
  intermittency,
  meanFlowAt,
  meterReading,
  pipeLength,
  regimeOf,
  regimesAlong,
  stationAt,
  temperatureRatio,
  type FlowTypesResult,
} from "@/lib/solvers/flowTypes";
import type { FlowTypesSystem, Id } from "@/types/flowTypes";
import type { Formula } from "@/types/ui";

// LaTeX for the flow-types formula panel, with live values: continuity, Reynolds number and
// regime, the velocity profile and entrance length, vorticity at a paddle wheel, local
// acceleration when the flow is unsteady, and compressibility for a gas.

const unit = (u: string) => `\\;\\text{${u}}`;
const text = (s: string) => `\\text{${s}}`;

export interface Focus {
  meterId?: Id;
  sectionId?: Id;
}

export function flowTypesFormulas(sys: FlowTypesSystem, sol: FlowTypesResult, focus: Focus): Formula[] {
  if (!sol.ok) return [{ title: "Cannot solve", tex: text(sol.message) }];
  const { inlet, outlet, t } = sol;
  const { mu, gas } = sys.fluid;
  const out: Formula[] = [];

  const oneDiameter = sys.sections.every((s) => s.dIn === inlet.D && s.dOut === inlet.D);
  if (oneDiameter) {
    out.push({
      title: "Continuity: mean velocity, Q = AV",
      tex: `V = \\frac{Q}{\\pi D^2/4} = \\frac{${fmtTex(sol.Q)}}{\\pi \\times ${fmtParam(inlet.D)}^2/4} = ${fmtTex(inlet.V)}${unit("m/s")}`,
    });
  } else if (!gas) {
    out.push({
      title: "Continuity from inlet (1) to outlet (2): A₁V₁ = A₂V₂",
      tex: `V_2 = V_1\\,\\frac{A_1}{A_2} = V_1\\left(\\frac{D_1}{D_2}\\right)^2 = ${fmtTex(inlet.V)} \\times \\left(\\frac{${fmtParam(inlet.D)}}{${fmtParam(outlet.D)}}\\right)^2 = ${fmtTex(outlet.V)}${unit("m/s")}`,
    });
  } else {
    out.push({
      title: "Continuity for a gas, inlet (1) to outlet (2): ρ₁A₁V₁ = ρ₂A₂V₂",
      tex:
        `\\dot m = ${fmtTex(inlet.rho)} \\times ${fmtTex(inlet.A)} \\times ${fmtTex(inlet.V)} = ` +
        `${fmtTex(outlet.rho)} \\times ${fmtTex(outlet.A)} \\times ${fmtTex(outlet.V)} = ${fmtTex(inlet.mdot)}${unit("kg/s")}`,
    });
  }

  out.push({
    title: `Reynolds number at the inlet (${regimeOf(inlet.Re)})`,
    tex: `Re = \\frac{\\rho V D}{\\mu} = \\frac{${fmtTex(inlet.rho)} \\times ${fmtTex(inlet.V)} \\times ${fmtParam(inlet.D)}}{${fmtTex(mu)}} = ${fmtTex(inlet.Re)}`,
  });
  if (Math.abs(outlet.Re - inlet.Re) > 0.01 * inlet.Re) {
    out.push({
      title: `Reynolds number at the outlet (${regimeOf(outlet.Re)}): Re·D is the same at every section`,
      tex: `Re_2 = Re_1\\,\\frac{D_1}{D_2} = ${fmtTex(inlet.Re)} \\times \\frac{${fmtParam(inlet.D)}}{${fmtParam(outlet.D)}} = ${fmtTex(outlet.Re)}`,
    });
  }
  out.push({
    title: "Flow regime in a pipe",
    tex: `Re < 2000:\\ ${text("laminar")};\\quad 2000 \\le Re \\le 4000:\\ ${text("transitional")};\\quad Re > 4000:\\ ${text("turbulent")}`,
  });
  if (regimesAlong(sol.sections).includes("transitional")) {
    const Re = [inlet.Re, outlet.Re].find((r) => regimeOf(r) === "transitional") ?? inlet.Re;
    out.push({
      title: "Intermittency: share of the time the flow is turbulent (model)",
      tex: `\\gamma = \\frac{Re - 2000}{4000 - 2000} = \\frac{${fmtTex(Re)} - 2000}{2000} = ${fmtTex(intermittency(Re))}`,
    });
  }

  // Profile at the selected meter or section, else near the outlet. Puffs are ignored here: the
  // form follows the mean regime, so it does not flicker as puffs pass.
  const meter = sys.meters.find((m) => m.id === focus.meterId) ?? (focus.sectionId ? undefined : sys.meters[0]);
  const x = meter ? meter.x : sectionMid(sys, focus.sectionId) ?? 0.98 * sol.length;
  const st0 = stationAt(sys, x, t);
  const st = stationAt(sys, x, t, st0.Re > RE_TURBULENT);
  if (st.turbulent) {
    const f = colebrook(st.Re, 0);
    out.push({
      title: `Turbulent velocity profile at x = ${fmtParam(x)} m (1/n power law, smooth pipe)`,
      tex:
        `u = u_{\\max}\\left(1 - \\frac{r}{R}\\right)^{1/n},\\quad n \\approx \\frac{1}{\\sqrt{f}} = \\frac{1}{\\sqrt{${fmtTex(f)}}} = ${fmtTex(st.n)},\\quad ` +
        `u_{\\max} = \\frac{(n+1)(2n+1)}{2n^2}\\,V = ${fmtTex(st.Uc)}${unit("m/s")}`,
    });
  } else if (st.delta >= 1) {
    out.push({
      title: `Laminar velocity profile at x = ${fmtParam(x)} m (fully developed, Hagen–Poiseuille)`,
      tex: `u = 2V\\left(1 - \\frac{r^2}{R^2}\\right),\\quad u_{\\max} = 2V = 2 \\times ${fmtTex(st.V)} = ${fmtTex(st.Uc)}${unit("m/s")}`,
    });
  } else {
    out.push({
      title: `Developing laminar profile at x = ${fmtParam(x)} m: uniform core between growing boundary layers (model)`,
      tex: `\\frac{\\delta}{R} = \\sqrt{\\frac{x}{L_e}} = ${fmtTex(st.delta)},\\quad u_{\\text{core}} = ${fmtTex(st.Uc)}${unit("m/s")} \\;(V = ${fmtTex(st.V)}${unit("m/s")})`,
    });
  }

  const turbulentInlet = inlet.Re > RE_TURBULENT;
  out.push(
    turbulentInlet
      ? {
          title: "Entrance length (turbulent): where the profile stops changing",
          tex: `L_e = 4.4\\,Re^{1/6} D = 4.4 \\times ${fmtTex(inlet.Re)}^{1/6} \\times ${fmtParam(inlet.D)} = ${fmtTex(entranceLength(inlet.Re, inlet.D, true))}${unit("m")}`,
        }
      : {
          title: "Entrance length (laminar): where the profile stops changing",
          tex: `L_e = 0.06\\,Re\\,D = 0.06 \\times ${fmtTex(inlet.Re)} \\times ${fmtParam(inlet.D)} = ${fmtTex(entranceLength(inlet.Re, inlet.D, false))}${unit("m")}`,
        },
  );

  if (meter) {
    const i = sys.meters.indexOf(meter) + 1;
    const m = meterReading(sys, meter, t);
    const value = m.irrotational ? `0\\;${text("(irrotational)")}` : `${fmtTex(m.rotation)}${unit("rad/s")}`;
    out.push({
      title: `Rotation at paddle wheel ${i} (x = ${fmtParam(m.x)} m, r = ${fmtParam(meter.r)}R): the wheel turns at ω`,
      tex: `\\omega_z = \\frac{1}{2}\\left(\\frac{\\partial v}{\\partial x} - \\frac{\\partial u}{\\partial y}\\right) \\approx -\\frac{1}{2}\\frac{\\partial u}{\\partial r} = ${value},\\quad ${text("vorticity")}\\; 2\\omega_z = ${fmtTex(m.vorticity)}${unit("s")}^{-1}`,
    });
  }

  out.push(
    sol.dQdt !== 0
      ? {
          title: "Local acceleration at the inlet (unsteady flow)",
          tex: `\\frac{\\partial V}{\\partial t} = \\frac{1}{A}\\frac{dQ}{dt} = \\frac{${fmtTex(sol.dQdt)}}{${fmtTex(inlet.A)}} = ${fmtTex(sol.dQdt / inlet.A)}${unit("m/s")}^2`,
        }
      : { title: "Steady flow: nothing changes with time at a fixed point", tex: `\\frac{\\partial V}{\\partial t} = 0` },
  );

  if (gas) {
    const ends = sys.sections.flatMap((s) => [s.dIn, s.dOut]);
    const Dt = Math.min(...ends);
    const throat = meanFlowAt(sys, Dt, sol.Q);
    const T = gas.T0 * temperatureRatio(throat.M, gas.k);
    const e = 1 / (gas.k - 1);
    out.push(
      {
        title: `Mach number at the narrowest section (D = ${fmtParam(Dt)} m)`,
        tex: `M = \\frac{V}{\\sqrt{kRT}} = \\frac{${fmtTex(throat.V)}}{\\sqrt{${fmtParam(gas.k)} \\times ${fmtParam(gas.R)} \\times ${fmtTex(T)}}} = ${fmtTex(throat.M)}`,
      },
      {
        title: "Density change (isentropic): below M = 0.3 it is under 5%, so a gas acts incompressible",
        tex:
          `\\frac{\\rho}{\\rho_0} = \\left(1 + \\frac{k-1}{2}M^2\\right)^{-1/(k-1)} = ` +
          `\\left(1 + ${fmtParam((gas.k - 1) / 2)} \\times ${fmtTex(throat.M)}^2\\right)^{-${fmtParam(e)}} = ${fmtTex(densityRatio(throat.M, gas.k))}`,
      },
    );
  }
  return out;
}

function sectionMid(sys: FlowTypesSystem, id?: Id) {
  const i = sys.sections.findIndex((s) => s.id === id);
  if (i < 0) return undefined;
  const x0 = pipeLength({ sections: sys.sections.slice(0, i) });
  return x0 + sys.sections[i].length / 2;
}
