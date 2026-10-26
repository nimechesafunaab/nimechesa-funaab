"use client";

import { fmt } from "@/lib/format";
import { cylinders } from "@/lib/layout/kinematics";
import { fieldProblem, isThreeD, isUnsteady, kinematicsAt, loopIntegrals, strength } from "@/lib/solvers/kinematics";
import { analyzeKinematics, useKinematicsStore } from "@/store/kinematicsState";
import { useTracerSim } from "@/store/tracerSim";

const zero = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);

/** Everything at the probe point P, then the loops, stagnation points and any cylinder. */
export function KinematicsResults() {
  const system = useKinematicsStore((s) => s.system);
  const probe = useKinematicsStore((s) => s.probe);
  const tShown = useTracerSim((s) => s.tShown);
  const t = isUnsteady(system) ? tShown : 0;
  const problem = fieldProblem(system);
  if (problem) return <p className="text-sm font-medium text-destructive">{problem}</p>;
  if (system.elements.length === 0) return <p className="text-sm text-muted-foreground">Add a flow to see results.</p>;

  const threeD = isThreeD(system);
  const k = kinematicsAt(system, probe.x, probe.y, system.z, t);
  const [u, v, w] = k.V;
  const { stagnation } = analyzeKinematics(system, t);
  const win = system.window;
  const near = (c: number) => (Math.abs(c) < 1e-4 * Math.hypot(win.x1 - win.x0, win.y1 - win.y0) ? 0 : c); // Newton stops a hair from the exact point
  const rows: [string, string][] = [
    [threeD ? `P (x, y, z)` : "P (x, y)", threeD ? `(${fmt(probe.x)}, ${fmt(probe.y)}, ${fmt(system.z)})` : `(${fmt(probe.x)}, ${fmt(probe.y)})`],
    ["u, v" + (threeD ? ", w" : ""), [u, v, ...(threeD ? [w] : [])].map((c) => fmt(zero(c))).join(", ")],
    ["Speed |V|", fmt(k.speed)],
    ["Stream function ψ", Number.isNaN(k.psi) ? "none" : fmt(zero(k.psi))],
    ["Velocity potential φ", Number.isNaN(k.phi) ? "none (rotational)" : fmt(zero(k.phi))],
    ["∇·V (continuity)", fmt(zero(k.divergence))],
    ["Linear deformation ∂u/∂x, ∂v/∂y", `${fmt(zero(k.linear[0]))}, ${fmt(zero(k.linear[1]))}`],
    ["Angular deformation", fmt(zero(k.angular[0]))],
    ["Rotation ω_z", fmt(zero(k.rotation[2]))],
    ...(threeD ? ([["Rotation ω_x, ω_y", `${fmt(zero(k.rotation[0]))}, ${fmt(zero(k.rotation[1]))}`]] as [string, string][]) : []),
    ["Vorticity 2ω_z", fmt(zero(2 * k.rotation[2]))],
    ["Acceleration |a|", fmt(Math.hypot(...k.acceleration))],
  ];

  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-muted-foreground">Click the table to move P.</p>
      <Readout rows={rows} />
      {system.loops.length > 0 && (
        <table className="w-full text-right tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="text-left font-medium">Loop</th>
              <th className="font-medium">Γ = ∮V·ds</th>
              <th className="font-medium">∬2ω dA</th>
              <th className="font-medium">Outflow</th>
            </tr>
          </thead>
          <tbody>
            {system.loops.map((l, i) => {
              const r = loopIntegrals(system, l, t);
              return (
                <tr key={l.id}>
                  <td className="text-left">{i + 1}</td>
                  <td>{fmt(zero(r.circulation))}</td>
                  <td>{fmt(zero(r.enclosedVorticity))}</td>
                  <td>{fmt(zero(r.outflow))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {stagnation.length > 0 && (
        <p className="text-xs">
          <span className="text-muted-foreground">Stagnation points: </span>
          {stagnation.slice(0, 4).map((p) => `(${fmt(near(p.x))}, ${fmt(near(p.y))})`).join(", ")}
        </p>
      )}
      {cylinders(system).map((c) => {
        const stream = system.elements.find((e) => e.kind === "uniform");
        const vortex = system.elements.find((e) => e.kind === "vortex" && e.x === c.x && e.y === c.y);
        const U = stream?.kind === "uniform" ? stream.U * strength(stream, t) : 0;
        const G = vortex ? c.spin * strength(vortex, t) : 0;
        return (
          <Readout
            key={c.id}
            rows={[
              ["Cylinder radius a", fmt(c.a)],
              ["Highest surface speed 2U", fmt(2 * U)],
              ...(G ? ([["Lift −ρUΓ per unit span", `${fmt(-system.rho * U * G)} ${-G > 0 ? "(up)" : "(down)"}`]] as [string, string][]) : []),
            ]}
          />
        );
      })}
    </div>
  );
}

export function Readout({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="space-y-0.5 rounded-md border px-2 py-1.5 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-2">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
