"use client";

import { fmt } from "@/lib/format";
import type { PipeFlow } from "@/lib/solvers/pipe";

// Laminar: u/U = 1 − (r/R)², mean V = U/2. Turbulent: 1/7-power law u/U = (1 − r/R)^(1/7), V ≈ 0.817 U.
const POWER_MEAN = (2 * 7 * 7) / ((7 + 1) * (2 * 7 + 1));

/** Velocity profile across the selected pipe, drawn as arrows from the pipe wall. */
export function VelocityProfile({ flow }: { flow: PipeFlow }) {
  const laminar = flow.regime === "laminar";
  const shape = (r: number) => (laminar ? 1 - r * r : (1 - Math.abs(r)) ** (1 / 7));
  const Umax = flow.V / (laminar ? 0.5 : POWER_MEAN);
  const rows = Array.from({ length: 13 }, (_, i) => -1 + (2 * i) / 12);
  const [w, h, x0] = [220, 96, 20];
  const len = (r: number) => shape(r) * (w - x0 - 30);
  const y = (r: number) => h / 2 + (r * (h - 16)) / 2;

  return (
    <div className="space-y-1">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-72" role="img" aria-label="Velocity profile">
        <line x1={0} x2={w} y1={y(-1)} y2={y(-1)} stroke="var(--viz-ink)" strokeWidth={2} />
        <line x1={0} x2={w} y1={y(1)} y2={y(1)} stroke="var(--viz-ink)" strokeWidth={2} />
        <polyline
          points={rows.map((r) => `${x0 + len(r)},${y(r)}`).join(" ")}
          fill="none"
          stroke="var(--series-1)"
          strokeWidth={1.5}
        />
        {rows.map((r) =>
          len(r) > 3 ? (
            <g key={r}>
              <line x1={x0} x2={x0 + len(r) - 4} y1={y(r)} y2={y(r)} stroke="var(--series-1)" strokeWidth={1} />
              <polygon points={`${x0 + len(r)},${y(r)} ${x0 + len(r) - 5},${y(r) - 2.5} ${x0 + len(r) - 5},${y(r) + 2.5}`} fill="var(--series-1)" />
            </g>
          ) : null,
        )}
        <line x1={x0} x2={x0} y1={y(-1)} y2={y(1)} stroke="var(--viz-muted)" strokeDasharray="2 2" />
      </svg>
      <p className="text-xs text-muted-foreground">
        {laminar ? "Laminar: parabolic, U_max = 2V" : "Turbulent: 1/7-power law, U_max ≈ 1.22V"} · V = {fmt(flow.V)} m/s, U_max ={" "}
        {fmt(Umax)} m/s
      </p>
    </div>
  );
}
