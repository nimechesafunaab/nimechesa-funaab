"use client";

import { useState, type PointerEvent, type ReactNode } from "react";
import { useElementSize } from "@/hooks/useElementSize";
import { fmt, fmtParam } from "@/lib/format";
import { niceStep, snapStep, snapX, xScale } from "@/lib/layout/beam";
import { wAt } from "@/lib/solvers/beam";
import { useBeamAnalysis, useBeamStore, type BeamCollection } from "@/store/beamState";
import { useUiStore } from "@/store/uiState";
import type { Id, Support } from "@/types/beam";

type Pt = { x: number; y: number };
type Drag = { kind: BeamCollection; id: Id; part: "x" | "x1" | "x2" | "body"; grab: number };

const pts = (p: Pt[]) => p.map((q) => `${q.x},${q.y}`).join(" ");

/** Triangle arrowhead with its tip at `tip`, pointing along unit vector `dir`. */
function head(tip: Pt, dir: Pt, size: number) {
  const base = { x: tip.x - dir.x * size, y: tip.y - dir.y * size };
  const n = { x: -dir.y * size * 0.55, y: dir.x * size * 0.55 };
  return pts([tip, { x: base.x + n.x, y: base.y + n.y }, { x: base.x - n.x, y: base.y - n.y }]);
}

/** Editable beam: drag supports and loads along it; the deflected shape is overlaid. */
export function Beam2D() {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const k = useUiStore((s) => (s.presentation ? 1.25 : 1));
  const system = useBeamStore((s) => s.system);
  const selection = useBeamStore((s) => s.selection);
  const hoverX = useBeamStore((s) => s.hoverX);
  const showReactions = useBeamStore((s) => s.showReactions);
  const result = useBeamAnalysis();
  const [drag, setDrag] = useState<Drag | null>(null);

  const L = system.length;
  const { sx, toX, span } = xScale(width, L, k);
  const beamY = height * 0.44;
  const T = 10 * k;
  const top = beamY - T / 2;
  const bottom = beamY + T / 2;
  const font = 12 * k;
  const isSel = (id: Id) => selection?.id === id;
  const ink = (id: Id, base: string) => (isSel(id) ? "var(--viz-select)" : base);

  const wMax = Math.max(1, ...system.distributed.flatMap((d) => [Math.abs(d.w1), Math.abs(d.w2)]));
  const wPx = (w: number) => (Math.abs(w) / wMax) * 44 * k;

  // Deflected shape, exaggerated so the largest deflection is 28 px.
  const vMax = result.stable ? Math.abs(result.maxDeflection.value) : 0;
  const gain = vMax > 0 ? (28 * k) / vMax : 0;
  const exaggeration = gain / (span / L);

  const svgX = (e: PointerEvent) => {
    const svg = (e.currentTarget as Element).closest("svg")!;
    return toX(e.clientX - svg.getBoundingClientRect().left);
  };
  // `grabAt` turns the pointer x into the offset kept while dragging (a distributed load's body).
  const start = (kind: BeamCollection, id: Id, part: Drag["part"], grabAt?: (x: number) => number) => (e: PointerEvent) => {
    e.stopPropagation();
    useBeamStore.getState().select({ kind, id });
    (e.currentTarget as Element).closest("svg")!.setPointerCapture(e.pointerId);
    setDrag({ kind, id, part, grab: grabAt ? grabAt(svgX(e)) : 0 });
  };

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const x = svgX(e);
    const store = useBeamStore.getState();
    store.setHoverX(x >= 0 && x <= L ? x : null);
    if (!drag) return;
    const step = snapStep(L);
    if (drag.kind === "distributed") {
      const d = system.distributed.find((it) => it.id === drag.id);
      if (!d) return;
      if (drag.part === "x1") store.update("distributed", d.id, { x1: Math.min(snapX(x, L), d.x2 - step) });
      else if (drag.part === "x2") store.update("distributed", d.id, { x2: Math.max(snapX(x, L), d.x1 + step) });
      else {
        const len = d.x2 - d.x1;
        const x1 = Math.min(Math.max(snapX(x - drag.grab, L), 0), L - len);
        store.update("distributed", d.id, { x1, x2: x1 + len });
      }
    } else {
      store.update(drag.kind, drag.id, { x: snapX(x, L) });
    }
  };

  const ruler = niceStep(L);
  const ticks = Array.from({ length: Math.floor(L / ruler + 1e-9) + 1 }, (_, i) => i * ruler);

  return (
    <div ref={ref} className="relative h-full w-full" style={{ background: "var(--viz-surface)" }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className="absolute inset-0 touch-none select-none"
          style={{ fontSize: font, cursor: drag ? "grabbing" : "default" }}
          onPointerMove={onMove}
          onPointerUp={() => setDrag(null)}
          onPointerLeave={() => !drag && useBeamStore.getState().setHoverX(null)}
          onPointerDown={() => useBeamStore.getState().select(null)}
          role="img"
          aria-label="Beam with supports and loads"
        >
          {/* Beam body: click to edit the beam itself. */}
          <rect
            x={sx(0)}
            y={top}
            width={span}
            height={T}
            fill="var(--viz-muted)"
            fillOpacity={0.35}
            stroke={selection === null ? "var(--viz-select)" : "var(--viz-ink)"}
            strokeWidth={1.5 * k}
            rx={2}
          />

          {result.stable && gain > 0 && (
            <>
              <polyline
                points={result.nodes.x.map((x, i) => `${sx(x)},${beamY - result.nodes.v[i] * gain}`).join(" ")}
                fill="none"
                stroke="var(--series-1)"
                strokeWidth={2 * k}
                strokeDasharray={`${6 * k} ${4 * k}`}
                pointerEvents="none"
              />
              <text x={8 * k} y={16 * k} fill="var(--muted-foreground)">
                Deflected shape (dashed), exaggerated ×{fmt(exaggeration, 2)}
              </text>
            </>
          )}
          {!result.stable && (
            <text x={8 * k} y={16 * k} fill="var(--destructive)" fontWeight={600}>
              Unstable: {result.message}
            </text>
          )}

          {system.distributed.map((d) => {
            const [xa, xb] = [sx(d.x1), sx(d.x2)];
            const env = (x: number) => top - 4 * k - wPx(wAt(d, x));
            const n = Math.max(2, Math.round((xb - xa) / (22 * k)));
            const arrows = Array.from({ length: n + 1 }, (_, i) => d.x1 + ((d.x2 - d.x1) * i) / n);
            const color = ink(d.id, "var(--viz-force)");
            const uniform = d.w1 === d.w2;
            return (
              <g key={d.id}>
                <polygon
                  points={pts([{ x: xa, y: top }, { x: xa, y: env(d.x1) }, { x: xb, y: env(d.x2) }, { x: xb, y: top }])}
                  fill={color}
                  fillOpacity={0.12}
                  stroke="none"
                  style={{ cursor: "grab" }}
                  onPointerDown={start("distributed", d.id, "body", (x) => x - d.x1)}
                />
                <line x1={xa} y1={env(d.x1)} x2={xb} y2={env(d.x2)} stroke={color} strokeWidth={1.5 * k} />
                {arrows.map((x) => {
                  const w = wAt(d, x);
                  if (Math.abs(wPx(w)) < 3 * k) return null;
                  const [y0, y1] = w > 0 ? [env(x), top] : [top, env(x)];
                  return (
                    <g key={x} pointerEvents="none">
                      <line x1={sx(x)} y1={y0} x2={sx(x)} y2={y1 - Math.sign(y1 - y0) * 5 * k} stroke={color} strokeWidth={1.2 * k} />
                      <polygon points={head({ x: sx(x), y: y1 }, { x: 0, y: Math.sign(y1 - y0) }, 6 * k)} fill={color} />
                    </g>
                  );
                })}
                {(["x1", "x2"] as const).map((part) => (
                  <circle
                    key={part}
                    cx={part === "x1" ? xa : xb}
                    cy={env(d[part])}
                    r={5 * k}
                    fill="var(--viz-surface)"
                    stroke={color}
                    strokeWidth={1.5 * k}
                    style={{ cursor: "ew-resize" }}
                    onPointerDown={start("distributed", d.id, part)}
                  />
                ))}
                <text
                  x={(xa + xb) / 2}
                  y={Math.min(env(d.x1), env(d.x2)) - 8 * k}
                  textAnchor="middle"
                  fill="var(--viz-ink)"
                  fontWeight={600}
                  pointerEvents="none"
                >
                  {d.label} = {uniform ? fmtParam(d.w1 / 1000) : `${fmtParam(d.w1 / 1000)} → ${fmtParam(d.w2 / 1000)}`} kN/m
                </text>
              </g>
            );
          })}

          {system.pointLoads.map((p) => {
            const x = sx(p.x);
            const len = 58 * k;
            const color = ink(p.id, "var(--viz-force)");
            const down = p.P >= 0;
            const [tail, tip] = down ? [top - len, top] : [top, top - len];
            return (
              <g key={p.id} onPointerDown={start("pointLoads", p.id, "x")} style={{ cursor: "ew-resize" }}>
                <rect x={x - 12 * k} y={top - len - 4 * k} width={24 * k} height={len + 4 * k} fill="transparent" />
                <line x1={x} y1={tail} x2={x} y2={tip + (down ? -8 : 8) * k} stroke={color} strokeWidth={2.5 * k} />
                <polygon points={head({ x, y: tip }, { x: 0, y: down ? 1 : -1 }, 10 * k)} fill={color} />
                <text x={x} y={top - len - 8 * k} textAnchor="middle" fill="var(--viz-ink)" fontWeight={600}>
                  {p.label} = {fmtParam(p.P / 1000)} kN
                </text>
              </g>
            );
          })}

          {system.moments.map((m) => (
            <MomentGlyph
              key={m.id}
              x={sx(m.x)}
              y={beamY}
              k={k}
              ccw={m.M >= 0}
              color={ink(m.id, "var(--viz-force)")}
              label={`${m.label} = ${fmtParam(m.M / 1000)} kN·m`}
              onPointerDown={start("moments", m.id, "x")}
            />
          ))}

          {system.supports.map((s) => {
            const r = result.stable ? result.reactions.find((re) => re.supportId === s.id) : undefined;
            return (
              <g key={s.id} onPointerDown={start("supports", s.id, "x")} style={{ cursor: "ew-resize" }}>
                <SupportGlyph support={s} x={sx(s.x)} beamY={beamY} bottom={bottom} k={k} L={L} color={ink(s.id, "var(--viz-ink)")} />
                <text x={sx(s.x)} y={bottom + 44 * k} textAnchor="middle" fill="var(--viz-ink)" fontWeight={700}>
                  {s.label}
                </text>
                {showReactions && r && (
                  <text x={sx(s.x)} y={bottom + 60 * k} textAnchor="middle" fill="var(--viz-reaction)" fontWeight={600}>
                    {`R = ${fmt(r.F / 1000)} kN ${r.F >= 0 ? "↑" : "↓"}`}
                    {s.kind === "fixed" && (
                      <tspan x={sx(s.x)} dy={font * 1.25}>
                        {`M = ${fmt(Math.abs(r.M) / 1000)} kN·m ${r.M >= 0 ? "↺" : "↻"}`}
                      </tspan>
                    )}
                  </text>
                )}
              </g>
            );
          })}

          <g pointerEvents="none">
            <line x1={sx(0)} x2={sx(L)} y1={height - 22 * k} y2={height - 22 * k} stroke="var(--viz-muted)" />
            {ticks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={height - 22 * k} y2={height - 17 * k} stroke="var(--viz-muted)" />
                <text x={sx(t)} y={height - 5 * k} textAnchor="middle" fill="var(--muted-foreground)">
                  {fmtParam(t)}
                </text>
              </g>
            ))}
            <text x={sx(L) + 10 * k} y={height - 18 * k} fill="var(--muted-foreground)">
              x (m)
            </text>
          </g>

          {hoverX !== null && (
            <g pointerEvents="none">
              <line
                x1={sx(hoverX)}
                x2={sx(hoverX)}
                y1={24 * k}
                y2={height - 22 * k}
                stroke="var(--viz-muted)"
                strokeDasharray={`${3 * k} ${3 * k}`}
              />
              <text x={sx(hoverX)} y={34 * k} dx={4 * k} fill="var(--muted-foreground)">
                x = {fmt(hoverX)} m
              </text>
            </g>
          )}
        </svg>
      )}
    </div>
  );
}

function MomentGlyph(props: {
  x: number;
  y: number;
  k: number;
  ccw: boolean;
  color: string;
  label: string;
  onPointerDown: (e: PointerEvent) => void;
}): ReactNode {
  const { x, y, k, ccw, color, label } = props;
  const r = 20 * k;
  // Angles measured counter-clockwise (y up); SVG y points down, so flip sin.
  const at = (deg: number) => ({ x: x + r * Math.cos((deg * Math.PI) / 180), y: y - r * Math.sin((deg * Math.PI) / 180) });
  const [from, to] = ccw ? [-50, 230] : [230, -50];
  const end = at(to);
  const t = (to * Math.PI) / 180;
  const tangent = ccw ? { x: -Math.sin(t), y: -Math.cos(t) } : { x: Math.sin(t), y: Math.cos(t) };
  return (
    <g onPointerDown={props.onPointerDown} style={{ cursor: "ew-resize" }}>
      <circle cx={x} cy={y} r={r + 6 * k} fill="transparent" />
      <path
        d={`M ${at(from).x} ${at(from).y} A ${r} ${r} 0 1 ${ccw ? 0 : 1} ${end.x} ${end.y}`}
        fill="none"
        stroke={color}
        strokeWidth={2.2 * k}
      />
      <polygon points={head({ x: end.x + tangent.x * 4 * k, y: end.y + tangent.y * 4 * k }, tangent, 9 * k)} fill={color} />
      <text x={x} y={y - r - 10 * k} textAnchor="middle" fill="var(--viz-ink)" fontWeight={600}>
        {label}
      </text>
    </g>
  );
}

function SupportGlyph({ support, x, beamY, bottom, k, L, color }: {
  support: Support;
  x: number;
  beamY: number;
  bottom: number;
  k: number;
  L: number;
  color: string;
}) {
  const stroke = { stroke: color, strokeWidth: 1.6 * k, fill: "none" } as const;
  const hatch = (y: number, x0: number, x1: number) =>
    Array.from({ length: Math.floor((x1 - x0) / (6 * k)) }, (_, i) => (
      <line key={i} x1={x0 + i * 6 * k + 6 * k} y1={y} x2={x0 + i * 6 * k} y2={y + 6 * k} {...stroke} strokeWidth={k} />
    ));

  if (support.kind === "fixed") {
    // Wall on the outside of an end; an interior clamp gets hatching both sides.
    const sides = support.x <= 1e-9 ? [-1] : support.x >= L - 1e-9 ? [1] : [-1, 1];
    const h = 26 * k;
    return (
      <g>
        <rect x={x - 14 * k} y={beamY - h - 4 * k} width={28 * k} height={2 * h + 8 * k} fill="transparent" />
        <line x1={x} y1={beamY - h} x2={x} y2={beamY + h} {...stroke} strokeWidth={3 * k} />
        {sides.flatMap((side) =>
          Array.from({ length: 8 }, (_, i) => {
            const y = beamY - h + i * ((2 * h) / 8) + 3 * k;
            return <line key={`${side}${i}`} x1={x} y1={y} x2={x + side * 8 * k} y2={y + 6 * k} {...stroke} strokeWidth={k} />;
          }),
        )}
      </g>
    );
  }
  const w = 13 * k;
  const tri = support.kind === "pin" ? 20 * k : 14 * k;
  const ground = support.kind === "pin" ? bottom + tri : bottom + tri + 8 * k;
  return (
    <g>
      <rect x={x - 18 * k} y={bottom} width={36 * k} height={ground - bottom + 8 * k} fill="transparent" />
      <polygon points={pts([{ x, y: bottom }, { x: x - w, y: bottom + tri }, { x: x + w, y: bottom + tri }])} {...stroke} fill="var(--viz-surface)" />
      {support.kind === "roller" && (
        <>
          <circle cx={x - 6 * k} cy={bottom + tri + 4 * k} r={3.5 * k} {...stroke} />
          <circle cx={x + 6 * k} cy={bottom + tri + 4 * k} r={3.5 * k} {...stroke} />
        </>
      )}
      <line x1={x - 18 * k} x2={x + 18 * k} y1={ground} y2={ground} {...stroke} />
      {hatch(ground, x - 18 * k, x + 18 * k)}
    </g>
  );
}
