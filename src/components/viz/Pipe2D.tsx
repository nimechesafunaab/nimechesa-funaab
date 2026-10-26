"use client";

import { useRef, useState, type PointerEvent } from "react";
import { useAnimationLoop } from "@/hooks/useAnimationLoop";
import { fmt, fmtParam } from "@/lib/format";
import { niceStep } from "@/lib/layout/beam";
import { anchor, linkCurves, tankDepth, type LinkCurve, type Pt } from "@/lib/layout/pipe";
import type { PipeResult } from "@/lib/solvers/pipe";
import { usePipeAnalysis, usePipeStore, type PipeCollection } from "@/store/pipeState";
import type { Id, PipeNode, PipeSystem } from "@/types/pipe";

type Box = { x: number; y: number; w: number; h: number }; // SVG user units: x across, y = −z
type Drag = { id: Id; dx: number; dz: number; box: Box };

const path = (l: { p: Pt; q: Pt; c: Pt }) => `M ${l.p.x} ${-l.p.z} Q ${l.c.x} ${-l.c.z} ${l.q.x} ${-l.q.z}`;

// Frame the nodes, tanks and grade lines, with room for labels. Frozen while dragging.
function frame(sys: PipeSystem, result: PipeResult, depth: number): Box {
  if (sys.nodes.length === 0) return { x: -10, y: -30, w: 60, h: 40 };
  const xs = sys.nodes.map((n) => n.x);
  const zs = [...sys.nodes.flatMap((n) => [n.z, n.z - depth]), 0];
  if (result.ok) zs.push(...Object.values(result.heads), ...result.pipes.flatMap((p) => [...p.egl, ...p.hgl]));
  let [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const padX = Math.max(10, 0.1 * (x1 - x0));
  const padZ = Math.max(5, 0.12 * (z1 - z0));
  [x0, x1, z0, z1] = [x0 - padX, x1 + padX, z0 - padZ * 0.8, z1 + padZ * 1.4];
  const [minW, minH] = [50, 30];
  if (x1 - x0 < minW) [x0, x1] = [(x0 + x1 - minW) / 2, (x0 + x1 + minW) / 2];
  if (z1 - z0 < minH) [z0, z1] = [(z0 + z1 - minH) / 2, (z0 + z1 + minH) / 2];
  return { x: x0, y: -z1, w: x1 - x0, h: z1 - z0 };
}

/** Elevation profile: drag nodes (vertical = elevation), click two nodes to add pipes and pumps. */
export function Pipe2D() {
  const system = usePipeStore((s) => s.system);
  const selection = usePipeStore((s) => s.selection);
  const tool = usePipeStore((s) => s.tool);
  const showGradeLines = usePipeStore((s) => s.showGradeLines);
  const result = usePipeAnalysis();
  const svgRef = useRef<SVGSVGElement>(null);
  const flowRefs = useRef(new Map<Id, SVGPathElement>());
  const [drag, setDrag] = useState<Drag | null>(null);

  const depth = tankDepth(system);
  const curves = linkCurves(system);
  const box = drag?.box ?? frame(system, result, depth);
  const u = Math.max(box.w, box.h * 1.6) / 200; // stroke and text unit
  const font = 3 * u;
  const nodeById = new Map(system.nodes.map((n) => [n.id, n]));
  const Dmax = Math.max(0.01, ...system.pipes.map((p) => p.D));
  const isSel = (id: Id) => selection?.id === id || tool?.from === id;

  // Flow dashes creep along each pipe at a speed proportional to its velocity.
  useAnimationLoop((dt) => {
    if (!usePipeStore.getState().animate) return;
    for (const el of flowRefs.current.values()) {
      const rate = Number(el.dataset.rate);
      const period = Number(el.dataset.period);
      const offset = (((Number(el.dataset.offset ?? 0) - rate * dt) % period) + period) % period;
      el.dataset.offset = String(offset);
      el.setAttribute("stroke-dashoffset", String(offset));
    }
  });

  const toLocal = (e: PointerEvent) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svgRef.current!.getScreenCTM()!.inverse());
    return { x: p.x, z: -p.y };
  };
  const onNodeDown = (e: PointerEvent, node: PipeNode) => {
    e.stopPropagation();
    const store = usePipeStore.getState();
    store.clickNode(node.id);
    if (store.tool) return;
    const p = toLocal(e);
    svgRef.current!.setPointerCapture(e.pointerId);
    setDrag({ id: node.id, dx: p.x - node.x, dz: p.z - node.z, box });
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const p = toLocal(e);
    const [x, z] = [Math.round(p.x - drag.dx), Math.round((p.z - drag.dz) * 2) / 2]; // 1 m across, 0.5 m up
    const n = nodeById.get(drag.id);
    if (n && (n.x !== x || n.z !== z)) usePipeStore.getState().move(drag.id, x, z);
  };
  const selectLink = (e: PointerEvent, kind: PipeCollection, id: Id) => {
    e.stopPropagation();
    if (!usePipeStore.getState().tool) usePipeStore.getState().select({ kind, id });
  };

  const zStep = niceStep(box.h, 6);
  const zTicks: number[] = [];
  for (let z = Math.ceil((-box.y - box.h) / zStep) * zStep; z <= -box.y; z += zStep) zTicks.push(z);
  const flowOf = (id: Id) => (result.ok ? result.pipes.find((p) => p.id === id) : undefined);

  return (
    <div className="relative h-full w-full" style={{ background: "var(--viz-surface)" }}>
      <svg
        ref={svgRef}
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        className="h-full w-full touch-none select-none"
        style={{ cursor: tool ? "crosshair" : drag ? "grabbing" : "default" }}
        onPointerMove={onMove}
        onPointerUp={() => setDrag(null)}
        onPointerDown={() => !tool && usePipeStore.getState().select(null)}
        role="img"
        aria-label="Pipe system elevation profile"
      >
        {zTicks.map((z) => (
          <g key={z} pointerEvents="none">
            <line x1={box.x} x2={box.x + box.w} y1={-z} y2={-z} stroke="var(--viz-grid)" strokeWidth={0.25 * u} />
            <text x={box.x + 1.5 * u} y={-z - 0.8 * u} fontSize={font * 0.8} fill="var(--muted-foreground)">
              {z === 0 ? "z = 0 (datum)" : `${fmtParam(z)} m`}
            </text>
          </g>
        ))}

        {curves.map((l) => {
          const sel = isSel(l.id);
          if (l.kind === "pumps") {
            const pump = system.pumps.find((p) => p.id === l.id)!;
            const pr = result.ok ? result.pumps.find((p) => p.id === l.id) : undefined;
            const dir = { x: l.q.x - l.p.x, z: l.q.z - l.p.z };
            const len = Math.hypot(dir.x, dir.z) || 1;
            const [ux, uz] = [dir.x / len, dir.z / len];
            const r = 3.2 * u;
            const tri = [
              { x: l.mid.x + ux * r * 0.6, z: l.mid.z + uz * r * 0.6 },
              { x: l.mid.x - ux * r * 0.45 - uz * r * 0.5, z: l.mid.z - uz * r * 0.45 + ux * r * 0.5 },
              { x: l.mid.x - ux * r * 0.45 + uz * r * 0.5, z: l.mid.z - uz * r * 0.45 - ux * r * 0.5 },
            ];
            return (
              <g key={l.id} onPointerDown={(e) => selectLink(e, "pumps", l.id)} style={{ cursor: "pointer" }}>
                <path d={path(l)} stroke="var(--viz-ink)" strokeWidth={1.6 * u} fill="none" />
                <circle cx={l.mid.x} cy={-l.mid.z} r={r} fill="var(--viz-surface)" stroke={sel ? "var(--viz-select)" : "var(--viz-ink)"} strokeWidth={0.6 * u} />
                <polygon points={tri.map((t) => `${t.x},${-t.z}`).join(" ")} fill={sel ? "var(--viz-select)" : "var(--viz-ink)"} />
                <text x={l.mid.x} y={-l.mid.z + r + font * 1.1} textAnchor="middle" fontSize={font} fontWeight={600} fill="var(--viz-ink)">
                  {pump.label}
                  {pr && (pr.closed ? " · shut" : ` · +${fmt(pr.H)} m`)}
                </text>
              </g>
            );
          }
          const pipe = system.pipes.find((p) => p.id === l.id)!;
          const pf = flowOf(l.id);
          const w = u * (0.7 + (1.5 * pipe.D) / Dmax);
          const rate = pf ? Math.sign(pf.Q) * Math.min(pf.V, 8) * (box.w / 40) : 0;
          return (
            <g key={l.id} onPointerDown={(e) => selectLink(e, "pipes", l.id)} style={{ cursor: tool ? "crosshair" : "pointer" }}>
              {sel && <path d={path(l)} stroke="var(--viz-select)" strokeOpacity={0.4} strokeWidth={w + 3 * u} fill="none" strokeLinecap="round" />}
              <path d={path(l)} stroke="var(--viz-ink)" strokeWidth={w + 0.8 * u} fill="none" strokeLinecap="round" />
              <path d={path(l)} stroke="var(--viz-water)" strokeWidth={w} fill="none" strokeLinecap="round" />
              <path
                ref={(el) => {
                  if (el) flowRefs.current.set(l.id, el);
                  else flowRefs.current.delete(l.id);
                }}
                d={path(l)}
                stroke="var(--viz-water-flow)"
                strokeWidth={w * 0.4}
                strokeDasharray={`${2 * u} ${3 * u}`}
                data-rate={rate}
                data-period={5 * u}
                fill="none"
              />
              <text x={l.mid.x} y={-l.mid.z + w / 2 + 4.2 * u} dx={2 * u} fontSize={font * 0.9} fill="var(--viz-ink)" pointerEvents="none">
                {pipe.label}
                {pf && ` · ${fmt(Math.abs(pf.Q) * 1000)} L/s · ${fmt(pf.V)} m/s`}
              </text>
            </g>
          );
        })}

        {showGradeLines && result.ok && <GradeLines system={system} result={result} curves={curves} u={u} />}

        {system.nodes.map((n) => (
          <NodeGlyph key={n.id} node={n} system={system} depth={depth} u={u} font={font} selected={isSel(n.id)} head={result.ok ? result.heads[n.id] : undefined} tool={!!tool} onPointerDown={(e) => onNodeDown(e, n)} />
        ))}
      </svg>
      {showGradeLines && result.ok && (
        <div className="pointer-events-none absolute top-2 right-2 rounded-md border bg-background/85 px-2 py-1 text-xs backdrop-blur">
          <div className="flex items-center gap-2">
            <svg width="22" height="6">
              <line x1="0" x2="22" y1="3" y2="3" stroke="var(--series-2)" strokeWidth="2" strokeDasharray="5 3" />
            </svg>
            EGL: total head
          </div>
          <div className="flex items-center gap-2">
            <svg width="22" height="6">
              <line x1="0" x2="22" y1="3" y2="3" stroke="var(--series-1)" strokeWidth="2" />
            </svg>
            HGL: pressure head + elevation
          </div>
        </div>
      )}
      {!result.ok && (
        <p className="pointer-events-none absolute top-2 left-2 rounded-md border bg-background/90 px-2 py-1 text-sm font-medium text-destructive">
          {result.message}
        </p>
      )}
    </div>
  );
}

// EGL (dashed) and HGL along every pipe, with vertical steps where minor losses or pumps act.
function GradeLines({ system, result, curves, u }: { system: PipeSystem; result: Extract<PipeResult, { ok: true }>; curves: LinkCurve[]; u: number }) {
  const egl = "var(--series-2)";
  const hgl = "var(--series-1)";
  const stroke = 0.55 * u;
  const node = new Map(system.nodes.map((n) => [n.id, n]));
  return (
    <g pointerEvents="none" fill="none">
      {result.pipes.map((pf) => {
        const pipe = system.pipes.find((p) => p.id === pf.id)!;
        const [xa, xb] = [node.get(pipe.a)!.x, node.get(pipe.b)!.x];
        const [Ha, Hb] = [result.heads[pipe.a], result.heads[pipe.b]];
        return (
          <g key={pf.id}>
            <line x1={xa} x2={xb} y1={-pf.egl[0]} y2={-pf.egl[1]} stroke={egl} strokeWidth={stroke} strokeDasharray={`${2 * u} ${1.2 * u}`} />
            <line x1={xa} x2={xb} y1={-pf.hgl[0]} y2={-pf.hgl[1]} stroke={hgl} strokeWidth={stroke} />
            {/* Steps at the node: fittings, entrance and exit losses. */}
            <line x1={xa} x2={xa} y1={-Ha} y2={-pf.egl[0]} stroke={egl} strokeWidth={stroke} strokeDasharray={`${0.8 * u} ${0.8 * u}`} />
            <line x1={xb} x2={xb} y1={-Hb} y2={-pf.egl[1]} stroke={egl} strokeWidth={stroke} strokeDasharray={`${0.8 * u} ${0.8 * u}`} />
          </g>
        );
      })}
      {result.pumps.map((pr) => {
        const pump = system.pumps.find((p) => p.id === pr.id)!;
        const c = curves.find((l) => l.id === pr.id);
        if (!c) return null;
        const [xa, xb, xm] = [node.get(pump.a)!.x, node.get(pump.b)!.x, c.mid.x];
        const [Ha, Hb] = [result.heads[pump.a], result.heads[pump.b]];
        return (
          <polyline
            key={pr.id}
            points={`${xa},${-Ha} ${xm},${-Ha} ${xm},${-Hb} ${xb},${-Hb}`}
            stroke={egl}
            strokeWidth={stroke}
            strokeDasharray={`${2 * u} ${1.2 * u}`}
          />
        );
      })}
    </g>
  );
}

function NodeGlyph(props: {
  node: PipeNode;
  system: PipeSystem;
  depth: number;
  u: number;
  font: number;
  selected: boolean;
  head?: number;
  tool: boolean;
  onPointerDown: (e: PointerEvent) => void;
}) {
  const { node: n, system, depth, u, font, selected } = props;
  const ink = selected ? "var(--viz-select)" : "var(--viz-ink)";
  const cursor = props.tool ? "crosshair" : "grab";
  const label = (y: number, text: string) => (
    <text x={n.x} y={y} textAnchor="middle" fontSize={font} fontWeight={600} fill="var(--viz-ink)" pointerEvents="none">
      {text}
    </text>
  );

  if (n.kind === "reservoir") {
    const w = 12 * u;
    const top = n.z + depth * 0.35;
    const bottom = n.z - depth;
    return (
      <g onPointerDown={props.onPointerDown} style={{ cursor }}>
        <rect x={n.x - w / 2} y={-n.z} width={w} height={n.z - bottom} fill="var(--viz-water)" />
        <polyline
          points={`${n.x - w / 2},${-top} ${n.x - w / 2},${-bottom} ${n.x + w / 2},${-bottom} ${n.x + w / 2},${-top}`}
          fill="none"
          stroke={ink}
          strokeWidth={0.8 * u}
        />
        <line x1={n.x - w / 2} x2={n.x + w / 2} y1={-n.z} y2={-n.z} stroke="var(--viz-water-flow)" strokeWidth={0.5 * u} />
        <polygon points={`${n.x - 1.5 * u},${-n.z - 2.2 * u} ${n.x + 1.5 * u},${-n.z - 2.2 * u} ${n.x},${-n.z - 0.4 * u}`} fill="var(--viz-water-flow)" />
        {label(-top - 1.5 * u, `${n.label} · z = ${fmtParam(n.z)} m`)}
      </g>
    );
  }

  if (n.kind === "outlet") {
    // Jet leaves along the incoming pipe and falls in a parabola.
    const pipe = system.pipes.find((p) => p.a === n.id || p.b === n.id);
    const other = pipe && system.nodes.find((o) => o.id === (pipe.a === n.id ? pipe.b : pipe.a));
    const from = other ? anchor(other, depth) : { x: n.x - 1, z: n.z };
    const len = Math.hypot(n.x - from.x, n.z - from.z) || 1;
    const [dx, dz] = [(n.x - from.x) / len, (n.z - from.z) / len];
    const jet = Array.from({ length: 12 }, (_, i) => {
      const s = (i / 11) * 10 * u;
      return `${n.x + dx * s},${-(n.z + dz * s - (0.6 * s * s) / (10 * u))}`;
    }).join(" ");
    return (
      <g onPointerDown={props.onPointerDown} style={{ cursor }}>
        <circle cx={n.x} cy={-n.z} r={2.2 * u} fill="var(--viz-surface)" stroke={ink} strokeWidth={0.6 * u} />
        <polyline points={jet} fill="none" stroke="var(--viz-water-flow)" strokeWidth={0.6 * u} strokeDasharray={`${1 * u} ${0.8 * u}`} pointerEvents="none" />
        {label(-n.z - 3.5 * u, `${n.label} · free jet, p = 0`)}
      </g>
    );
  }

  return (
    <g onPointerDown={props.onPointerDown} style={{ cursor }}>
      <circle cx={n.x} cy={-n.z} r={1.8 * u} fill="var(--viz-surface)" stroke={ink} strokeWidth={0.7 * u} />
      {label(-n.z - 3.2 * u, `${n.label}${props.head !== undefined ? ` · H = ${fmt(props.head)} m` : ""}`)}
    </g>
  );
}
