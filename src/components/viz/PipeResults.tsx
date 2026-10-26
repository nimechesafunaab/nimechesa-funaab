"use client";

import { CircleAlert } from "lucide-react";
import { fmt, fmtSci } from "@/lib/format";
import { usePipeAnalysis, usePipeStore } from "@/store/pipeState";

/** Every pipe, node and pump at a glance. Clicking a row selects it. */
export function PipeResults() {
  const system = usePipeStore((s) => s.system);
  const selection = usePipeStore((s) => s.selection);
  const select = usePipeStore((s) => s.select);
  const result = usePipeAnalysis();

  if (!result.ok) {
    return (
      <p className="flex items-start gap-2 text-sm font-medium text-destructive">
        <CircleAlert className="mt-0.5 size-4 shrink-0" /> {result.message}
      </p>
    );
  }
  const rowClass = (id: string) => `cursor-pointer text-right hover:bg-muted ${selection?.id === id ? "bg-muted" : ""}`;

  return (
    <div className="space-y-3 text-sm">
      {result.warnings.map((w) => (
        <p key={w} className="flex items-start gap-1.5 text-xs font-medium" style={{ color: "#c27c00" }}>
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" /> {w}
        </p>
      ))}
      <table className="w-full tabular-nums">
        <thead className="text-xs text-muted-foreground">
          <tr className="text-right">
            <th className="text-left font-medium">Pipe</th>
            <th className="font-medium">Q (L/s)</th>
            <th className="font-medium">V (m/s)</th>
            <th className="font-medium">Re</th>
            <th className="font-medium">h_f + h_m (m)</th>
          </tr>
        </thead>
        <tbody>
          {system.pipes.map((p, i) => {
            const r = result.pipes[i];
            return (
              <tr key={p.id} className={rowClass(p.id)} onClick={() => select({ kind: "pipes", id: p.id })}>
                <td className="py-0.5 text-left">{p.label}</td>
                <td>{fmt(r.Q * 1000)}</td>
                <td>{fmt(r.V)}</td>
                <td>{fmtSci(r.Re, 2)}</td>
                <td>{fmt(r.hf + r.hm)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <table className="w-full tabular-nums">
        <thead className="text-xs text-muted-foreground">
          <tr className="text-right">
            <th className="text-left font-medium">Node</th>
            <th className="font-medium">z (m)</th>
            <th className="font-medium">H (m)</th>
          </tr>
        </thead>
        <tbody>
          {system.nodes.map((n) => (
            <tr key={n.id} className={rowClass(n.id)} onClick={() => select({ kind: "nodes", id: n.id })}>
              <td className="py-0.5 text-left">
                {n.label} <span className="text-xs text-muted-foreground">({n.kind})</span>
              </td>
              <td>{fmt(n.z)}</td>
              <td>{fmt(result.heads[n.id])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {system.pumps.length > 0 && (
        <table className="w-full tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr className="text-right">
              <th className="text-left font-medium">Pump</th>
              <th className="font-medium">Q (L/s)</th>
              <th className="font-medium">H (m)</th>
              <th className="font-medium">P (kW)</th>
            </tr>
          </thead>
          <tbody>
            {system.pumps.map((p, i) => {
              const r = result.pumps[i];
              return (
                <tr key={p.id} className={rowClass(p.id)} onClick={() => select({ kind: "pumps", id: p.id })}>
                  <td className="py-0.5 text-left">{p.label}</td>
                  <td>{r.closed ? "shut" : fmt(r.Q * 1000)}</td>
                  <td>{fmt(r.H)}</td>
                  <td>{r.closed ? "0" : fmt(r.power / 1000)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
