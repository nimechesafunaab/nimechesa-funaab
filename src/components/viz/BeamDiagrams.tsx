"use client";

import { useElementSize } from "@/hooks/useElementSize";
import { fmt } from "@/lib/format";
import { xScale } from "@/lib/layout/beam";
import { deflectionAt, internalForces, type BeamSolution, type Extreme } from "@/lib/solvers/beam";
import { useBeamAnalysis, useBeamStore } from "@/store/beamState";
import { useUiStore } from "@/store/uiState";

interface Panel {
  title: string;
  unit: string;
  color: string;
  xs: number[];
  ys: number[];
  extremes: Extreme[]; // already in display units
  valueAt: (x: number) => number;
}

/** Shear force, bending moment and deflection on one x-axis, aligned with the beam view above. */
export function BeamDiagrams() {
  const [ref, { width }] = useElementSize<HTMLDivElement>();
  const system = useBeamStore((s) => s.system);
  const result = useBeamAnalysis();

  if (!result.stable) {
    return <p className="py-6 text-center text-sm text-muted-foreground">No diagrams: {result.message}</p>;
  }
  const sol: BeamSolution = result;
  const scaled = (e: Extreme | null, f: number) => (e ? [{ x: e.x, value: e.value * f }] : []);
  const panels: Panel[] = [
    {
      title: "Shear force V",
      unit: "kN",
      color: "var(--series-1)",
      xs: sol.diagram.x,
      ys: sol.diagram.V.map((v) => v / 1000),
      extremes: scaled(sol.maxShear, 1e-3),
      valueAt: (x) => internalForces(system, sol.reactions, x).V / 1000,
    },
    {
      title: "Bending moment M",
      unit: "kN·m",
      color: "var(--series-2)",
      xs: sol.diagram.x,
      ys: sol.diagram.M.map((m) => m / 1000),
      extremes: [...scaled(sol.maxSagging, 1e-3), ...scaled(sol.maxHogging, 1e-3)],
      valueAt: (x) => internalForces(system, sol.reactions, x).M / 1000,
    },
    {
      title: "Deflection v",
      unit: "mm",
      color: "var(--series-3)",
      xs: sol.nodes.x,
      ys: sol.nodes.v.map((v) => v * 1000),
      extremes: scaled(sol.maxDeflection, 1e3),
      valueAt: (x) => deflectionAt(sol, x).v * 1000,
    },
  ];

  return (
    <div ref={ref} className="flex flex-col gap-1">
      {width > 0 &&
        panels.map((p) => (
          <DiagramPanel key={p.title} panel={p} width={width} L={system.length} supports={system.supports.map((s) => s.x)} />
        ))}
    </div>
  );
}

function DiagramPanel({ panel, width, L, supports }: { panel: Panel; width: number; L: number; supports: number[] }) {
  const k = useUiStore((s) => (s.presentation ? 1.25 : 1));
  const hoverX = useBeamStore((s) => s.hoverX);
  const setHoverX = useBeamStore((s) => s.setHoverX);
  const { sx, toX, left, span } = xScale(width, L, k);
  const height = 124 * k;
  const font = 12 * k;
  const pad = { t: 34 * k, b: 10 * k };
  const H = height - pad.t - pad.b;

  // Always include zero; leave headroom on the side(s) that carry labels.
  const lo0 = Math.min(0, ...panel.ys);
  const hi0 = Math.max(0, ...panel.ys);
  const range = hi0 - lo0 || 1;
  const lo = lo0 - range * (lo0 < 0 ? 0.18 : 0.05);
  const hi = hi0 + range * (hi0 > 0 ? 0.18 : 0.05);
  const sy = (v: number) => pad.t + ((hi - v) / (hi - lo)) * H;
  const y0 = sy(0);

  const line = panel.xs.map((x, i) => `${sx(x)},${sy(panel.ys[i])}`).join(" ");
  const area = `${sx(panel.xs[0])},${y0} ${line} ${sx(panel.xs.at(-1)!)},${y0}`;
  const hover = hoverX !== null ? { x: hoverX, v: panel.valueAt(hoverX) } : null;

  return (
    <svg
      width={width}
      height={height}
      style={{ fontSize: font }}
      className="touch-none select-none"
      onPointerMove={(e) => {
        const x = toX(e.clientX - e.currentTarget.getBoundingClientRect().left);
        setHoverX(x >= 0 && x <= L ? x : null);
      }}
      onPointerLeave={() => setHoverX(null)}
      role="img"
      aria-label={`${panel.title} diagram`}
    >
      <text x={8 * k} y={14 * k} fill="var(--foreground)" fontWeight={600}>
        {panel.title} ({panel.unit})
      </text>
      {supports.map((x, i) => (
        <line key={i} x1={sx(x)} x2={sx(x)} y1={pad.t} y2={height - pad.b} stroke="var(--viz-grid)" strokeDasharray={`${3 * k} ${3 * k}`} />
      ))}
      <line x1={left} x2={left + span} y1={y0} y2={y0} stroke="var(--viz-muted)" />
      <text x={left - 6 * k} y={y0} dy="0.32em" textAnchor="end" fill="var(--muted-foreground)">
        0
      </text>
      <polygon points={area} fill={panel.color} fillOpacity={0.18} />
      <polyline points={line} fill="none" stroke={panel.color} strokeWidth={2 * k} strokeLinejoin="round" />

      {panel.extremes.map((e) => {
        const [px, py] = [sx(e.x), sy(e.value)];
        const below = e.value < 0;
        const anchor = px > left + span * 0.85 ? "end" : px < left + span * 0.15 ? "start" : "middle";
        return (
          <g key={`${e.x}:${e.value}`}>
            <circle cx={px} cy={py} r={4 * k} fill={panel.color} stroke="var(--viz-surface)" strokeWidth={2} />
            <text x={px} y={py + (below ? 16 : -8) * k} textAnchor={anchor} fill="var(--foreground)" fontWeight={600}>
              {fmt(e.value)} at x = {fmt(e.x)} m
            </text>
          </g>
        );
      })}

      {hover && (
        <g pointerEvents="none">
          <line x1={sx(hover.x)} x2={sx(hover.x)} y1={pad.t} y2={height - pad.b} stroke="var(--viz-muted)" strokeDasharray={`${3 * k} ${3 * k}`} />
          <circle cx={sx(hover.x)} cy={sy(hover.v)} r={4 * k} fill={panel.color} stroke="var(--viz-surface)" strokeWidth={2} />
          <text x={width - 8 * k} y={14 * k} textAnchor="end" fill="var(--foreground)" className="tabular-nums">
            {fmt(hover.v)} {panel.unit} at x = {fmt(hover.x)} m
          </text>
        </g>
      )}
    </svg>
  );
}
