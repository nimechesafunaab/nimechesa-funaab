"use client";

import { fmt, fmtSci } from "@/lib/format";
import { regimeOf, solveFlowTypes } from "@/lib/solvers/flowTypes";
import { useDyeSim } from "@/store/dyeSim";
import { useFlowTypesStore } from "@/store/flowTypesState";

/** Flow rate, entrance length and the mean flow at each end of every section. */
export function FlowTypesResults() {
  const system = useFlowTypesStore((s) => s.system);
  const t = useDyeSim((s) => s.tShown);
  const sol = solveFlowTypes(system, t);
  if (!sol.ok) return <p className="text-sm font-medium text-destructive">{sol.message}</p>;
  const gas = !!system.fluid.gas;
  const turbulent = sol.inlet.Re > 4000;

  return (
    <div className="space-y-3 text-sm">
      <dl className="space-y-0.5">
        <Row k="Flow rate Q" v={`${fmt(sol.Q * 60000)} L/min`} />
        {sol.dQdt !== 0 && <Row k="dQ/dt" v={`${fmt(sol.dQdt * 60000)} L/min per s`} />}
        <Row k="Mass flow ṁ" v={`${fmt(sol.inlet.mdot * 1000)} g/s`} />
        <Row k={`Entrance length (${turbulent ? "turbulent" : "laminar"})`} v={`${fmt(turbulent ? sol.Le.turbulent : sol.Le.laminar)} m`} />
      </dl>
      <table className="w-full text-right tabular-nums">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="text-left font-medium">Section</th>
            <th className="font-medium">D, mm</th>
            <th className="font-medium">V, m/s</th>
            <th className="font-medium">Re</th>
            {gas && <th className="font-medium">M</th>}
          </tr>
        </thead>
        <tbody>
          {sol.sections.flatMap((s, i) =>
            [0, 1].map((end) => (
              <tr key={`${s.id}${end}`} className={end ? "border-b last:border-0" : ""}>
                <td className="text-left text-muted-foreground">{end ? "" : `${i + 1}`} {end ? "out" : "in"}</td>
                <td>{fmt(s.D[end] * 1000)}</td>
                <td>{fmt(s.V[end])}</td>
                <td title={regimeOf(s.Re[end])}>
                  {fmtSci(s.Re[end])} <span className="text-xs text-muted-foreground">{regimeOf(s.Re[end]).slice(0, 4)}</span>
                </td>
                {gas && <td>{fmt(s.M[end])}</td>}
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-medium tabular-nums">{v}</dd>
    </div>
  );
}
