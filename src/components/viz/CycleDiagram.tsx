"use client";

import { useState, type PointerEvent } from "react";
import { useElementSize } from "@/hooks/useElementSize";
import { fmt, fmtParam } from "@/lib/format";
import { niceStep } from "@/lib/layout/beam";
import { heatColour, pointAt } from "@/lib/layout/cycle";
import { CRITICAL, saturation, P_MAX_SUPPORTED, P_MIN } from "@/lib/properties/steamIF97";
import type { CycleSolution, CycleState } from "@/lib/solvers/cycle";
import { useCycleAnalysis, useCycleStore } from "@/store/cycleState";
import { useUiStore } from "@/store/uiState";
import type { CycleSystem } from "@/types/cycle";

type Chart = "Ts" | "Pv";
type Pt = { x: number; y: number };

// Saturation dome of water, computed once: liquid and vapour lines up to 350 °C (the IF97
// region 4 data used here), then closed dashed to the critical point.
let dome: { liquid: CycleState[]; vapour: CycleState[] } | null = null;
function steamDome() {
  if (!dome) {
    const ps = Array.from({ length: 60 }, (_, i) => P_MIN * 1.01 * (P_MAX_SUPPORTED / (P_MIN * 1.01)) ** (i / 59));
    const sat = ps.map((p) => ({ p, ...saturation(p) }));
    const st = (p: number, T: number, r: { v: number; h: number; s: number }): CycleState => ({ p, T, ...r, u: r.h - p * r.v, x: null });
    dome = { liquid: sat.map((s) => st(s.p, s.T, s.liquid)), vapour: sat.map((s) => st(s.p, s.T, s.vapour)) };
  }
  return dome;
}

const axes = {
  Ts: { x: (s: CycleState) => s.s / 1e3, y: (s: CycleState) => s.T, xLabel: "s (kJ/kg·K)", yLabel: "T (K)" },
  Pv: { x: (s: CycleState) => s.v, y: (s: CycleState) => s.p / 1e3, xLabel: "v (m³/kg)", yLabel: "p (kPa)" },
};

/** Which target a drag on this state edits, if any: T on the T-s chart; p or v on the P-v chart. */
function dragEdit(sys: CycleSystem, sol: CycleSolution, stateIndex: number, chart: Chart) {
  if (stateIndex === 0) {
    if (chart === "Ts" && "T" in sys.start) return { axis: "y" as const, apply: (_: number, y: number) => ({ start: { p: sys.start.p, T: Math.max(200, y) } }) };
    return null;
  }
  const proc = sys.processes[stateIndex - 1];
  const from = sol.states[stateIndex - 1];
  const t = proc.target;
  if (chart === "Ts" && t.kind === "temperature") return { axis: "y" as const, apply: (_: number, y: number) => ({ target: { kind: "temperature" as const, T: Math.max(200, y) } }) };
  if (chart === "Pv" && t.kind === "pressure") return { axis: "y" as const, apply: (_: number, y: number) => ({ target: { kind: "pressure" as const, p: Math.max(1e3, y * 1e3) } }) };
  if (chart === "Pv" && t.kind === "pressureRatio") return { axis: "y" as const, apply: (_: number, y: number) => ({ target: { kind: "pressureRatio" as const, r: Math.max(0.01, (y * 1e3) / from.p) } }) };
  if (chart === "Pv" && t.kind === "volumeRatio") return { axis: "x" as const, apply: (x: number) => ({ target: { kind: "volumeRatio" as const, r: Math.max(0.01, x / from.v) } }) };
  return null;
}

/** T-s or P-v diagram of the cycle. Drag state points whose targets the chart can edit. */
export function CycleDiagram({ chart }: { chart: Chart }) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const k = useUiStore((s) => (s.presentation ? 1.25 : 1));
  const system = useCycleStore((s) => s.system);
  const phase = useCycleStore((s) => s.phase);
  const selection = useCycleStore((s) => s.selection);
  const result = useCycleAnalysis();
  const [drag, setDrag] = useState<{ index: number; frame: Frame } | null>(null);

  if (!result.ok) return <p className="py-6 text-center text-sm text-destructive">{result.message}</p>;
  const sol = result;
  const ax = axes[chart];
  const logScale = chart === "Pv" && system.fluid.kind === "steam";
  const steam = system.fluid.kind === "steam" ? steamDome() : null;

  const font = 11 * k;
  const M = { l: 52 * k, r: 14 * k, t: 12 * k, b: 30 * k };
  const W = Math.max(width - M.l - M.r, 10);
  const H = Math.max(height - M.t - M.b, 10);
  const frame = drag?.frame ?? makeFrame(sol, ax, logScale, steam);
  const fx = (x: number) => (logScale ? Math.log10(x) : x);
  const sx = (x: number) => M.l + ((fx(x) - frame.x0) / (frame.x1 - frame.x0)) * W;
  const sy = (y: number) => M.t + ((frame.y1 - fx(y)) / (frame.y1 - frame.y0)) * H;
  const inv = (px: number, py: number) => {
    const x = frame.x0 + ((px - M.l) / W) * (frame.x1 - frame.x0);
    const y = frame.y1 - ((py - M.t) / H) * (frame.y1 - frame.y0);
    return logScale ? { x: 10 ** x, y: 10 ** y } : { x, y };
  };
  const pts = (states: CycleState[]): Pt[] => states.map((s) => ({ x: sx(ax.x(s)), y: sy(ax.y(s)) }));
  const line = (p: Pt[]) => p.map((q) => `${q.x},${q.y}`).join(" ");
  const loop = sol.processes.flatMap((p) => pts(p.path));
  const marker = pointAt(system, sol, phase);
  const selectedIndex = selection?.kind === "process" ? system.processes.findIndex((p) => p.id === selection.id) : -1;

  const onDown = (e: PointerEvent, index: number) => {
    if (!dragEdit(system, sol, index, chart)) return;
    e.stopPropagation();
    (e.currentTarget as Element).closest("svg")!.setPointerCapture(e.pointerId);
    setDrag({ index, frame });
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    const r = e.currentTarget.getBoundingClientRect();
    const { x, y } = inv(e.clientX - r.left, e.clientY - r.top);
    const edit = dragEdit(system, sol, drag.index, chart);
    if (!edit) return;
    const store = useCycleStore.getState();
    const change = edit.apply(x, y);
    // Round to friendly numbers so the panel shows 1250 K, not 1249.73 K.
    if ("start" in change) store.setSystem({ start: { p: change.start.p, T: Math.round(change.start.T) } });
    else {
      const t = change.target;
      const rounded =
        t.kind === "temperature" ? { ...t, T: Math.round(t.T) } : t.kind === "pressure" ? { ...t, p: Number(t.p.toPrecision(3)) } : { ...t, r: Number(t.r.toPrecision(3)) };
      store.setTarget(system.processes[drag.index - 1].id, rounded);
    }
  };

  const ticks = (a0: number, a1: number, log: boolean) => {
    if (log) return Array.from({ length: Math.floor(a1) - Math.ceil(a0) + 1 }, (_, i) => Math.ceil(a0) + i);
    const step = niceStep(a1 - a0, 5);
    const out: number[] = [];
    for (let v = Math.ceil(a0 / step) * step; v <= a1 + 1e-9; v += step) out.push(v);
    return out;
  };
  const label = (v: number, log: boolean) => (log ? `10${sup(v)}` : fmtParam(v));

  return (
    <div ref={ref} className="relative h-full w-full">
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className="absolute inset-0 touch-none select-none"
          style={{ fontSize: font }}
          onPointerMove={onMove}
          onPointerUp={() => setDrag(null)}
          role="img"
          aria-label={chart === "Ts" ? "Temperature–entropy diagram" : "Pressure–volume diagram"}
        >
          {ticks(frame.y0, frame.y1, logScale).map((v) => (
            <g key={`y${v}`}>
              <line x1={M.l} x2={M.l + W} y1={sy(logScale ? 10 ** v : v)} y2={sy(logScale ? 10 ** v : v)} stroke="var(--viz-grid)" />
              <text x={M.l - 5 * k} y={sy(logScale ? 10 ** v : v)} dy="0.32em" textAnchor="end" fill="var(--muted-foreground)">
                {label(v, logScale)}
              </text>
            </g>
          ))}
          {ticks(frame.x0, frame.x1, logScale).map((v) => (
            <text key={`x${v}`} x={sx(logScale ? 10 ** v : v)} y={M.t + H + font + 4 * k} textAnchor="middle" fill="var(--muted-foreground)">
              {label(v, logScale)}
            </text>
          ))}
          <text x={M.l + W} y={M.t + H + 2 * font + 6 * k} textAnchor="end" fill="var(--muted-foreground)">
            {ax.xLabel}
          </text>
          <text x={M.l + 4 * k} y={M.t + font} fill="var(--muted-foreground)">
            {ax.yLabel}
          </text>

          {steam && (
            <g fill="none" stroke="var(--viz-muted)" strokeWidth={1.2 * k}>
              <polyline points={line(pts(steam.liquid))} />
              <polyline points={line(pts(steam.vapour))} />
              <polyline
                points={line([pts([steam.liquid.at(-1)!])[0], { x: sx(chart === "Ts" ? CRITICAL.s / 1e3 : CRITICAL.v), y: sy(chart === "Ts" ? CRITICAL.T : CRITICAL.p / 1e3) }, pts([steam.vapour.at(-1)!])[0]])}
                strokeDasharray="4 3"
              />
            </g>
          )}

          <polygon points={line(loop)} fill="var(--foreground)" fillOpacity={0.06} />
          {sol.processes.map((p, i) => (
            <polyline
              key={p.id}
              points={line(pts(p.path))}
              fill="none"
              stroke={heatColour(p.q, sol.qIn)}
              strokeWidth={(i === selectedIndex ? 3.5 : 2.2) * k}
              strokeDasharray={p.reversible ? undefined : `${5 * k} ${4 * k}`}
              style={{ cursor: "pointer" }}
              onPointerDown={() => useCycleStore.getState().select({ kind: "process", id: system.processes[i].id })}
            />
          ))}

          {sol.states.map((st, i) => {
            const [x, y] = [sx(ax.x(st)), sy(ax.y(st))];
            const edit = dragEdit(system, sol, i, chart);
            return (
              <g key={i} onPointerDown={(e) => onDown(e, i)} style={{ cursor: edit ? (edit.axis === "y" ? "ns-resize" : "ew-resize") : "default" }}>
                <circle cx={x} cy={y} r={(edit ? 6 : 4.5) * k} fill="var(--viz-surface)" stroke="var(--foreground)" strokeWidth={1.8 * k} />
                <text x={x + 7 * k} y={y - 6 * k} fill="var(--foreground)" fontWeight={700}>
                  {i + 1}
                </text>
                <title>
                  State {i + 1}: {fmt(st.T)} K ({fmt(st.T - 273.15)} °C), {fmt(st.p / 1e3)} kPa
                  {edit ? ` · drag to change ${edit.axis === "y" ? (chart === "Ts" ? "T" : "p") : "v"}` : ""}
                </title>
              </g>
            );
          })}

          <circle cx={sx(ax.x(marker.state))} cy={sy(ax.y(marker.state))} r={5 * k} fill="var(--viz-select)" stroke="var(--viz-surface)" strokeWidth={2} pointerEvents="none" />
        </svg>
      )}
    </div>
  );
}

type Frame = { x0: number; x1: number; y0: number; y1: number };

// Axis ranges from the cycle (and the dome for steam), padded; in log10 units on a log chart.
function makeFrame(sol: CycleSolution, ax: (typeof axes)[Chart], log: boolean, steam: ReturnType<typeof steamDome> | null): Frame {
  const states = sol.processes.flatMap((p) => p.path);
  const extra = steam ? [...steam.liquid, ...steam.vapour].filter((s) => s.T > 0.9 * Math.min(...states.map((st) => st.T))) : [];
  const f = (v: number) => (log ? Math.log10(v) : v);
  const xs = [...states, ...extra].map((s) => f(ax.x(s)));
  const ys = [...states, ...extra].map((s) => f(ax.y(s)));
  const pad = (lo: number, hi: number, frac: number) => {
    const span = hi - lo || Math.abs(hi) || 1;
    return [lo - span * frac, hi + span * frac];
  };
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs), 0.08);
  const [y0, y1] = pad(Math.min(...ys), Math.max(...ys), 0.1);
  return { x0: log ? x0 : Math.max(x0, ax === axes.Pv ? 0 : -Infinity), x1, y0: log ? y0 : Math.max(0, y0), y1 };
}

const sup = (n: number) =>
  String(n)
    .split("")
    .map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)] ?? (c === "-" ? "⁻" : c))
    .join("");
