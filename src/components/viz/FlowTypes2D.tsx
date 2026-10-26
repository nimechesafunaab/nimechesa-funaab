"use client";

import { useRef, useState, type PointerEvent } from "react";
import { useAnimationLoop } from "@/hooks/useAnimationLoop";
import { useElementSize } from "@/hooks/useElementSize";
import { fmt, fmtParam } from "@/lib/format";
import { niceStep } from "@/lib/layout/beam";
import { apparatus, DYE_COLOURS, DYE_LINE, fromPx, profileStations, toPx, wallProfile, type Apparatus } from "@/lib/layout/flowTypes";
import { axialVelocity, densityRatio, meterReading, pipeLength, sectionAt, sectionStarts, solveFlowTypes, stationAt, volumePassed } from "@/lib/solvers/flowTypes";
import { DYE_LINE_SOURCE, dye, isAlive, MAX_PARTICLES, meterAngles, useDyeSim } from "@/store/dyeSim";
import { useFlowTypesStore } from "@/store/flowTypesState";
import { useUiStore } from "@/store/uiState";
import type { FlowTypesSystem, Id } from "@/types/flowTypes";

// The apparatus stands in front of a light box, so its own colours do not change with the theme.
const INK = "#22313f";
const GLASS = "#a9cadb";
const GLASS_EDGE = "#56798c";
const METAL = "#7d8792";
const WATER_LO = "#9fc6e6";
const WATER_HI = "#e6f2fb";

type Drag = { kind: "injectors" | "meters"; id: Id };
type P = [number, number];
const pts = (list: P[]) => list.map(([x, y]) => `${x},${y}`).join(" ");

/** Side elevation of the Reynolds apparatus with live dye. Drag needles and paddle wheels; click a section to edit it. */
export function FlowTypes2D() {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const k = useUiStore((s) => (s.presentation ? 1.25 : 1));
  const system = useFlowTypesStore((s) => s.system);
  const selection = useFlowTypesStore((s) => s.selection);
  const velocity = useFlowTypesStore((s) => s.velocity);
  const showProfiles = useFlowTypesStore((s) => s.showProfiles);
  const t = useDyeSim((s) => s.tShown);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const wheels = useRef(new Map<Id, SVGGElement>());
  const [drag, setDrag] = useState<Drag | null>(null);
  const sol = solveFlowTypes(system, t);
  const a = width > 0 && height > 0 ? apparatus(width, height, system, k) : null;

  useAnimationLoop(() => {
    if (!a || !canvasRef.current) return;
    drawDye(canvasRef.current, a, system, k);
    for (const [id, el] of wheels.current) el.setAttribute("transform", `rotate(${(-(meterAngles.get(id) ?? 0) * 180) / Math.PI})`);
  });

  const onMove = (e: PointerEvent) => {
    if (!drag || !a) return;
    const box = svgRef.current!.getBoundingClientRect();
    const [x, y] = fromPx(a, e.clientX - box.left, e.clientY - box.top);
    const L = pipeLength(system);
    const xc = Math.min(Math.max(x, 0), L);
    const r = Math.max(-0.95, Math.min(0.95, y / (sectionAt(system, xc).D / 2)));
    useFlowTypesStore.getState().update(drag.kind, drag.id, { x: Math.round(xc * 1000) / 1000, r: Math.round(r * 100) / 100 });
  };
  const grab = (e: PointerEvent, kind: Drag["kind"], id: Id) => {
    e.stopPropagation();
    useFlowTypesStore.getState().select({ kind, id });
    svgRef.current!.setPointerCapture(e.pointerId);
    setDrag({ kind, id });
  };

  return (
    <div ref={ref} className="relative h-full w-full overflow-hidden" style={{ background: "var(--viz-surface)" }}>
      {a && <Backdrop a={a} system={system} k={k} t={t} />}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" style={{ mixBlendMode: "multiply" }} />
      {a && (
        <svg
          ref={svgRef}
          width={a.width}
          height={a.height}
          className="absolute inset-0 touch-none select-none"
          style={{ fontSize: 11 * k, cursor: drag ? "grabbing" : "default" }}
          onPointerDown={() => useFlowTypesStore.getState().select(null)}
          onPointerMove={onMove}
          onPointerUp={() => setDrag(null)}
          role="img"
          aria-label="Reynolds apparatus with dye"
        >
          <Highlights a={a} system={system} k={k} />
          <Sections a={a} system={system} k={k} selected={selection?.kind === "sections" ? selection.id : null} />
          {showProfiles && sol.ok && <Profiles a={a} system={system} t={t} k={k} mode={velocity} />}
          {system.injectors.map((n, i) => {
            const [px, py] = toPx(a, n.x, n.r * (sectionAt(system, n.x).D / 2));
            const sel = selection?.kind === "injectors" && selection.id === n.id;
            return (
              <g key={n.id} onPointerDown={(e) => grab(e, "injectors", n.id)} style={{ cursor: "grab" }}>
                <circle cx={px} cy={py} r={9 * k} fill="transparent" />
                {sel && <circle cx={px} cy={py} r={6 * k} fill="none" stroke="var(--viz-select)" strokeWidth={2 * k} />}
                <line x1={px - 7 * k} x2={px} y1={py} y2={py} stroke={METAL} strokeWidth={1.8 * k} strokeLinecap="round" />
                <circle cx={px} cy={py} r={1.6 * k} fill={DYE_COLOURS[i % DYE_COLOURS.length]} />
              </g>
            );
          })}
          {sol.ok &&
            system.meters.map((m, i) => {
              const reading = meterReading(system, m, t);
              const R = sectionAt(system, reading.x).D / 2;
              const [px, py] = toPx(a, reading.x, reading.r);
              const size = Math.min(0.24 * R * 2 * a.sr, 15 * k);
              const sel = selection?.kind === "meters" && selection.id === m.id;
              const above = m.r >= 0;
              const [, wallY] = toPx(a, reading.x, (above ? 1 : -1) * (R + 0.0006));
              const row = 13 * k * (i % 2); // alternate rows so neighbouring labels do not collide
              const labelY = wallY + (above ? -10 * k - row : 18 * k + row);
              return (
                <g key={m.id}>
                  <line x1={px} x2={px} y1={py + (above ? -size : size)} y2={labelY + (above ? 3 * k : -12 * k)} stroke={INK} strokeOpacity={0.35} strokeDasharray="2 2" />
                  <text x={px} y={labelY} textAnchor="middle" fill={INK} fontWeight={600}>
                    {i + 1}: {reading.irrotational ? "ω = 0, irrotational" : `ω = ${fmt(reading.rotation)} rad/s`}
                  </text>
                  <g transform={`translate(${px},${py})`} onPointerDown={(e) => grab(e, "meters", m.id)} style={{ cursor: "grab" }}>
                    <circle r={size * 1.15} fill={sel ? "var(--viz-select)" : "#ffffff"} fillOpacity={sel ? 0.25 : 0.35} stroke={sel ? "var(--viz-select)" : "none"} strokeWidth={1.5 * k} />
                    <g
                      ref={(el) => {
                        if (el) wheels.current.set(m.id, el);
                        else wheels.current.delete(m.id);
                      }}
                    >
                      {[0, 1, 2, 3].map((b) => (
                        <line
                          key={b}
                          x1={0}
                          y1={0}
                          x2={size * Math.cos((b * Math.PI) / 2)}
                          y2={size * Math.sin((b * Math.PI) / 2)}
                          stroke={b === 0 ? "#d03b3b" : INK}
                          strokeWidth={2.4 * k}
                          strokeLinecap="round"
                        />
                      ))}
                    </g>
                    <circle r={2.2 * k} fill={INK} />
                  </g>
                </g>
              );
            })}
          <Scale a={a} system={system} k={k} />
        </svg>
      )}
      {!sol.ok && (
        <p className="pointer-events-none absolute top-2 left-2 rounded-md border bg-background/90 px-2 py-1 text-sm font-medium text-destructive">{sol.message}</p>
      )}
    </div>
  );
}

/* ---------- Static parts of the apparatus (behind the dye) ---------- */

function walls(a: Apparatus, sys: FlowTypesSystem, grow = 0) {
  const prof = wallProfile(sys);
  const top = prof.map(([x, D]): P => [a.x0 + x * a.sx, a.axis - (D / 2) * a.sr - grow]);
  const bottom = prof.map(([x, D]): P => [a.x0 + x * a.sx, a.axis + (D / 2) * a.sr + grow]);
  return { top, bottom };
}

function Backdrop({ a, system, k, t }: { a: Apparatus; system: FlowTypesSystem; k: number; t: number }) {
  const gas = !!system.fluid.gas;
  const { top, bottom } = walls(a, system);
  const glass = walls(a, system, 4 * k);
  const Dmax = Math.max(...system.sections.flatMap((s) => [s.dIn, s.dOut]));
  const halfMax = (Dmax / 2) * a.sr;
  const tank = a.tank;
  const benchY = Math.min(a.height - 14 * k, Math.max(tank.y + tank.h, a.axis + halfMax + 30 * k) + 6 * k);
  const L = pipeLength(system);

  // Bell-mouth: a flare from the tank wall into the pipe.
  const r0 = (system.sections[0].dIn / 2) * a.sr;
  const xt = tank.x + tank.w;
  const rf = Math.min(r0 + (a.x0 - xt) * 0.8, tank.h * 0.4);
  const bell = (s: 1 | -1) => `M ${xt} ${a.axis - s * rf} C ${xt + (a.x0 - xt) * 0.45} ${a.axis - s * r0 * 1.02} ${a.x0 - 6 * k} ${a.axis - s * r0} ${a.x0} ${a.axis - s * r0}`;
  const waterTop = tank.y + tank.h * 0.13;

  // Outlet: valve, then a drop into the measuring tank, whose level shows the volume collected.
  const rOut = Math.min((system.sections[system.sections.length - 1].dOut / 2) * a.sr, 8 * k);
  const valveX = a.x1 + 22 * k;
  const elbowX = valveX + 22 * k;
  const mt = { x: elbowX - 14 * k, w: Math.max(0, Math.min(a.width - 10 * k - (elbowX - 14 * k), 90 * k)), top: a.axis + 26 * k };
  const capacity = Math.max(sol0(system), 1e-12) * 40;
  const level = sol0(system) > 0 ? (volumePassed(system.flow, t) % capacity) / capacity : 0;
  const depth = Math.max(0, benchY - mt.top - 8 * k); // the measuring tank's usable height

  // A gas is tinted where its density falls (like a schlieren photograph).
  const sol = solveFlowTypes(system, t);
  const tint =
    gas && sol.ok
      ? system.sections.flatMap((s, i) => {
          const x0 = sectionStarts(system)[i];
          return sol.sections[i].M.map((M, end) => ({ f: (x0 + end * s.length) / L, drop: 1 - densityRatio(M, system.fluid.gas!.k) }));
        })
      : [];

  return (
    <svg width={a.width} height={a.height} className="pointer-events-none absolute inset-0" style={{ fontSize: 11 * k }} aria-hidden>
      <defs>
        <linearGradient id="ft-panel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e8edf2" />
        </linearGradient>
        <linearGradient id="ft-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={gas ? "#e9edf1" : WATER_LO} />
          <stop offset="0.3" stopColor={gas ? "#fbfcfd" : WATER_HI} />
          <stop offset="0.7" stopColor={gas ? "#fbfcfd" : WATER_HI} />
          <stop offset="1" stopColor={gas ? "#e9edf1" : WATER_LO} />
        </linearGradient>
        <linearGradient id="ft-tank" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={gas ? "#eef1f4" : "#cfe4f5"} />
          <stop offset="1" stopColor={gas ? "#dfe4e9" : "#93bde0"} />
        </linearGradient>
        {gas && (
          <linearGradient id="ft-density" x1={a.x0} x2={a.x1} y1="0" y2="0" gradientUnits="userSpaceOnUse">
            {tint.map((s, i) => (
              <stop key={i} offset={s.f} stopColor="#f08a3c" stopOpacity={Math.min(0.6, s.drop * 3)} />
            ))}
          </linearGradient>
        )}
      </defs>

      {/* Bench and stands */}
      <rect x={0} y={benchY} width={a.width} height={8 * k} fill="var(--viz-grid)" />
      {[0.22, 0.5, 0.78].map((f) => {
        const x = a.x0 + f * L * a.sx;
        const y = a.axis + (sectionAt(system, f * L).D / 2) * a.sr + 4 * k;
        return (
          <g key={f}>
            <line x1={x} x2={x} y1={y + 6 * k} y2={benchY} stroke="var(--viz-muted)" strokeWidth={3 * k} />
            <rect x={x - 7 * k} y={y} width={14 * k} height={6 * k} rx={2 * k} fill="var(--viz-muted)" />
          </g>
        );
      })}

      {/* Light box behind the pipe */}
      <rect x={a.x0 - 16 * k} y={a.axis - halfMax - 18 * k} width={a.x1 - a.x0 + 26 * k} height={2 * halfMax + 36 * k} rx={6 * k} fill="url(#ft-panel)" stroke="#000" strokeOpacity={0.08} />

      {/* Head tank (or settling chamber) with its supply */}
      <line x1={tank.x + tank.w * 0.25} x2={tank.x + tank.w * 0.25} y1={0} y2={tank.y + 6 * k} stroke={METAL} strokeWidth={5 * k} />
      {!gas && <line x1={tank.x + tank.w * 0.25} x2={tank.x + tank.w * 0.25} y1={tank.y + 6 * k} y2={waterTop} stroke={WATER_LO} strokeWidth={3 * k} />}
      <rect x={tank.x} y={gas ? tank.y : waterTop} width={tank.w} height={gas ? tank.h : tank.y + tank.h - waterTop} fill="url(#ft-tank)" />
      {!gas && <line x1={tank.x} x2={tank.x + tank.w} y1={waterTop} y2={waterTop} stroke="#ffffff" strokeWidth={1.5 * k} strokeOpacity={0.9} />}
      <path
        d={`M ${tank.x} ${tank.y} V ${tank.y + tank.h} H ${tank.x + tank.w} V ${a.axis + rf} M ${tank.x + tank.w} ${a.axis - rf} V ${tank.y}`}
        fill="none"
        stroke={GLASS_EDGE}
        strokeWidth={2.5 * k}
      />
      <text x={tank.x + 5 * k} y={tank.y + tank.h - 7 * k} fill={INK} fillOpacity={0.75} fontSize={10 * k}>
        {gas ? "Air chamber" : "Head tank"}
      </text>

      {/* Bell-mouth and pipe interior */}
      <path
        d={`M ${xt} ${a.axis - rf} C ${xt + (a.x0 - xt) * 0.45} ${a.axis - r0 * 1.02} ${a.x0 - 6 * k} ${a.axis - r0} ${a.x0} ${a.axis - r0} V ${a.axis + r0} C ${a.x0 - 6 * k} ${a.axis + r0} ${xt + (a.x0 - xt) * 0.45} ${a.axis + r0 * 1.02} ${xt} ${a.axis + rf} Z`}
        fill={gas ? "#f5f7f9" : WATER_HI}
      />
      <polygon points={pts([...top, ...bottom.slice().reverse()])} fill="url(#ft-water)" />
      {gas && <polygon points={pts([...top, ...bottom.slice().reverse()])} fill="url(#ft-density)" />}

      {/* Glass walls */}
      <polygon points={pts([...glass.top, ...top.slice().reverse()])} fill={GLASS} fillOpacity={0.6} stroke={GLASS_EDGE} strokeWidth={0.8 * k} />
      <polygon points={pts([...bottom, ...glass.bottom.slice().reverse()])} fill={GLASS} fillOpacity={0.6} stroke={GLASS_EDGE} strokeWidth={0.8 * k} />
      <path d={bell(1)} fill="none" stroke={GLASS_EDGE} strokeWidth={2 * k} />
      <path d={bell(-1)} fill="none" stroke={GLASS_EDGE} strokeWidth={2 * k} />

      {/* Valve and measuring tank */}
      <rect x={a.x1} y={a.axis - rOut} width={elbowX - a.x1} height={2 * rOut} fill={gas ? "#f5f7f9" : WATER_HI} stroke={GLASS_EDGE} strokeWidth={1 * k} />
      <path d={`M ${elbowX} ${a.axis - rOut} q ${rOut * 2} 0 ${rOut * 2} ${rOut * 2} V ${mt.top - 4 * k} h ${-rOut * 2} V ${a.axis + rOut} Z`} fill={gas ? "#f5f7f9" : WATER_HI} stroke={GLASS_EDGE} strokeWidth={1 * k} />
      <polygon
        points={pts([
          [valveX - 8 * k, a.axis - 8 * k],
          [valveX + 8 * k, a.axis + 8 * k],
          [valveX + 8 * k, a.axis - 8 * k],
          [valveX - 8 * k, a.axis + 8 * k],
        ])}
        fill={METAL}
        stroke={INK}
        strokeWidth={1 * k}
      />
      <line x1={valveX} x2={valveX} y1={a.axis} y2={a.axis - 20 * k} stroke={INK} strokeWidth={2 * k} />
      <ellipse cx={valveX} cy={a.axis - 21 * k} rx={9 * k} ry={2.5 * k} fill="none" stroke="#c0392b" strokeWidth={2.5 * k} />
      <text x={valveX} y={a.axis - 29 * k} textAnchor="middle" fill="var(--muted-foreground)">
        Valve
      </text>
      {!gas && mt.w > 24 * k && (
        <>
          <line x1={elbowX + rOut} x2={elbowX + rOut} y1={mt.top - 4 * k} y2={benchY - 4 * k - level * depth} stroke={WATER_LO} strokeWidth={Math.max(1.5, rOut * 0.8)} strokeOpacity={0.8} />
          <rect x={mt.x} y={benchY - 4 * k - level * depth} width={mt.w} height={level * depth} fill="url(#ft-tank)" />
          <path d={`M ${mt.x} ${mt.top} V ${benchY} H ${mt.x + mt.w} V ${mt.top}`} fill="none" stroke={GLASS_EDGE} strokeWidth={2 * k} />
          <text x={mt.x + mt.w / 2} y={benchY + 20 * k} textAnchor="middle" fill="var(--muted-foreground)">
            Measuring tank
          </text>
        </>
      )}

      {/* Dye vials and their tubes to the needles */}
      {system.injectors.map((n, i) => {
        const colour = DYE_COLOURS[i % DYE_COLOURS.length];
        const [px, py] = toPx(a, n.x, n.r * (sectionAt(system, n.x).D / 2));
        const atInlet = n.x < 0.02 * L;
        const vx = atInlet ? tank.x + tank.w * (0.45 + 0.13 * (i % 4)) : px - 7 * k;
        const vy = atInlet ? Math.max(4 * k, tank.y - 34 * k) : Math.max(4 * k, a.axis - halfMax - 52 * k);
        const tube = atInlet ? `M ${vx} ${vy + 16 * k} V ${py} H ${px - 7 * k}` : `M ${vx} ${vy + 16 * k} V ${py}`;
        return (
          <g key={n.id}>
            <path d={tube} fill="none" stroke={colour} strokeWidth={1.3 * k} strokeOpacity={0.85} />
            <rect x={vx - 4 * k} y={vy} width={8 * k} height={16 * k} rx={2.5 * k} fill={colour} stroke={GLASS_EDGE} strokeWidth={1 * k} />
          </g>
        );
      })}
    </svg>
  );
}

/** Mean flow rate of the schedule, for sizing the measuring tank. */
const sol0 = (sys: FlowTypesSystem) => (sys.flow.kind === "ramp" ? Math.max(sys.flow.Q0, sys.flow.Q1) : sys.flow.Q);

/* ---------- In front of the dye ---------- */

function Highlights({ a, system, k }: { a: Apparatus; system: FlowTypesSystem; k: number }) {
  const prof = wallProfile(system);
  const line = (f: number): P[] => prof.map(([x, D]) => [a.x0 + x * a.sx, a.axis - f * (D / 2) * a.sr]);
  return (
    <g pointerEvents="none" fill="none" strokeLinecap="round">
      <polyline points={pts(line(0.72))} stroke="#ffffff" strokeOpacity={0.6} strokeWidth={2.2 * k} />
      <polyline points={pts(line(0.6))} stroke="#ffffff" strokeOpacity={0.25} strokeWidth={4 * k} />
      <polyline points={pts(line(-0.85))} stroke="#ffffff" strokeOpacity={0.3} strokeWidth={1.2 * k} />
    </g>
  );
}

function Sections({ a, system, k, selected }: { a: Apparatus; system: FlowTypesSystem; k: number; selected: Id | null }) {
  const starts = sectionStarts(system);
  return (
    <g>
      {system.sections.map((s, i) => {
        const [xa, xb] = [starts[i], starts[i] + s.length];
        const poly: P[] = [toPx(a, xa, s.dIn / 2), toPx(a, xb, s.dOut / 2), toPx(a, xb, -s.dOut / 2), toPx(a, xa, -s.dIn / 2)];
        return (
          <polygon
            key={s.id}
            points={pts(poly)}
            fill="transparent"
            stroke={selected === s.id ? "var(--viz-select)" : "none"}
            strokeWidth={2.5 * k}
            style={{ cursor: "pointer" }}
            onPointerDown={(e) => {
              e.stopPropagation();
              useFlowTypesStore.getState().select({ kind: "sections", id: s.id });
            }}
          />
        );
      })}
    </g>
  );
}

/** Velocity at four stations: the profile u(r) (2D), or one mean velocity V for the whole section (1D). */
function Profiles({ a, system, t, k, mode }: { a: Apparatus; system: FlowTypesSystem; t: number; k: number; mode: "1d" | "2d" }) {
  const xs = profileStations(system);
  const stations = xs.map((x) => stationAt(system, x, t));
  const peak = Math.max(1e-9, ...stations.map((s) => (mode === "1d" ? s.V : s.Uc)));
  const scale = (0.5 * (a.x1 - a.x0)) / xs.length / peak; // px per m/s
  const arrowHead = 4 * k;
  return (
    <g pointerEvents="none">
      {stations.map((st, j) => {
        const [bx] = toPx(a, xs[j], 0);
        const radii = Array.from({ length: 11 }, (_, i) => (-0.9 + (1.8 * i) / 10) * st.R);
        const len = (r: number) => (mode === "1d" ? st.V : axialVelocity(st, r)) * scale;
        const curve = Array.from({ length: 41 }, (_, i): P => {
          const r = (-1 + (2 * i) / 40) * st.R;
          return [bx + len(r), toPx(a, 0, r)[1]];
        });
        return (
          <g key={j} stroke={INK} fill={INK} opacity={0.72}>
            <line x1={bx} x2={bx} y1={toPx(a, 0, st.R)[1]} y2={toPx(a, 0, -st.R)[1]} strokeWidth={1 * k} strokeDasharray="3 2" />
            {radii.map((r) => {
              const y = toPx(a, 0, r)[1];
              const l = len(r);
              return l > arrowHead * 1.5 ? (
                <g key={r}>
                  <line x1={bx} x2={bx + l - arrowHead} y1={y} y2={y} strokeWidth={1.1 * k} />
                  <polygon points={pts([[bx + l, y], [bx + l - arrowHead, y - arrowHead * 0.5], [bx + l - arrowHead, y + arrowHead * 0.5]])} stroke="none" />
                </g>
              ) : null;
            })}
            <polyline points={pts(curve)} fill="none" strokeWidth={1.4 * k} />
            <text x={bx + 3 * k} y={toPx(a, 0, -st.R)[1] - 4 * k} stroke="none" fontSize={10 * k}>
              {mode === "1d" ? `V = ${fmt(st.V)}` : `u_max = ${fmt(st.Uc)}`} m/s
            </text>
          </g>
        );
      })}
    </g>
  );
}

function Scale({ a, system, k }: { a: Apparatus; system: FlowTypesSystem; k: number }) {
  const L = pipeLength(system);
  const Dmax = Math.max(...system.sections.flatMap((s) => [s.dIn, s.dOut]));
  const y = a.axis + (Dmax / 2) * a.sr + 30 * k;
  const step = niceStep(L, 6);
  const ticks: number[] = [];
  for (let x = 0; x <= L + 1e-9; x += step) ticks.push(x);
  return (
    <g pointerEvents="none" fill="var(--muted-foreground)">
      {ticks.map((x) => (
        <text key={x} x={a.x0 + x * a.sx} y={y} textAnchor="middle" fontSize={10 * k}>
          {fmtParam(x)} m
        </text>
      ))}
      <text x={a.x1} y={y + 14 * k} textAnchor="end" fontSize={10 * k}>
        Radial scale ×{fmtParam(Math.round(a.stretch))}
      </text>
    </g>
  );
}

/* ---------- Dye ---------- */

let sprites: { dye: HTMLCanvasElement[]; line: HTMLCanvasElement } | null = null;

// A soft round blob per dye colour, drawn many times over.
function sprite(colour: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, colour);
  grad.addColorStop(0.45, `${colour}aa`);
  grad.addColorStop(1, `${colour}00`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return c;
}

function drawDye(canvas: HTMLCanvasElement, a: Apparatus, system: FlowTypesSystem, k: number) {
  sprites ??= { dye: DYE_COLOURS.map(sprite), line: sprite(DYE_LINE) };
  const dpr = window.devicePixelRatio || 1;
  const [w, h] = [Math.round(a.width * dpr), Math.round(a.height * dpr)];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, a.width, a.height);

  const { top, bottom } = walls(a, system);
  const clip = new Path2D();
  [...top, ...bottom.slice().reverse()].forEach(([x, y], i) => (i ? clip.lineTo(x, y) : clip.moveTo(x, y)));
  clip.closePath();
  ctx.save();
  ctx.clip(clip);
  const base = 2.6 * k;
  for (let i = 0; i < MAX_PARTICLES; i++) {
    if (!isAlive(i)) continue;
    const src = dye.src[i];
    const grow = 1 + Math.min(dye.spread[i] * 0.25, 2.5); // a mixing cloud spreads out and thins
    const s = base * grow;
    ctx.globalAlpha = Math.max(0.06, 0.38 / (grow * grow));
    ctx.drawImage(src === DYE_LINE_SOURCE ? sprites.line : sprites.dye[src % DYE_COLOURS.length], a.x0 + dye.x[i] * a.sx - s, a.axis - dye.y[i] * a.sr - s, 2 * s, 2 * s);
  }
  ctx.restore();
}
