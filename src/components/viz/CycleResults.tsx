"use client";

import { fmt } from "@/lib/format";
import { stateLabel } from "@/lib/layout/cycle";
import { useCycleAnalysis, useCycleStore } from "@/store/cycleState";

/** State table, energy per process and the cycle totals. */
export function CycleResults() {
  const system = useCycleStore((s) => s.system);
  const selection = useCycleStore((s) => s.selection);
  const select = useCycleStore((s) => s.select);
  const result = useCycleAnalysis();
  if (!result.ok) return <p className="text-sm font-medium text-destructive">{result.message}</p>;
  const steam = system.fluid.kind === "steam";
  const kJ = (J: number) => fmt(J / 1e3);

  return (
    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Thermal efficiency η" value={`${fmt(result.efficiency * 100)}%`} />
        <Stat label="Carnot limit" value={`${fmt(result.carnot * 100)}%`} />
        <Stat label="Net work" value={`${kJ(result.wNet)} kJ/kg`} />
        {result.mep !== null && <Stat label="Mean effective pressure" value={`${fmt(result.mep / 1e3)} kPa`} />}
        {result.backWork !== null && <Stat label="Back-work ratio" value={`${fmt(result.backWork * 100)}%`} />}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr className="text-right">
              <th className="text-left font-medium">State</th>
              <th className="font-medium">p (kPa)</th>
              <th className="font-medium">T (°C)</th>
              <th className="font-medium">h (kJ/kg)</th>
              <th className="font-medium">s (kJ/kg·K)</th>
              {steam && <th className="font-medium">x</th>}
            </tr>
          </thead>
          <tbody>
            {result.states.map((st, i) => (
              <tr key={i} className="text-right">
                <td className="py-0.5 text-left font-medium">{i + 1}</td>
                <td>{fmt(st.p / 1e3)}</td>
                <td>{fmt(st.T - 273.15)}</td>
                <td>{kJ(st.h)}</td>
                <td>{fmt(st.s / 1e3)}</td>
                {steam && <td>{st.x === null ? "—" : fmt(st.x)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <table className="w-full tabular-nums">
        <thead className="text-xs text-muted-foreground">
          <tr className="text-right">
            <th className="text-left font-medium">Process</th>
            <th className="font-medium">q (kJ/kg)</th>
            <th className="font-medium">w (kJ/kg)</th>
          </tr>
        </thead>
        <tbody>
          {system.processes.map((p, i) => {
            const r = result.processes[i];
            const sel = selection?.kind === "process" && selection.id === p.id;
            return (
              <tr key={p.id} className={`cursor-pointer text-right hover:bg-muted ${sel ? "bg-muted" : ""}`} onClick={() => select({ kind: "process", id: p.id })}>
                <td className="py-0.5 text-left">
                  <span className="text-xs text-muted-foreground">{stateLabel(system, i)}</span> {p.label}
                </td>
                <td>{kJ(r.q)}</td>
                <td>{kJ(r.w)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border px-2 py-1.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-base font-semibold tabular-nums">{value}</div>
    </div>
  );
}
