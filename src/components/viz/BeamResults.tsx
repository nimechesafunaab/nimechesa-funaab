"use client";

import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { fmt } from "@/lib/format";
import { useBeamAnalysis, useBeamStore } from "@/store/beamState";

/** Key numbers: classification, reactions, extremes, stress and factor of safety. */
export function BeamResults() {
  const system = useBeamStore((s) => s.system);
  const result = useBeamAnalysis();

  if (!result.stable) {
    return (
      <p className="flex items-start gap-2 text-sm font-medium text-destructive">
        <CircleX className="mt-0.5 size-4 shrink-0" /> {result.message}
      </p>
    );
  }

  const n = result.safetyFactor;
  // Status always carries an icon and a word, never colour alone.
  const status =
    n < 1
      ? { icon: <CircleX className="size-4" />, text: "Yields", color: "#d03b3b" }
      : n < 1.5
        ? { icon: <CircleAlert className="size-4" />, text: "Low margin", color: "#c27c00" }
        : { icon: <CircleCheck className="size-4" />, text: "Safe", color: "#0ca30c" };
  const row = (label: string, value: string) => (
    <div className="flex justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium tabular-nums">{value}</dd>
    </div>
  );
  const at = (x: number) => ` at x = ${fmt(x)} m`;

  return (
    <div className="space-y-3 text-sm">
      <p className="font-medium">
        {result.indeterminacy === 0 ? "Statically determinate" : `Statically indeterminate (degree ${result.indeterminacy})`}
      </p>
      <table className="w-full tabular-nums">
        <thead className="text-xs text-muted-foreground">
          <tr className="text-right">
            <th className="text-left font-medium">Support</th>
            <th className="font-medium">R (kN, ↑+)</th>
            <th className="font-medium">M (kN·m, ↺+)</th>
          </tr>
        </thead>
        <tbody>
          {[...system.supports]
            .sort((a, b) => a.x - b.x)
            .map((s) => {
              const r = result.reactions.find((re) => re.supportId === s.id)!;
              return (
                <tr key={s.id} className="text-right">
                  <td className="py-0.5 text-left">
                    {s.label} <span className="text-xs text-muted-foreground">({s.kind})</span>
                  </td>
                  <td>{fmt(r.F / 1000)}</td>
                  <td>{s.kind === "fixed" ? fmt(r.M / 1000) : "—"}</td>
                </tr>
              );
            })}
        </tbody>
      </table>
      <dl className="space-y-1">
        {row("|V| max", `${fmt(Math.abs(result.maxShear.value) / 1000)} kN${at(result.maxShear.x)}`)}
        {result.maxSagging && row("M max (sagging)", `${fmt(result.maxSagging.value / 1000)} kN·m${at(result.maxSagging.x)}`)}
        {result.maxHogging && row("M max (hogging)", `${fmt(result.maxHogging.value / 1000)} kN·m${at(result.maxHogging.x)}`)}
        {row("Deflection max", `${fmt(result.maxDeflection.value * 1000)} mm${at(result.maxDeflection.x)}`)}
        {row("σ max", `${fmt(result.sigmaMax / 1e6)} MPa`)}
      </dl>
      <div className="flex items-center justify-between rounded-md border px-2 py-1.5">
        <span className="text-muted-foreground">Factor of safety n = σy/σmax</span>
        <span className="inline-flex items-center gap-1 font-semibold tabular-nums" style={{ color: status.color }}>
          {status.icon} {Number.isFinite(n) ? fmt(n) : "∞"} · {status.text}
        </span>
      </div>
    </div>
  );
}
