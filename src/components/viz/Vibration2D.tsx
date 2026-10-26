"use client";

import { useRef, useState, type PointerEvent } from "react";
import { fmtParam } from "@/lib/format";
import {
  anchorShapes,
  linkShapes,
  MASS_SIZE,
  nodeCentres,
  seriesColor,
  springPoints,
  type LinkShape,
} from "@/lib/layout/vibration";
import { useVibrationSim } from "@/store/vibrationSim";
import { useVibrationStore } from "@/store/vibrationState";
import type { Id, Vec2, VibrationSystem } from "@/types/vibration";

type Box = { x: number; y: number; w: number; h: number };
type Drag = { kind: "masses" | "anchors"; id: Id; offset: Vec2; box: Box };

const SNAP = 0.5;
const snap = (v: number) => Math.round(v / SNAP) * SNAP;
const pts = (p: Vec2[]) => p.map((q) => `${q.x},${q.y}`).join(" ");

// Frame the rest positions, so the view does not jump while things vibrate.
function frame(sys: VibrationSystem): Box {
  const nodes = [...sys.masses, ...sys.anchors].map((n) => n.pos);
  if (nodes.length === 0) return { x: -1, y: -2.5, w: 10, h: 5 };
  const xs = nodes.map((p) => p.x);
  const ys = nodes.map((p) => p.y);
  let x0 = Math.min(...xs) - 1.6;
  let x1 = Math.max(...xs) + 1.6;
  let y0 = Math.min(...ys) - 1.8;
  let y1 = Math.max(...ys) + 1.6;
  const minW = 8;
  const minH = 4.5;
  if (x1 - x0 < minW) [x0, x1] = [(x0 + x1 - minW) / 2, (x0 + x1 + minW) / 2];
  if (y1 - y0 < minH) [y0, y1] = [(y0 + y1 - minH) / 2, (y0 + y1 + minH) / 2];
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function Vibration2D() {
  const system = useVibrationStore((s) => s.system);
  const selection = useVibrationStore((s) => s.selection);
  const tool = useVibrationStore((s) => s.tool);
  const gain = useVibrationStore((s) => s.displayGain);
  const playback = useVibrationStore((s) => s.playback);
  const display = useVibrationSim((s) => s.display);
  const t = useVibrationSim((s) => s.state.t);

  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const box = drag?.box ?? frame(system);
  const centres = nodeCentres(system, display, gain);
  const links = linkShapes(system, centres);
  const anchors = anchorShapes(system, links);
  // Force arrows follow F(t); before the run starts (or while a mode animates) they show full amplitude.
  const forcePhase = playback.kind === "response" && t > 0 ? t : null;

  const isSelected = (id: Id) => selection?.id === id;
  const toLocal = (e: PointerEvent): Vec2 => {
    const ctm = svgRef.current!.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm);
    return { x: p.x, y: p.y };
  };

  const onNodeDown = (e: PointerEvent, kind: "masses" | "anchors", id: Id, pos: Vec2) => {
    e.stopPropagation();
    const store = useVibrationStore.getState();
    store.clickNode(id);
    if (store.tool) return; // connecting, not dragging
    const p = toLocal(e);
    svgRef.current!.setPointerCapture(e.pointerId);
    setDrag({ kind, id, offset: { x: p.x - pos.x, y: p.y - pos.y }, box });
  };

  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const p = toLocal(e);
    const pos = { x: snap(p.x - drag.offset.x), y: snap(p.y - drag.offset.y) };
    const current = system[drag.kind].find((n) => n.id === drag.id)?.pos;
    if (current && (current.x !== pos.x || current.y !== pos.y)) useVibrationStore.getState().move(drag.kind, drag.id, pos);
  };

  const selectLink = (e: PointerEvent, kind: LinkShape["kind"] | "forces", id: Id) => {
    e.stopPropagation();
    if (!useVibrationStore.getState().tool) useVibrationStore.getState().select({ kind, id });
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      className="h-full w-full touch-none select-none"
      style={{ background: "var(--viz-surface)", cursor: tool ? "crosshair" : drag ? "grabbing" : "default" }}
      onPointerMove={onMove}
      onPointerUp={() => setDrag(null)}
      onPointerDown={() => !tool && useVibrationStore.getState().select(null)}
      role="img"
      aria-label="Mass–spring–damper system, 2D view"
    >
      <defs>
        <pattern id="grid" width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M 1 0 L 0 0 0 1" fill="none" stroke="var(--viz-grid)" strokeWidth={0.02} />
        </pattern>
      </defs>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="url(#grid)" />

      {/* Equilibrium marks: displacement is measured from these lines. */}
      {system.masses.map((m) => (
        <line
          key={`eq-${m.id}`}
          x1={m.pos.x}
          x2={m.pos.x}
          y1={m.pos.y - 0.85}
          y2={m.pos.y + 0.85}
          stroke="var(--viz-muted)"
          strokeWidth={0.02}
          strokeDasharray="0.08 0.08"
        />
      ))}

      {links.map((l) => (
        <g key={l.id} onPointerDown={(e) => selectLink(e, l.kind, l.id)} style={{ cursor: tool ? "crosshair" : "pointer" }}>
          {/* Wide transparent stroke: an easy click target, and the selection halo. */}
          <line
            x1={l.p.x}
            y1={l.p.y}
            x2={l.q.x}
            y2={l.q.y}
            stroke={isSelected(l.id) ? "var(--viz-select)" : "transparent"}
            strokeOpacity={0.35}
            strokeWidth={0.42}
            strokeLinecap="round"
          />
          {l.kind === "springs" ? <Spring link={l} /> : <Damper link={l} />}
          <LinkLabel link={l} />
        </g>
      ))}

      {anchors.map((a) => (
        <g
          key={a.id}
          onPointerDown={(e) => onNodeDown(e, "anchors", a.id, a.pos)}
          style={{ cursor: tool ? "crosshair" : "grab" }}
        >
          <rect
            x={a.facing === 1 ? a.pos.x - 0.3 : a.pos.x}
            y={a.top}
            width={0.3}
            height={a.bottom - a.top}
            fill="transparent"
            stroke={isSelected(a.id) || tool?.from === a.id ? "var(--viz-select)" : "none"}
            strokeWidth={0.05}
            strokeDasharray={tool?.from === a.id ? "0.1 0.06" : undefined}
          />
          <line x1={a.pos.x} x2={a.pos.x} y1={a.top} y2={a.bottom} stroke="var(--viz-ink)" strokeWidth={0.07} />
          {Array.from({ length: Math.floor((a.bottom - a.top) / 0.2) }, (_, i) => {
            const y = a.top + 0.1 + i * 0.2;
            return (
              <line
                key={i}
                x1={a.pos.x}
                y1={y}
                x2={a.pos.x - a.facing * 0.2}
                y2={y + 0.2}
                stroke="var(--viz-ink)"
                strokeWidth={0.03}
              />
            );
          })}
        </g>
      ))}

      {system.masses.map((m, i) => {
        const c = centres.get(m.id)!;
        const half = MASS_SIZE / 2;
        const ring = isSelected(m.id) || tool?.from === m.id;
        return (
          <g
            key={m.id}
            onPointerDown={(e) => onNodeDown(e, "masses", m.id, m.pos)}
            style={{ cursor: tool ? "crosshair" : "grab" }}
          >
            {ring && (
              <rect
                x={c.x - half - 0.12}
                y={c.y - half - 0.12}
                width={MASS_SIZE + 0.24}
                height={MASS_SIZE + 0.24}
                rx={0.12}
                fill="none"
                stroke="var(--viz-select)"
                strokeWidth={0.06}
                strokeDasharray={tool?.from === m.id ? "0.12 0.08" : undefined}
              />
            )}
            <rect
              x={c.x - half}
              y={c.y - half}
              width={MASS_SIZE}
              height={MASS_SIZE}
              rx={0.08}
              fill={seriesColor(i)}
              stroke="var(--viz-ink)"
              strokeWidth={0.03}
            />
            <text
              x={c.x}
              y={c.y + half + 0.36}
              textAnchor="middle"
              fontSize={0.27}
              fontWeight={600}
              fill="var(--viz-ink)"
            >
              {m.label} = {fmtParam(m.m)} kg
            </text>
          </g>
        );
      })}

      {system.forces.map((f) => {
        const i = system.masses.findIndex((m) => m.id === f.massId);
        if (i < 0) return null;
        const c = centres.get(f.massId)!;
        const y = c.y - MASS_SIZE / 2 - 0.35;
        const ratio = Math.sign(f.F0) * (forcePhase === null ? 1 : Math.sin(f.omega * forcePhase));
        const len = 0.9 * ratio;
        const tip = c.x + len;
        const dir = Math.sign(len) || 1;
        return (
          <g key={f.id} onPointerDown={(e) => selectLink(e, "forces", f.id)} style={{ cursor: "pointer" }}>
            <rect x={c.x - 1} y={y - 0.6} width={2} height={0.8} fill="transparent" />
            {isSelected(f.id) && (
              <rect x={c.x - 1} y={y - 0.6} width={2} height={0.8} rx={0.1} fill="var(--viz-select)" fillOpacity={0.15} />
            )}
            {Math.abs(len) > 0.06 && (
              <>
                <line x1={c.x} y1={y} x2={tip - dir * 0.15} y2={y} stroke="var(--viz-force)" strokeWidth={0.07} />
                <polygon
                  points={pts([
                    { x: tip, y },
                    { x: tip - dir * 0.2, y: y - 0.11 },
                    { x: tip - dir * 0.2, y: y + 0.11 },
                  ])}
                  fill="var(--viz-force)"
                />
              </>
            )}
            <circle cx={c.x} cy={y} r={0.05} fill="var(--viz-force)" />
            <text x={c.x} y={y - 0.22} textAnchor="middle" fontSize={0.24} fontWeight={600} fill="var(--viz-ink)">
              {f.label} = {fmtParam(f.F0)} sin({fmtParam(f.omega)}t) N
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Spring({ link }: { link: LinkShape }) {
  return (
    <polyline
      points={pts(springPoints(link.p, link.q))}
      fill="none"
      stroke="var(--viz-ink)"
      strokeWidth={0.045}
      strokeLinejoin="round"
    />
  );
}

// Dashpot: the cylinder rides with end p and the piston rod with end q, so the
// piston visibly slides as the damper stretches.
function Damper({ link }: { link: LinkShape }) {
  const { p, q, restLength: R } = link;
  const L = Math.hypot(q.x - p.x, q.y - p.y) || 1e-6;
  const u = { x: (q.x - p.x) / L, y: (q.y - p.y) / L };
  const n = { x: -u.y, y: u.x };
  const at = (s: number, side = 0) => ({ x: p.x + u.x * s + n.x * side, y: p.y + u.y * s + n.y * side });
  const w = 0.15;
  const start = 0.15 * R;
  const end = 0.65 * R;
  const piston = Math.min(Math.max(L - 0.55 * R, start + 0.05), end);
  const ink = { stroke: "var(--viz-ink)", strokeWidth: 0.045, fill: "none" } as const;
  return (
    <g>
      <polyline points={pts([p, at(start)])} {...ink} />
      <polyline points={pts([at(end, w), at(start, w), at(start, -w), at(end, -w)])} {...ink} strokeLinejoin="round" />
      <polyline points={pts([at(piston, 0.8 * w), at(piston, -0.8 * w)])} {...ink} strokeWidth={0.06} />
      <polyline points={pts([at(piston), q])} {...ink} />
    </g>
  );
}

function LinkLabel({ link }: { link: LinkShape }) {
  const mid = { x: (link.p.x + link.q.x) / 2, y: (link.p.y + link.q.y) / 2 };
  const above = link.lane <= 0;
  const unit = link.kind === "springs" ? "N/m" : "N·s/m";
  return (
    <text
      x={mid.x}
      y={mid.y + (above ? -0.3 : 0.45)}
      textAnchor="middle"
      fontSize={0.22}
      fill="var(--viz-ink)"
      style={{ pointerEvents: "none" }}
    >
      {link.label} = {fmtParam(link.value)} {unit}
    </text>
  );
}
