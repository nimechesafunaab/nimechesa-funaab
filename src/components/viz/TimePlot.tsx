"use client";

import { useId, useState } from "react";
import { useElementSize } from "@/hooks/useElementSize";
import { fmt, fmtParam } from "@/lib/format";
import { useUiStore } from "@/store/uiState";

export interface PlotSeries {
  label: string;
  color: string;
  values: number[];
}

interface Props {
  t: number[];
  series: PlotSeries[];
  window: number; // seconds of history shown
  yLabel: string;
  overlay?: string; // message drawn over the plot, e.g. while a mode is animating
}

function niceCeil(v: number) {
  const e = 10 ** Math.floor(Math.log10(v));
  const f = v / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e;
}

/** Scrolling multi-series line plot with a symmetric y-axis and a hover crosshair. */
export function TimePlot({ t, series, window, yLabel, overlay }: Props) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const [hoverX, setHoverX] = useState<number | null>(null);
  const clipId = `clip${useId().replace(/[^A-Za-z0-9]/g, "")}`;
  const k = useUiStore((s) => (s.presentation ? 1.25 : 1));
  const font = 12 * k;
  const M = { l: 48 * k, r: 52 * k, t: 10 * k, b: 24 * k };
  const W = Math.max(width - M.l - M.r, 10);
  const H = Math.max(height - M.t - M.b, 10);

  const tEnd = Math.max(window, t[t.length - 1] ?? 0);
  const t0 = tEnd - window;
  let maxAbs = 0;
  for (const s of series) for (const v of s.values) maxAbs = Math.max(maxAbs, Math.abs(v));
  const yMax = niceCeil(maxAbs > 0 ? maxAbs : 1);
  const sx = (tt: number) => M.l + ((tt - t0) / window) * W;
  const sy = (v: number) => M.t + H / 2 - (v / yMax) * (H / 2);

  const xStep = niceCeil(window / 6);
  const xTicks: number[] = [];
  for (let v = Math.ceil(t0 / xStep) * xStep; v <= tEnd + 1e-9; v += xStep) xTicks.push(v);
  const yTicks = [-yMax, -yMax / 2, 0, yMax / 2, yMax];

  // Direct labels at the line ends, pushed apart so they never overlap.
  const last = t.length - 1;
  const ends = series
    .map((s, i) => ({ i, y: last >= 0 ? sy(s.values[last]) : sy(0) }))
    .sort((a, b) => a.y - b.y);
  const gap = font * 1.15;
  ends.forEach((e, j) => j > 0 && (e.y = Math.max(e.y, ends[j - 1].y + gap)));

  let hover: number | null = null;
  if (hoverX !== null && t.length) {
    const target = t0 + ((hoverX - M.l) / W) * window;
    hover = t.reduce((best, tt, i) => (Math.abs(tt - target) < Math.abs(t[best] - target) ? i : best), 0);
  }

  return (
    <div className="flex h-full flex-col gap-1">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="font-medium">{yLabel}</span>
        {series.length > 1 &&
          series.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 rounded" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
      </div>
      <div ref={ref} className="relative min-h-0 flex-1">
        {width > 0 && (
          <svg
            width={width}
            height={height}
            className="absolute inset-0"
            style={{ fontSize: font }}
            onPointerMove={(e) => setHoverX(e.clientX - e.currentTarget.getBoundingClientRect().left)}
            onPointerLeave={() => setHoverX(null)}
            role="img"
            aria-label={`${yLabel} against time`}
          >
            {yTicks.map((v) => (
              <g key={v}>
                <line
                  x1={M.l}
                  x2={M.l + W}
                  y1={sy(v)}
                  y2={sy(v)}
                  stroke={v === 0 ? "var(--viz-muted)" : "var(--viz-grid)"}
                  strokeWidth={1}
                />
                <text x={M.l - 6} y={sy(v)} dy="0.32em" textAnchor="end" fill="var(--muted-foreground)">
                  {fmtParam(v)}
                </text>
              </g>
            ))}
            {xTicks.map((v) => (
              <text key={v} x={sx(v)} y={M.t + H + font + 4} textAnchor="middle" fill="var(--muted-foreground)">
                {fmtParam(v)}
              </text>
            ))}
            <text x={M.l + W + 14} y={M.t + H + font + 4} fill="var(--muted-foreground)">
              t (s)
            </text>

            <clipPath id={clipId}>
              <rect x={M.l} y={M.t} width={W} height={H} />
            </clipPath>
            <g clipPath={`url(#${clipId})`}>
              {series.map((s) => (
                <polyline
                  key={s.label}
                  points={s.values.map((v, i) => `${sx(t[i])},${sy(v)}`).join(" ")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              ))}
            </g>

            {last >= 0 &&
              ends.map(({ i, y }) => (
                <g key={series[i].label}>
                  <circle
                    cx={sx(t[last])}
                    cy={sy(series[i].values[last])}
                    r={4}
                    fill={series[i].color}
                    stroke="var(--viz-surface)"
                    strokeWidth={2}
                  />
                  <text x={M.l + W + 8} y={y} dy="0.32em" fill="var(--foreground)" fontWeight={600}>
                    {series[i].label}
                  </text>
                </g>
              ))}

            {hover !== null && (
              <g pointerEvents="none">
                <line x1={sx(t[hover])} x2={sx(t[hover])} y1={M.t} y2={M.t + H} stroke="var(--viz-muted)" strokeDasharray="3 3" />
                {series.map((s) => (
                  <circle
                    key={s.label}
                    cx={sx(t[hover!])}
                    cy={sy(s.values[hover!])}
                    r={4}
                    fill={s.color}
                    stroke="var(--viz-surface)"
                    strokeWidth={2}
                  />
                ))}
              </g>
            )}
          </svg>
        )}
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-1 z-10 rounded-md border bg-popover px-2 py-1 text-xs shadow-md"
            style={sx(t[hover]) > width / 2 ? { right: width - sx(t[hover]) + 8 } : { left: sx(t[hover]) + 8 }}
          >
            <div className="font-medium">t = {fmt(t[hover])} s</div>
            {series.map((s) => (
              <div key={s.label} className="flex items-center gap-1.5 tabular-nums">
                <span className="inline-block h-0.5 w-3 rounded" style={{ background: s.color }} />
                {s.label}: {fmt(s.values[hover!])}
              </div>
            ))}
          </div>
        )}
        {overlay && (
          <div className="absolute inset-0 grid place-items-center bg-background/60 text-sm font-medium text-muted-foreground">
            {overlay}
          </div>
        )}
      </div>
    </div>
  );
}
