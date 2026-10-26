"use client";

import { useElementSize } from "@/hooks/useElementSize";
import { fmt } from "@/lib/format";
import { heatColour, pointAt } from "@/lib/layout/cycle";
import { useCycleAnalysis, useCycleStore } from "@/store/cycleState";
import { useUiStore } from "@/store/uiState";
import type { Device } from "@/types/cycle";

type Pt = { x: number; y: number };

// Device glyphs centred on (0, 0), about 2s wide. Flow goes left to right.
function Glyph({ device, s, stroke }: { device: Device; s: number; stroke: string }) {
  const common = { fill: "var(--viz-surface)", stroke, strokeWidth: 1.8 };
  switch (device) {
    case "compressor":
      return <polygon points={`${-s},${-s} ${s},${-s * 0.45} ${s},${s * 0.45} ${-s},${s}`} {...common} />;
    case "turbine":
      return <polygon points={`${-s},${-s * 0.45} ${s},${-s} ${s},${s} ${-s},${s * 0.45}`} {...common} />;
    case "pump":
      return (
        <g>
          <circle r={s * 0.8} {...common} />
          <polygon points={`${-s * 0.35},${-s * 0.45} ${s * 0.5},0 ${-s * 0.35},${s * 0.45}`} fill={stroke} />
        </g>
      );
    case "valve":
      return <polygon points={`${-s},${-s * 0.6} ${s},${s * 0.6} ${s},${-s * 0.6} ${-s},${s * 0.6}`} {...common} />;
    case "piston":
      return (
        <g>
          <rect x={-s * 0.7} y={-s} width={s * 1.4} height={s * 2} {...common} />
          <rect x={-s * 0.7} y={-s * 0.15} width={s * 1.4} height={s * 0.3} fill={stroke} />
          <line x1={0} x2={0} y1={s * 0.15} y2={s * 1.3} stroke={stroke} strokeWidth={2} />
        </g>
      );
    default: {
      // Heat exchangers and burners: a box with a coil.
      const coil = Array.from({ length: 7 }, (_, i) => `${-s * 0.75 + (i * s * 1.5) / 6},${i % 2 ? s * 0.35 : -s * 0.35}`).join(" ");
      return (
        <g>
          <rect x={-s} y={-s * 0.7} width={s * 2} height={s * 1.4} rx={s * 0.2} {...common} />
          <polyline points={coil} fill="none" stroke={stroke} strokeWidth={1.4} />
        </g>
      );
    }
  }
}

/** The cycle as a loop of devices, with the states between them. Click a device to edit it. */
export function CycleSchematic2D() {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const k = useUiStore((s) => (s.presentation ? 1.25 : 1));
  const system = useCycleStore((s) => s.system);
  const selection = useCycleStore((s) => s.selection);
  const phase = useCycleStore((s) => s.phase);
  const result = useCycleAnalysis();
  const n = system.processes.length;

  const [cx, cy] = [width / 2, height / 2];
  const [rx, ry] = [Math.max(width / 2 - 150 * k, 40), Math.max(height / 2 - 64 * k, 30)];
  // Devices sit on an ellipse, starting top-left and running clockwise; states sit between them.
  const at = (f: number): Pt => {
    const a = -Math.PI * 0.75 + 2 * Math.PI * f;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  };
  const device = (i: number) => at((i + 0.5) / n);
  const stateAt = (i: number) => at(i / n);
  const arc = Array.from({ length: 121 }, (_, i) => at(i / 120));
  const s = 18 * k;
  const marker = result.ok ? pointAt(system, result, phase) : null;
  const markerPt = marker ? at((marker.index + marker.t) / n) : null;

  return (
    <div ref={ref} className="relative h-full w-full" style={{ background: "var(--viz-surface)" }}>
      {width > 0 && (
        <svg width={width} height={height} className="absolute inset-0" style={{ fontSize: 12 * k }} role="img" aria-label="Cycle schematic">
          <polyline points={arc.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="var(--viz-ink)" strokeWidth={2 * k} />
          {Array.from({ length: n }, (_, i) => {
            // Flow arrows just after each state.
            const [p, q] = [at(i / n + 0.12 / n), at(i / n + 0.16 / n)];
            const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
            const [ux, uy] = [(q.x - p.x) / len, (q.y - p.y) / len];
            const a = 7 * k;
            return (
              <polygon
                key={`arrow${i}`}
                points={`${q.x + ux * a},${q.y + uy * a} ${q.x - uy * a * 0.6},${q.y + ux * a * 0.6} ${q.x + uy * a * 0.6},${q.y - ux * a * 0.6}`}
                fill="var(--viz-ink)"
              />
            );
          })}

          {system.processes.map((proc, i) => {
            const c = device(i);
            const r = result.ok ? result.processes[i] : null;
            const sel = selection?.kind === "process" && selection.id === proc.id;
            const color = r ? heatColour(r.q, result.ok ? result.qIn : 1) : "var(--viz-muted)";
            const stroke = sel ? "var(--viz-select)" : r && Math.abs(r.q) > 0 ? color : "var(--viz-ink)";
            // Labels go outward from the loop: beside devices on the sides, above or below the rest.
            const side = Math.abs(c.x - cx) / rx > Math.abs(c.y - cy) / ry;
            const above = c.y < cy;
            const out = c.x > cx ? 1 : -1;
            const labelAt: { x: number; y: number; anchor: "start" | "middle" | "end" } = side
              ? { x: out * s * 1.5, y: -2 * k, anchor: out > 0 ? "start" : "end" }
              : { x: 0, y: above ? -s * 1.55 : s * 1.55 + 12 * k, anchor: "middle" };
            const energyDy = side ? 15 * k : above ? -14 * k : 14 * k;
            const energy = r
              ? [Math.abs(r.q) > 1 ? `q = ${fmt(r.q / 1e3)}` : null, Math.abs(r.w) > 1 ? `w = ${fmt(r.w / 1e3)}` : null].filter(Boolean).join(" · ")
              : "";
            return (
              <g
                key={proc.id}
                transform={`translate(${c.x},${c.y})`}
                onPointerDown={() => useCycleStore.getState().select({ kind: "process", id: proc.id })}
                style={{ cursor: "pointer" }}
              >
                <rect x={-s * 1.4} y={-s * 1.4} width={s * 2.8} height={s * 2.8} fill="transparent" />
                <Glyph device={proc.device} s={s} stroke={stroke} />
                <text x={labelAt.x} y={labelAt.y} textAnchor={labelAt.anchor} fill="var(--viz-ink)" fontWeight={600}>
                  {proc.label}
                </text>
                <text x={labelAt.x} y={labelAt.y + energyDy} textAnchor={labelAt.anchor} fill="var(--muted-foreground)">
                  {energy && `${energy} kJ/kg`}
                </text>
              </g>
            );
          })}

          {result.ok &&
            result.states.map((st, i) => {
              const p = stateAt(i);
              return (
                <g key={`s${i}`} transform={`translate(${p.x},${p.y})`} pointerEvents="none">
                  <circle r={10 * k} fill="var(--viz-surface)" stroke="var(--foreground)" strokeWidth={1.6 * k} />
                  <text textAnchor="middle" dy="0.35em" fill="var(--foreground)" fontWeight={700}>
                    {i + 1}
                  </text>
                  <text
                    x={((p.x - cx) / rx) * 22 * k}
                    y={((p.y - cy) / ry) * 22 * k}
                    dy="0.35em"
                    textAnchor={p.x > cx ? "start" : "end"}
                    fill="var(--muted-foreground)"
                  >
                    {fmt(st.T)} K · {fmt(st.p / 1e3)} kPa
                  </text>
                </g>
              );
            })}

          {markerPt && <circle cx={markerPt.x} cy={markerPt.y} r={6 * k} fill="var(--viz-select)" stroke="var(--viz-surface)" strokeWidth={2} />}
        </svg>
      )}
      {!result.ok && (
        <p className="absolute top-2 left-2 rounded-md border bg-background/90 px-2 py-1 text-sm font-medium text-destructive">{result.message}</p>
      )}
    </div>
  );
}
