"use client";

import { useElementSize } from "@/hooks/useElementSize";
import { fmt, fmtSci } from "@/lib/format";
import { colebrook, RE_LAMINAR, RE_TURBULENT } from "@/lib/solvers/friction";
import { usePipeAnalysis, usePipeStore } from "@/store/pipeState";
import { useUiStore } from "@/store/uiState";

const RE = [1e3, 1e8];
const F = [0.008, 0.1];
const ROUGHNESS = [0, 1e-4, 1e-3, 0.005, 0.01, 0.05];
const decades = (a: number, b: number) => Array.from({ length: Math.round(Math.log10(b / a)) + 1 }, (_, i) => a * 10 ** i);

/** Moody chart with the selected (or first) pipe marked at its (Re, f). */
export function MoodyChart() {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const k = useUiStore((s) => (s.presentation ? 1.25 : 1));
  const system = usePipeStore((s) => s.system);
  const selection = usePipeStore((s) => s.selection);
  const result = usePipeAnalysis();
  const pipe = system.pipes.find((p) => p.id === selection?.id) ?? system.pipes[0];
  const pf = pipe && result.ok ? result.pipes.find((p) => p.id === pipe.id) : undefined;
  const rr = pipe ? pipe.roughness / pipe.D : null;

  const font = 11 * k;
  const M = { l: 44 * k, r: 54 * k, t: 10 * k, b: 30 * k };
  const W = Math.max(width - M.l - M.r, 10);
  const H = Math.max(height - M.t - M.b, 10);
  const sx = (Re: number) => M.l + (Math.log10(Re / RE[0]) / Math.log10(RE[1] / RE[0])) * W;
  const sy = (f: number) => M.t + (Math.log10(F[1] / f) / Math.log10(F[1] / F[0])) * H;
  const turbulent = (r: number) =>
    Array.from({ length: 60 }, (_, i) => RE_TURBULENT * (RE[1] / RE_TURBULENT) ** (i / 59))
      .map((Re) => `${sx(Re)},${sy(Math.max(F[0], colebrook(Re, r)))}`)
      .join(" ");
  const fTicks = [0.01, 0.02, 0.03, 0.05, 0.1];

  return (
    <div className="flex h-full flex-col gap-1">
      <div className="text-xs text-muted-foreground">
        {pf && pipe
          ? `Pipe ${pipe.label}: Re = ${fmtSci(pf.Re)}, ε/D = ${fmtSci(rr!)}, f = ${fmt(pf.f)} (${pf.regime})`
          : "Add a pipe to place it on the chart."}
      </div>
      <div ref={ref} className="relative min-h-0 flex-1">
        {width > 0 && (
          <svg width={width} height={height} className="absolute inset-0" style={{ fontSize: font }} role="img" aria-label="Moody chart">
            <rect x={sx(RE_LAMINAR)} y={M.t} width={sx(RE_TURBULENT) - sx(RE_LAMINAR)} height={H} fill="var(--viz-grid)" opacity={0.6} />
            <text x={(sx(RE_LAMINAR) + sx(RE_TURBULENT)) / 2} y={M.t + H - 4 * k} textAnchor="middle" fill="var(--muted-foreground)" style={{ fontSize: font * 0.85 }}>
              transition
            </text>
            {decades(RE[0], RE[1]).map((Re) => (
              <g key={Re}>
                <line x1={sx(Re)} x2={sx(Re)} y1={M.t} y2={M.t + H} stroke="var(--viz-grid)" />
                <text x={sx(Re)} y={M.t + H + font + 4 * k} textAnchor="middle" fill="var(--muted-foreground)">
                  10{superscript(Math.round(Math.log10(Re)))}
                </text>
              </g>
            ))}
            {fTicks.map((f) => (
              <g key={f}>
                <line x1={M.l} x2={M.l + W} y1={sy(f)} y2={sy(f)} stroke="var(--viz-grid)" />
                <text x={M.l - 5 * k} y={sy(f)} dy="0.32em" textAnchor="end" fill="var(--muted-foreground)">
                  {f}
                </text>
              </g>
            ))}
            <text x={M.l + W} y={M.t + H + 2 * font + 6 * k} textAnchor="end" fill="var(--muted-foreground)">
              Reynolds number Re
            </text>
            <text x={M.l + 4 * k} y={M.t + font} fill="var(--muted-foreground)">
              f
            </text>
            <text x={M.l + W + 4 * k} y={M.t - 1} fill="var(--muted-foreground)" style={{ fontSize: font * 0.85 }}>
              ε/D
            </text>

            <line x1={sx(RE[0])} y1={sy(64 / RE[0])} x2={sx(RE_LAMINAR)} y2={sy(64 / RE_LAMINAR)} stroke="var(--viz-ink)" strokeWidth={1.5 * k} />
            <text x={sx(1.3e3)} y={sy(64 / 1.3e3) - 6 * k} fill="var(--muted-foreground)" style={{ fontSize: font * 0.85 }}>
              64/Re
            </text>
            {ROUGHNESS.map((r) => (
              <g key={r}>
                <polyline points={turbulent(r)} fill="none" stroke="var(--viz-muted)" strokeWidth={k} />
                <text x={M.l + W + 4 * k} y={sy(Math.max(F[0], colebrook(RE[1], r)))} dy="0.32em" fill="var(--muted-foreground)" style={{ fontSize: font * 0.85 }}>
                  {r === 0 ? "smooth" : String(r)}
                </text>
              </g>
            ))}
            {rr !== null && rr > 0 && <polyline points={turbulent(rr)} fill="none" stroke="var(--series-1)" strokeWidth={2 * k} />}
            {pf && pf.Re >= RE[0] && pf.Re <= RE[1] && Number.isFinite(pf.f) && (
              <g>
                <circle cx={sx(pf.Re)} cy={sy(Math.min(F[1], Math.max(F[0], pf.f)))} r={5 * k} fill="var(--series-1)" stroke="var(--viz-surface)" strokeWidth={2} />
              </g>
            )}
          </svg>
        )}
      </div>
    </div>
  );
}

const superscript = (n: number) =>
  String(n)
    .split("")
    .map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)] ?? c)
    .join("");
