"use client";

import { useState } from "react";
import { useElementSize } from "@/hooks/useElementSize";
import { fmt, fmtParam } from "@/lib/format";
import { niceStep } from "@/lib/layout/beam";
import { pumpHead } from "@/lib/solvers/pipe";
import { pumpSystemCurve, usePipeAnalysis, usePipeStore } from "@/store/pipeState";
import { useUiStore } from "@/store/uiState";

/** Pump curve and system curve for the selected (or first) pump; they cross at the operating point. */
export function PumpCurveChart() {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const [hoverQ, setHoverQ] = useState<number | null>(null);
  const k = useUiStore((s) => (s.presentation ? 1.25 : 1));
  const system = usePipeStore((s) => s.system);
  const selection = usePipeStore((s) => s.selection);
  const result = usePipeAnalysis();
  const pump = system.pumps.find((p) => p.id === selection?.id) ?? system.pumps[0];

  if (!pump) return <p className="text-sm text-muted-foreground">Add a pump (click two nodes) to see its operating point.</p>;
  const curve = result.ok ? pumpSystemCurve(system, pump.id) : null;
  const op = result.ok ? result.pumps.find((p) => p.id === pump.id) : undefined;

  const qEnd = 1.15 * pump.speed * pump.Qmax;
  const qZero = pump.speed * pump.Qmax; // the pump curve ends where its head reaches zero
  const samples = Array.from({ length: 61 }, (_, i) => (qZero * i) / 60);
  const pumpH = samples.map((q) => pumpHead(pump, q));
  const hTop = Math.max(pump.speed ** 2 * pump.H0, ...(curve?.H.filter((h) => h < 3 * pump.H0) ?? [0])) * 1.12;
  const hBottom = Math.min(0, ...(curve?.H ?? [0]));

  const font = 12 * k;
  const M = { l: 44 * k, r: 16 * k, t: 12 * k, b: 30 * k };
  const W = Math.max(width - M.l - M.r, 10);
  const H = Math.max(height - M.t - M.b, 10);
  const sx = (q: number) => M.l + (q / qEnd) * W;
  const sy = (h: number) => M.t + ((hTop - h) / (hTop - hBottom)) * H;
  const clampH = (h: number) => Math.max(hBottom, Math.min(h, hTop));
  const line = (qs: number[], hs: number[]) => qs.map((q, i) => `${sx(q)},${sy(clampH(hs[i]))}`).join(" ");

  const qStep = niceStep(qEnd * 1000, 5) / 1000;
  const hStep = niceStep(hTop - hBottom, 5);
  const qTicks = Array.from({ length: Math.floor(qEnd / qStep + 1e-9) + 1 }, (_, i) => i * qStep);
  const hTicks: number[] = [];
  for (let h = Math.ceil(hBottom / hStep) * hStep; h <= hTop; h += hStep) hTicks.push(h);

  const sysAt = (q: number) => {
    if (!curve) return null;
    const i = Math.min(curve.Q.length - 2, Math.floor((q / qEnd) * (curve.Q.length - 1)));
    const t = (q - curve.Q[i]) / (curve.Q[i + 1] - curve.Q[i]);
    return curve.H[i] + t * (curve.H[i + 1] - curve.H[i]);
  };

  return (
    <div className="flex h-full flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 rounded" style={{ background: "var(--series-1)" }} />
          Pump {pump.label} (speed ×{fmtParam(pump.speed)})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 rounded" style={{ background: "var(--series-2)" }} />
          System curve
        </span>
        {op && !op.closed && (
          <span className="tabular-nums">
            η = {fmt(op.eta * 100, 2)}% · P = {fmt(op.power / 1000)} kW
          </span>
        )}
      </div>
      <div ref={ref} className="relative min-h-0 flex-1">
        {width > 0 && (
          <svg
            width={width}
            height={height}
            className="absolute inset-0"
            style={{ fontSize: font }}
            onPointerMove={(e) => {
              const q = ((e.clientX - e.currentTarget.getBoundingClientRect().left - M.l) / W) * qEnd;
              setHoverQ(q >= 0 && q <= qEnd ? q : null);
            }}
            onPointerLeave={() => setHoverQ(null)}
            role="img"
            aria-label="Pump curve and system curve"
          >
            {hTicks.map((h) => (
              <g key={h}>
                <line x1={M.l} x2={M.l + W} y1={sy(h)} y2={sy(h)} stroke={h === 0 ? "var(--viz-muted)" : "var(--viz-grid)"} />
                <text x={M.l - 6 * k} y={sy(h)} dy="0.32em" textAnchor="end" fill="var(--muted-foreground)">
                  {fmtParam(h)}
                </text>
              </g>
            ))}
            {qTicks.map((q) => (
              <text key={q} x={sx(q)} y={M.t + H + font + 4 * k} textAnchor="middle" fill="var(--muted-foreground)">
                {fmtParam(q * 1000)}
              </text>
            ))}
            <text x={M.l + W} y={M.t + H + 2 * font + 6 * k} textAnchor="end" fill="var(--muted-foreground)">
              Q (L/s)
            </text>
            <text x={M.l - 6 * k} y={M.t - 2 * k} textAnchor="end" fill="var(--muted-foreground)">
              H (m)
            </text>

            <polyline points={line(samples, pumpH)} fill="none" stroke="var(--series-1)" strokeWidth={2 * k} />
            {curve && <polyline points={line(curve.Q, curve.H)} fill="none" stroke="var(--series-2)" strokeWidth={2 * k} />}

            {op && !op.closed && (
              <g>
                <line x1={sx(op.Q)} x2={sx(op.Q)} y1={sy(op.H)} y2={M.t + H} stroke="var(--viz-muted)" strokeDasharray="3 3" />
                <circle cx={sx(op.Q)} cy={sy(op.H)} r={5 * k} fill="var(--foreground)" stroke="var(--viz-surface)" strokeWidth={2} />
                <text x={sx(op.Q) + 8 * k} y={sy(op.H) - 8 * k} fill="var(--foreground)" fontWeight={600}>
                  Operating point: {fmt(op.Q * 1000)} L/s, {fmt(op.H)} m
                </text>
              </g>
            )}
            {op?.closed && (
              <text x={M.l + W / 2} y={M.t + 16 * k} textAnchor="middle" fill="var(--destructive)" fontWeight={600}>
                Shut-off head is below the system curve: no flow
              </text>
            )}

            {hoverQ !== null && (
              <g pointerEvents="none">
                <line x1={sx(hoverQ)} x2={sx(hoverQ)} y1={M.t} y2={M.t + H} stroke="var(--viz-muted)" strokeDasharray="3 3" />
                <text x={sx(hoverQ) + 6 * k} y={M.t + H - 6 * k} fill="var(--foreground)" className="tabular-nums">
                  {fmt(hoverQ * 1000)} L/s: pump {fmt(pumpHead(pump, hoverQ))} m
                  {sysAt(hoverQ) !== null && `, system ${fmt(sysAt(hoverQ)!)} m`}
                </text>
              </g>
            )}
          </svg>
        )}
      </div>
    </div>
  );
}
