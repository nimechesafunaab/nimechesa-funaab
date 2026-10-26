"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useAnimationLoop } from "@/hooks/useAnimationLoop";
import { useElementSize } from "@/hooks/useElementSize";
import { fmt } from "@/lib/format";
import { cylinders, EQUIPOTENTIAL, fitView, fromPx, insideBody, rakePoints, RAKE_COLOURS, rotationColour, STREAMLINE, TANK, toPx, type View } from "@/lib/layout/kinematics";
import { isUnsteady, loopIntegrals, velocity } from "@/lib/solvers/kinematics";
import { analyzeKinematics, useKinematicsStore, type KinCollection } from "@/store/kinematicsState";
import { dye, ELEMENT_N, fluidSquares, MAX_DYE, paths, TIMELINE, tracers, useTracerSim, wheels } from "@/store/tracerSim";
import { useUiStore } from "@/store/uiState";
import type { FlowElement, Id, KinematicsSystem, Loop, Marker } from "@/types/kinematics";

type Drag = { kind: KinCollection; id: Id; dx: number; dy: number; resize?: boolean };
const path = (v: View, line: [number, number][]) => line.map(([x, y], i) => `${i ? "L" : "M"}${(v.ox + x * v.scale).toFixed(1)} ${(v.oy - y * v.scale).toFixed(1)}`).join("");

/** The flow table seen from above: flow net, long-exposure tracers, dye, and draggable elements. */
export function Kinematics2D() {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const k = useUiStore((s) => (s.presentation ? 1.25 : 1));
  const system = useKinematicsStore((s) => s.system);
  const selection = useKinematicsStore((s) => s.selection);
  const probe = useKinematicsStore((s) => s.probe);
  const layers = useKinematicsStore((s) => s.layers);
  const tShown = useTracerSim((s) => s.tShown);
  const unsteady = isUnsteady(system);
  const t = unsteady ? tShown : 0;
  const analysis = analyzeKinematics(system, t);
  const view = width > 0 && height > 0 ? fitView(system.window, width, height) : null;
  const baseRef = useRef<HTMLCanvasElement>(null);
  const trailRef = useRef<HTMLCanvasElement>(null);
  const dyeRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  // Background: the dark water of the table, tinted by the rotation map when it is on.
  useEffect(() => {
    const c = baseRef.current;
    if (!c || !view) return;
    const ctx = sized(c, width, height);
    ctx.fillStyle = "#05090e"; // beyond the edge of the table
    ctx.fillRect(0, 0, width, height);
    const [wx0, wy1] = toPx(view, system.window.x0, system.window.y0);
    const [wx1, wy0] = toPx(view, system.window.x1, system.window.y1);
    ctx.fillStyle = TANK;
    ctx.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
    ctx.strokeStyle = "rgba(160,190,215,0.35)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
    if (!layers.rotation || analysis.rotationMax < 1e-12) return;
    const g = analysis.rotation;
    const img = new ImageData(g.nx, g.ny);
    for (let j = 0; j < g.ny; j++)
      for (let i = 0; i < g.nx; i++) {
        const [r, gg, b] = rotationColour(g.values[j * g.nx + i] / analysis.rotationMax);
        const o = 4 * ((g.ny - 1 - j) * g.nx + i);
        [img.data[o], img.data[o + 1], img.data[o + 2], img.data[o + 3]] = [r, gg, b, 255];
      }
    const tmp = document.createElement("canvas");
    [tmp.width, tmp.height] = [g.nx, g.ny];
    tmp.getContext("2d")!.putImageData(img, 0, 0);
    const [x0, y1] = toPx(view, g.x0, g.y0);
    const [x1, y0] = toPx(view, g.x1, g.y1);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tmp, x0, y0, x1 - x0, y1 - y0);
  }, [analysis, layers.rotation, view, width, height, system.window]);

  useAnimationLoop(() => {
    if (!view || !trailRef.current || !dyeRef.current) return;
    drawTrails(trailRef.current, view, width, height, layers.tracers, k);
    drawMoving(dyeRef.current, view, width, height, system, layers.traces, k);
  });

  const local = (e: PointerEvent) => {
    const box = svgRef.current!.getBoundingClientRect();
    return fromPx(view!, e.clientX - box.left, e.clientY - box.top);
  };
  const grab = (e: PointerEvent, kind: KinCollection, id: Id, at: { x: number; y: number } | null, resize = false) => {
    e.stopPropagation();
    useKinematicsStore.getState().select({ kind, id });
    if (!at) return; // flows that act everywhere are selected, not moved
    const [x, y] = local(e);
    svgRef.current!.setPointerCapture(e.pointerId);
    setDrag({ kind, id, dx: x - at.x, dy: y - at.y, resize });
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || !view) return;
    const [x, y] = local(e);
    const snap = (v: number) => Math.round(v * 20) / 20;
    const store = useKinematicsStore.getState();
    if (drag.resize && drag.kind === "loops") {
      const loop = system.loops.find((l) => l.id === drag.id);
      if (!loop) return;
      const [w, h] = [Math.max(0.1, snap(2 * Math.abs(x - loop.x))), Math.max(0.1, snap(2 * Math.abs(y - loop.y)))];
      store.update("loops", drag.id, loop.shape === "circle" ? { w: snap(2 * Math.hypot(x - loop.x, y - loop.y)) || 0.1, h: snap(2 * Math.hypot(x - loop.x, y - loop.y)) || 0.1 } : { w, h });
    } else store.update(drag.kind, drag.id, { x: snap(x - drag.dx), y: snap(y - drag.dy) } as never);
  };
  const setProbe = (e: PointerEvent) => {
    const [x, y] = local(e);
    const store = useKinematicsStore.getState();
    store.select(null);
    store.setProbe(Math.round(x * 100) / 100, Math.round(y * 100) / 100);
  };

  const traces = useMemo(() => (view && layers.traces ? rakeStreamlines(system, t) : []), [system, t, layers.traces, view]);
  const vectors = useMemo(() => (view && layers.vectors ? vectorField(system, t) : null), [system, t, layers.vectors, view]);
  const bodies = cylinders(system);
  const isSel = (kind: KinCollection, id: Id) => selection?.kind === kind && selection.id === id;

  return (
    <div ref={ref} className="relative h-full w-full overflow-hidden" style={{ background: TANK }}>
      <canvas ref={baseRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <canvas ref={trailRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <canvas ref={dyeRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      {view && (
        <svg
          ref={svgRef}
          width={width}
          height={height}
          className="absolute inset-0 touch-none select-none"
          style={{ fontSize: 11 * k, cursor: drag ? "grabbing" : "crosshair" }}
          onPointerMove={onMove}
          onPointerUp={() => setDrag(null)}
          role="img"
          aria-label="Flow table"
        >
          <rect width={width} height={height} fill="transparent" onPointerDown={setProbe} />

          {layers.equipotentials &&
            analysis.phi?.contours.map((c) => (
              <path key={`phi${c.level}`} d={c.lines.map((l) => path(view, l)).join("")} fill="none" stroke={EQUIPOTENTIAL} strokeOpacity={0.55} strokeWidth={1 * k} pointerEvents="none" />
            ))}
          {layers.streamlines &&
            analysis.psi?.contours.map((c) => (
              <path key={`psi${c.level}`} d={c.lines.map((l) => path(view, l)).join("")} fill="none" stroke={STREAMLINE} strokeOpacity={0.8} strokeWidth={1.3 * k} pointerEvents="none" />
            ))}
          {layers.streamlines && analysis.psi && <ContourLabels view={view} contours={analysis.psi.contours} colour={STREAMLINE} k={k} />}

          {vectors?.map(({ x, y, u, v, f }, i) => {
            const [px, py] = toPx(view, x, y);
            const len = 14 * k * f;
            const a = Math.atan2(-v, u);
            return (
              <g key={i} transform={`translate(${px},${py}) rotate(${(a * 180) / Math.PI})`} pointerEvents="none" opacity={0.7}>
                <line x1={-len / 2} x2={len / 2 - 3 * k} y1={0} y2={0} stroke="#e8eef4" strokeWidth={1.1 * k} />
                <polygon points={`${len / 2},0 ${len / 2 - 4 * k},${-2.2 * k} ${len / 2 - 4 * k},${2.2 * k}`} fill="#e8eef4" />
              </g>
            );
          })}

          {traces.map((line, i) => (
            <path key={`trace${i}`} d={path(view, line)} fill="none" stroke="#ffffff" strokeOpacity={0.9} strokeWidth={1.4 * k} strokeDasharray={`${5 * k} ${4 * k}`} pointerEvents="none" />
          ))}

          {bodies.map((b) => {
            const [cx, cy] = toPx(view, b.x, b.y);
            const r = b.a * view.scale;
            return (
              <g key={b.id} pointerEvents="none">
                <defs>
                  <radialGradient id={`body${b.id}`} cx="35%" cy="30%" r="75%">
                    <stop offset="0" stopColor="#c9d1d9" />
                    <stop offset="1" stopColor="#4b5560" />
                  </radialGradient>
                </defs>
                <circle cx={cx} cy={cy} r={r} fill={`url(#body${b.id})`} stroke="#1d2731" strokeWidth={1.5 * k} />
                {b.spin !== 0 && <SpinArrow cx={cx} cy={cy} r={r * 0.6} clockwise={b.spin < 0} k={k} />}
              </g>
            );
          })}

          {system.loops.map((l, i) => (
            <LoopGlyph key={l.id} loop={l} index={i + 1} view={view} system={system} t={t} k={k} selected={isSel("loops", l.id)} onGrab={grab} />
          ))}

          {analysis.stagnation.map((p, i) => {
            const [px, py] = toPx(view, p.x, p.y);
            return <circle key={i} cx={px} cy={py} r={4.5 * k} fill="none" stroke="#ffffff" strokeWidth={1.8 * k} pointerEvents="none" />;
          })}

          {system.markers.map((m) => (
            <MarkerGlyph key={m.id} marker={m} view={view} k={k} selected={isSel("markers", m.id)} onGrab={grab} />
          ))}

          {system.elements.map((el, i) => (
            <ElementGlyph key={el.id} el={el} index={i} view={view} k={k} selected={isSel("elements", el.id)} onGrab={grab} />
          ))}

          <Probe view={view} x={probe.x} y={probe.y} k={k} />
        </svg>
      )}
      {analysis.problem && (
        <p className="pointer-events-none absolute top-2 left-2 rounded-md border bg-background/90 px-2 py-1 text-sm font-medium text-destructive">{analysis.problem}</p>
      )}
      <div className="pointer-events-none absolute right-2 bottom-2 flex gap-3 rounded-md bg-black/45 px-2 py-1 text-xs text-white/90">
        {layers.streamlines && analysis.psi && <Key colour={STREAMLINE} label={`ψ, every ${fmt(analysis.psi.step)}`} />}
        {layers.equipotentials && analysis.phi && <Key colour={EQUIPOTENTIAL} label={`φ, every ${fmt(analysis.phi.step)}`} />}
        {layers.equipotentials && !analysis.phi && !analysis.problem && <span>No φ: rotational flow</span>}
        {layers.rotation && <span>rotation: red anticlockwise, blue clockwise</span>}
      </div>
    </div>
  );
}

function Key({ colour, label }: { colour: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg width="16" height="4">
        <line x1="0" x2="16" y1="2" y2="2" stroke={colour} strokeWidth="2" />
      </svg>
      {label}
    </span>
  );
}

/** ψ values on some streamlines: staggered along each line, and never closer than a label's size to another. */
function ContourLabels({ view, contours, colour, k }: { view: View; contours: { level: number; lines: [number, number][][] }[]; colour: string; k: number }) {
  const placed: [number, number][] = [];
  const labels: { x: number; y: number; text: string }[] = [];
  contours.forEach((c, i) => {
    const longest = c.lines.reduce<[number, number][]>((a, b) => (b.length > a.length ? b : a), []);
    if (longest.length < 8) return;
    const f = 0.15 + 0.7 * ((i * 0.618) % 1); // golden-ratio stagger
    const [x, y] = longest[Math.floor(longest.length * f)];
    const [px, py] = toPx(view, x, y);
    if (placed.some(([qx, qy]) => Math.abs(qx - px) < 70 * k && Math.abs(qy - py) < 16 * k)) return;
    placed.push([px, py]);
    labels.push({ x: px, y: py, text: `ψ = ${fmt(c.level)}` });
  });
  return (
    <g pointerEvents="none">
      {labels.map((l) => (
        <text key={l.text} x={l.x + 3 * k} y={l.y - 3 * k} fill={colour} fontSize={9.5 * k} opacity={0.95} stroke={TANK} strokeWidth={3 * k} paintOrder="stroke">
          {l.text}
        </text>
      ))}
    </g>
  );
}

function SpinArrow({ cx, cy, r, clockwise, k }: { cx: number; cy: number; r: number; clockwise: boolean; k: number }) {
  const [a0, a1] = [-0.3 * Math.PI, 0.9 * Math.PI];
  const pt = (a: number) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  const [s, e] = clockwise ? [pt(a1), pt(a0)] : [pt(a0), pt(a1)];
  return (
    <g fill="none" stroke="#1d2731" strokeWidth={2 * k}>
      <path d={`M ${s[0]} ${s[1]} A ${r} ${r} 0 1 ${clockwise ? 1 : 0} ${e[0]} ${e[1]}`} />
      <circle cx={e[0]} cy={e[1]} r={3 * k} fill="#1d2731" />
    </g>
  );
}

type Grab = (e: PointerEvent, kind: KinCollection, id: Id, at: { x: number; y: number } | null, resize?: boolean) => void;

function ElementGlyph({ el, index, view, k, selected, onGrab }: { el: FlowElement; index: number; view: View; k: number; selected: boolean; onGrab: Grab }) {
  const ring = selected ? "#22d3ee" : "#ffffff";
  if (!("x" in el)) {
    // Uniform flow, shear and typed fields act everywhere: a tag in the corner, clickable.
    const [px, py] = [8 * k, (14 + index * 18) * k];
    const label = el.kind === "uniform" ? `→ U = ${fmt(el.U)}${el.angle ? ` at ${fmt(el.angle)}°` : ""}` : el.kind === "shear" ? `shear u = ${fmt(el.k)}y` : "typed field";
    return (
      <g onPointerDown={(e) => onGrab(e, "elements", el.id, null)} style={{ cursor: "pointer" }}>
        <rect x={px - 3 * k} y={py - 11 * k} width={(label.length * 6.4 + 10) * k} height={15 * k} rx={3 * k} fill="#000" fillOpacity={0.45} stroke={selected ? ring : "none"} />
        <text x={px + 2 * k} y={py} fill="#fff" fontSize={10.5 * k}>
          {label}
        </text>
      </g>
    );
  }
  const [px, py] = toPx(view, el.x, el.y);
  const r = 8 * k;
  const body = (() => {
    switch (el.kind) {
      case "source":
        return (
          <>
            <circle r={r} fill={el.q >= 0 ? "#1baf7a" : "#e34948"} stroke={ring} strokeWidth={1.5 * k} />
            <path d={el.q >= 0 ? `M${-r / 2} 0H${r / 2}M0 ${-r / 2}V${r / 2}` : `M${-r / 2} 0H${r / 2}`} stroke="#fff" strokeWidth={2 * k} />
          </>
        );
      case "vortex":
      case "forced": {
        const cw = (el.kind === "vortex" ? el.gamma : el.omega) < 0;
        return (
          <>
            <circle r={r} fill={el.kind === "forced" ? "#6250d6" : "#2a78d6"} stroke={ring} strokeWidth={1.5 * k} />
            <path d={`M ${r * 0.55} 0 A ${r * 0.55} ${r * 0.55} 0 1 ${cw ? 1 : 0} 0 ${cw ? r * 0.55 : -r * 0.55}`} fill="none" stroke="#fff" strokeWidth={1.6 * k} />
            {el.kind === "vortex" && el.core > 0 && <circle r={el.core * view.scale} fill="none" stroke="#fff" strokeOpacity={0.5} strokeDasharray={`${3 * k} ${3 * k}`} />}
          </>
        );
      }
      case "doublet":
        return (
          <g transform={`rotate(${-el.angle})`}>
            <circle cx={-r * 0.55} r={r * 0.6} fill="#e34948" stroke={ring} strokeWidth={1.2 * k} />
            <circle cx={r * 0.55} r={r * 0.6} fill="#1baf7a" stroke={ring} strokeWidth={1.2 * k} />
          </g>
        );
    }
  })();
  return (
    <g transform={`translate(${px},${py})`} onPointerDown={(e) => onGrab(e, "elements", el.id, { x: el.x, y: el.y })} style={{ cursor: "grab" }}>
      <circle r={r * 1.6} fill="transparent" />
      {body}
    </g>
  );
}

function LoopGlyph({ loop, index, view, system, t, k, selected, onGrab }: { loop: Loop; index: number; view: View; system: KinematicsSystem; t: number; k: number; selected: boolean; onGrab: Grab }) {
  const r = useMemo(() => loopIntegrals(system, loop, t), [system, loop, t]);
  const [cx, cy] = toPx(view, loop.x, loop.y);
  const [w, h] = [loop.w * view.scale, (loop.shape === "circle" ? loop.w : loop.h) * view.scale];
  const stroke = selected ? "#22d3ee" : "#ffe08a";
  const handle = loop.shape === "circle" ? [cx + w / 2, cy] : [cx + w / 2, cy + h / 2];
  const shape =
    loop.shape === "circle" ? <circle cx={cx} cy={cy} r={w / 2} /> : <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} />;
  return (
    <g>
      <g fill="transparent" stroke={stroke} strokeWidth={8 * k} strokeOpacity={0} onPointerDown={(e) => onGrab(e, "loops", loop.id, { x: loop.x, y: loop.y })} style={{ cursor: "grab" }}>
        {shape}
      </g>
      <g fill="none" stroke={stroke} strokeWidth={1.8 * k} strokeDasharray={`${7 * k} ${4 * k}`} pointerEvents="none">
        {shape}
      </g>
      <text x={cx} y={cy - h / 2 - 6 * k} textAnchor="middle" fill={stroke} fontWeight={600} stroke={TANK} strokeWidth={3 * k} paintOrder="stroke" pointerEvents="none">
        {index}: Γ = {fmt(Math.abs(r.circulation) < 1e-9 ? 0 : r.circulation)} · outflow {fmt(Math.abs(r.outflow) < 1e-9 ? 0 : r.outflow)}
      </text>
      <circle cx={handle[0]} cy={handle[1]} r={4.5 * k} fill={stroke} onPointerDown={(e) => onGrab(e, "loops", loop.id, { x: loop.x, y: loop.y }, true)} style={{ cursor: "nwse-resize" }} />
    </g>
  );
}

function MarkerGlyph({ marker: m, view, k, selected, onGrab }: { marker: Marker; view: View; k: number; selected: boolean; onGrab: Grab }) {
  const [px, py] = toPx(view, m.x, m.y);
  const s = m.size * view.scale;
  const ring = selected ? "#22d3ee" : "#ffffff";
  const grab = (e: PointerEvent) => onGrab(e, "markers", m.id, { x: m.x, y: m.y });
  if (m.kind === "rake") {
    return (
      <g onPointerDown={grab} style={{ cursor: "grab" }}>
        <rect x={px - 6 * k} y={py - s / 2 - 4 * k} width={12 * k} height={s + 8 * k} fill="transparent" />
        <line x1={px - 4 * k} x2={px - 4 * k} y1={py - s / 2} y2={py + s / 2} stroke={ring} strokeOpacity={0.8} strokeWidth={2 * k} />
        {rakePoints(m).map(([x, y], i) => {
          const [, yy] = toPx(view, x, y);
          return <line key={i} x1={px - 4 * k} x2={px} y1={yy} y2={yy} stroke={ring} strokeOpacity={0.8} strokeWidth={1.3 * k} />;
        })}
      </g>
    );
  }
  if (m.kind === "cube") {
    return (
      <g onPointerDown={grab} style={{ cursor: "grab" }}>
        <rect x={px - s / 2} y={py - s / 2} width={s} height={s} fill="#ffffff" fillOpacity={0.08} stroke={ring} strokeWidth={1.5 * k} />
        <text x={px} y={py + s / 2 + 12 * k} textAnchor="middle" fill="#fff" fontSize={10 * k} stroke={TANK} strokeWidth={3 * k} paintOrder="stroke">
          control volume
        </text>
      </g>
    );
  }
  // Squares and wheels move with the flow; this is where they start (and return to).
  return (
    <g onPointerDown={grab} style={{ cursor: "grab" }}>
      {m.kind === "element" ? (
        <rect x={px - s / 2} y={py - s / 2} width={s} height={s} fill="none" stroke={ring} strokeOpacity={selected ? 1 : 0.35} strokeDasharray={`${3 * k} ${3 * k}`} strokeWidth={1.2 * k} />
      ) : (
        <circle cx={px} cy={py} r={s} fill="none" stroke={ring} strokeOpacity={selected ? 1 : 0.35} strokeDasharray={`${3 * k} ${3 * k}`} strokeWidth={1.2 * k} />
      )}
      <circle cx={px} cy={py} r={Math.max(s / 2, 8 * k)} fill="transparent" />
    </g>
  );
}

function Probe({ view, x, y, k }: { view: View; x: number; y: number; k: number }) {
  const [px, py] = toPx(view, x, y);
  return (
    <g pointerEvents="none" stroke="#ffffff" strokeWidth={1.4 * k}>
      <line x1={px - 9 * k} x2={px - 3 * k} y1={py} y2={py} />
      <line x1={px + 3 * k} x2={px + 9 * k} y1={py} y2={py} />
      <line x1={px} x2={px} y1={py - 9 * k} y2={py - 3 * k} />
      <line x1={px} x2={px} y1={py + 3 * k} y2={py + 9 * k} />
      <text x={px + 8 * k} y={py - 8 * k} fill="#fff" stroke="none" fontWeight={700}>
        P
      </text>
    </g>
  );
}

/* ---------- Computed overlays ---------- */

/** Instantaneous streamlines through each rake's centre, traced both ways in the frozen field. */
function rakeStreamlines(sys: KinematicsSystem, t: number): [number, number][][] {
  const w = sys.window;
  const ds = Math.hypot(w.x1 - w.x0, w.y1 - w.y0) / 500;
  const inside = (x: number, y: number) => x >= w.x0 && x <= w.x1 && y >= w.y0 && y <= w.y1 && !insideBody(sys, x, y);
  const trace = (x: number, y: number, dir: 1 | -1) => {
    const out: [number, number][] = [[x, y]];
    for (let i = 0; i < 1500; i++) {
      const [u, v] = velocity(sys, x, y, sys.z, t);
      const s = Math.hypot(u, v);
      if (!(s > 1e-9)) break;
      const [mx, my] = [x + (dir * ds * u) / s / 2, y + (dir * ds * v) / s / 2];
      const [u2, v2] = velocity(sys, mx, my, sys.z, t);
      const s2 = Math.hypot(u2, v2);
      if (!(s2 > 1e-9)) break;
      [x, y] = [x + (dir * ds * u2) / s2, y + (dir * ds * v2) / s2];
      if (!inside(x, y)) break;
      out.push([x, y]);
    }
    return out;
  };
  return sys.markers.filter((m) => m.kind === "rake").flatMap((m) => [trace(m.x, m.y, 1), trace(m.x, m.y, -1)]);
}

function vectorField(sys: KinematicsSystem, t: number) {
  const w = sys.window;
  const [nx, ny] = [22, Math.max(6, Math.round((22 * (w.y1 - w.y0)) / (w.x1 - w.x0)))];
  const out: { x: number; y: number; u: number; v: number; f: number }[] = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const [x, y] = [w.x0 + ((i + 0.5) / nx) * (w.x1 - w.x0), w.y0 + ((j + 0.5) / ny) * (w.y1 - w.y0)];
      if (insideBody(sys, x, y)) continue;
      const [u, v] = velocity(sys, x, y, sys.z, t);
      if (Number.isFinite(u + v)) out.push({ x, y, u, v, f: 0 });
    }
  const speeds = out.map((p) => Math.hypot(p.u, p.v)).sort((a, b) => a - b);
  const ref = speeds[Math.floor(0.9 * (speeds.length - 1))] || 1;
  for (const p of out) p.f = Math.min(1.6, Math.hypot(p.u, p.v) / ref);
  return out;
}

/* ---------- Canvas layers, drawn every frame ---------- */

function sized(c: HTMLCanvasElement, width: number, height: number) {
  const dpr = window.devicePixelRatio || 1;
  const [w, h] = [Math.round(width * dpr), Math.round(height * dpr)];
  if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
  const ctx = c.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

// Tracers leave streaks that fade, like aluminium flakes in a long-exposure photograph.
function drawTrails(c: HTMLCanvasElement, v: View, width: number, height: number, on: boolean, k: number) {
  const ctx = sized(c, width, height);
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = on ? "rgba(0,0,0,0.09)" : "rgba(0,0,0,1)";
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "source-over";
  if (!on) return;
  ctx.strokeStyle = "rgba(235,242,250,0.55)";
  ctx.lineWidth = 1.1 * k;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < tracers.count; i++) {
    if (tracers.age[i] < 0.05) continue; // just respawned: no streak yet
    ctx.moveTo(v.ox + tracers.px[i] * v.scale, v.oy - tracers.py[i] * v.scale);
    ctx.lineTo(v.ox + tracers.x[i] * v.scale, v.oy - tracers.y[i] * v.scale);
  }
  ctx.stroke();
}

function drawMoving(c: HTMLCanvasElement, v: View, width: number, height: number, sys: KinematicsSystem, traces: boolean, k: number) {
  const ctx = sized(c, width, height);
  ctx.clearRect(0, 0, width, height);
  const X = (x: number) => v.ox + x * v.scale;
  const Y = (y: number) => v.oy - y * v.scale;

  // Dye from the rakes (streaklines) and released timelines, glowing on the dark water.
  ctx.globalCompositeOperation = "lighter";
  const r = 1.4 * k;
  for (let i = 0; i < MAX_DYE; i++) {
    const src = dye.src[i];
    if (src >= 254 && src !== TIMELINE) continue;
    ctx.fillStyle = src === TIMELINE ? "rgba(255,255,255,0.85)" : `${RAKE_COLOURS[src % RAKE_COLOURS.length]}99`;
    ctx.fillRect(X(dye.x[i]) - r, Y(dye.y[i]) - r, 2 * r, 2 * r);
  }
  ctx.globalCompositeOperation = "source-over";

  // Pathlines: where single particles from the rake centre went.
  if (traces) {
    sys.markers.forEach((m, index) => {
      for (const p of paths.get(m.id) ?? []) {
        ctx.strokeStyle = `${RAKE_COLOURS[index % RAKE_COLOURS.length]}dd`;
        ctx.lineWidth = 1.2 * k;
        ctx.beginPath();
        for (let j = 0; j < p.pts.length; j += 2) (j ? ctx.lineTo : ctx.moveTo).call(ctx, X(p.pts[j]), Y(p.pts[j + 1]));
        ctx.stroke();
        if (!p.done && p.pts.length >= 2) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(X(p.pts[p.pts.length - 2]), Y(p.pts[p.pts.length - 1]), 3 * k, 0, 2 * Math.PI);
          ctx.fill();
        }
      }
    });
  }

  // Dyed fluid squares: outline, grid and a diagonal, so stretching, shearing and turning show.
  const N = ELEMENT_N + 1;
  for (const { pts } of fluidSquares.values()) {
    const P = (i: number, j: number): [number, number] => [X(pts[2 * (j * N + i)]), Y(pts[2 * (j * N + i) + 1])];
    ctx.beginPath();
    const outline: [number, number][] = [];
    for (let i = 0; i < N; i++) outline.push(P(i, 0));
    for (let j = 1; j < N; j++) outline.push(P(N - 1, j));
    for (let i = N - 2; i >= 0; i--) outline.push(P(i, N - 1));
    for (let j = N - 2; j > 0; j--) outline.push(P(0, j));
    outline.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = "rgba(255,214,77,0.32)";
    ctx.fill();
    ctx.strokeStyle = "#ffd64d";
    ctx.lineWidth = 1.6 * k;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,214,77,0.55)";
    ctx.lineWidth = 0.8 * k;
    ctx.beginPath();
    for (const q of [2, 4, 6]) {
      for (let i = 0; i < N; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, ...P(i, q));
      for (let j = 0; j < N; j++) (j ? ctx.lineTo : ctx.moveTo).call(ctx, ...P(q, j));
    }
    ctx.stroke();
    ctx.strokeStyle = "#ff7a45";
    ctx.lineWidth = 1.8 * k;
    ctx.beginPath();
    for (let i = 0; i < N; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, ...P(i, i));
    ctx.stroke();
  }

  // Floating paddle wheels: four white blades, one red, turning at ω_z.
  for (const [id, wh] of wheels) {
    const m = sys.markers.find((mm) => mm.id === id);
    if (!m) continue;
    const [cx, cy] = [X(wh.x), Y(wh.y)];
    const s = m.size * v.scale;
    ctx.lineCap = "round";
    for (let b = 0; b < 4; b++) {
      const a = wh.angle + (b * Math.PI) / 2;
      ctx.strokeStyle = b === 0 ? "#ff5a5a" : "#f4f7fb";
      ctx.lineWidth = 3 * k;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + s * Math.cos(a), cy - s * Math.sin(a));
      ctx.stroke();
    }
    ctx.fillStyle = "#f4f7fb";
    ctx.beginPath();
    ctx.arc(cx, cy, 3 * k, 0, 2 * Math.PI);
    ctx.fill();
  }
}
