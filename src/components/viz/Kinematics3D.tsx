"use client";

import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { cylinders, EQUIPOTENTIAL, RAKE_COLOURS, STREAMLINE } from "@/lib/layout/kinematics";
import { isRotational, isUnsteady, potentialGrid, strength, velocity } from "@/lib/solvers/kinematics";
import { analyzeKinematics, useKinematicsStore } from "@/store/kinematicsState";
import { dye, ELEMENT_N, fluidSquares, MAX_DYE, MAX_TRACERS, TIMELINE, tracers, useTracerSim, wheels } from "@/store/tracerSim";
import type { FlowElement, KinematicsSystem } from "@/types/kinematics";
import { usePalette } from "./three/palette";
import { Scene3D } from "./three/Scene3D";
import { TextSprite } from "./three/TextSprite";

// The flow table in 3D: x along X, y along −Z, height up. The water surface dips where the flow
// is fast (Bernoulli, for irrotational flow) and rises outwards in a forced vortex.

function frame(sys: KinematicsSystem) {
  const w = sys.window;
  const [W, H] = [w.x1 - w.x0, w.y1 - w.y0];
  const depth = 0.08 * Math.hypot(W, H);
  return { W, H, depth, centre: new THREE.Vector3((w.x0 + w.x1) / 2, 0, -(w.y0 + w.y1) / 2), size: Math.max(W, H) * 1.05 };
}

/**
 * Free-surface height, from p/ρg + V²/2g = const where that holds (irrotational flow), or from
 * the pressure of solid-body rotation for a lone forced or Rankine vortex. Null when the flow is
 * rotational in a way with no simple surface.
 */
function surface(sys: KinematicsSystem, t: number, depth: number): ((x: number, y: number) => number) | null {
  const w = sys.window;
  const V2 = (x: number, y: number) => {
    const [u, v] = velocity(sys, x, y, sys.z, t);
    return u * u + v * v;
  };
  // Scale so the typical (90th percentile) speed makes a dip of a third of the depth.
  const samples: number[] = [];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) samples.push(V2(w.x0 + ((i + 0.5) / 12) * (w.x1 - w.x0), w.y0 + ((j + 0.5) / 8) * (w.y1 - w.y0)));
  const ref = samples.sort((a, b) => a - b)[Math.floor(0.9 * (samples.length - 1))] || 1;
  const k = (0.33 * depth) / ref;
  const clamp = (h: number) => Math.max(-0.9 * depth, Math.min(0.6 * depth, h));
  if (!isRotational(sys, t)) return (x, y) => clamp(-k * (V2(x, y) - ref / 2));
  if (sys.elements.length === 1) {
    const el = sys.elements[0];
    if (el.kind === "forced") return (x, y) => clamp(k * (V2(x, y) - ref / 2));
    if (el.kind === "vortex" && el.core > 0) {
      const Va2 = ((el.gamma * strength(el, t)) / (2 * Math.PI * el.core)) ** 2;
      return (x, y) => clamp(Math.hypot(x - el.x, y - el.y) < el.core ? k * (V2(x, y) - 2 * Va2) : -k * V2(x, y));
    }
  }
  return null;
}

export function Kinematics3D() {
  const system = useKinematicsStore((s) => s.system);
  const tShown = useTracerSim((s) => s.tShown);
  const t = isUnsteady(system) ? tShown : 0;
  const { depth } = frame(system);
  const h = useMemo(() => surface(system, t, depth), [system, t, depth]);
  return (
    <Scene3D
      getBounds={() => frame(useKinematicsStore.getState().system)}
      onPointerMissed={() => useKinematicsStore.getState().select(null)}
      hint={h ? "Drag to orbit · the surface dips where the water is fast (Bernoulli) · edit in 2D" : "Drag to orbit · rotational flow: Bernoulli's constant changes between streamlines, so the surface is drawn flat"}
    >
      <Table system={system} t={t} height={h ?? (() => 0)} />
    </Scene3D>
  );
}

function Table({ system, t, height }: { system: KinematicsSystem; t: number; height: (x: number, y: number) => number }) {
  const palette = usePalette();
  const layers = useKinematicsStore((s) => s.layers);
  const psiSurface = useKinematicsStore((s) => s.psiSurface);
  const probe = useKinematicsStore((s) => s.probe);
  const analysis = analyzeKinematics(system, t);
  const { W, H, depth, centre } = frame(system);
  const w = system.window;
  const lift = depth * 0.01;

  const water = useMemo(() => {
    const geo = new THREE.PlaneGeometry(W, H, 120, Math.max(20, Math.round((120 * H) / W)));
    geo.rotateX(-Math.PI / 2); // lie flat: plane y → −Z
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const [x, y] = [pos.getX(i) + centre.x, -(pos.getZ(i) + centre.z)];
      const hh = height(x, y);
      pos.setY(i, Number.isFinite(hh) ? hh : 0);
    }
    geo.translate(centre.x, 0, centre.z);
    geo.computeVertexNormals();
    return geo;
  }, [W, H, centre.x, centre.z, height]);
  useEffect(() => () => water.dispose(), [water]);

  const lines = (sets: { lines: [number, number][][] }[] | undefined) =>
    (sets ?? []).flatMap((c) => c.lines.filter((l) => l.length > 1).map((l) => l.map(([x, y]) => [x, height(x, y) + lift, -y] as [number, number, number])));

  return (
    <group>
      {/* Tank: glass walls round the water, and the table under it */}
      <mesh position={[centre.x, -depth / 2, centre.z]}>
        <boxGeometry args={[W, depth, H]} />
        <meshPhysicalMaterial color="#9fd0ee" transparent opacity={0.14} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[centre.x, -depth - depth * 0.08, centre.z]}>
        <boxGeometry args={[W * 1.04, depth * 0.16, H * 1.04]} />
        <meshStandardMaterial color="#26313b" />
      </mesh>
      <mesh geometry={water}>
        <meshPhysicalMaterial color="#123047" roughness={0.15} metalness={0.05} clearcoat={1} clearcoatRoughness={0.1} transparent opacity={0.92} side={THREE.DoubleSide} />
      </mesh>

      {layers.streamlines && lines(analysis.psi?.contours).map((pts, i) => <Line key={`s${i}`} points={pts} color={STREAMLINE} lineWidth={1.5} />)}
      {layers.equipotentials && lines(analysis.phi?.contours).map((pts, i) => <Line key={`p${i}`} points={pts} color={EQUIPOTENTIAL} lineWidth={1} transparent opacity={0.7} />)}

      {cylinders(system).map((c) => (
        <Body key={c.id} x={c.x} y={c.y} a={c.a} depth={depth} spin={c.spin} />
      ))}
      {system.elements.map((el) => (
        <ElementMark key={el.id} el={el} t={t} height={height} depth={depth} />
      ))}
      {system.loops.map((l) => {
        const pts: [number, number, number][] =
          l.shape === "circle"
            ? Array.from({ length: 97 }, (_, i) => {
                const a = (2 * Math.PI * i) / 96;
                const [x, y] = [l.x + (l.w / 2) * Math.cos(a), l.y + (l.w / 2) * Math.sin(a)];
                return [x, height(x, y) + 2 * lift, -y];
              })
            : [
                [-1, -1],
                [1, -1],
                [1, 1],
                [-1, 1],
                [-1, -1],
              ].map(([sx, sy]) => {
                const [x, y] = [l.x + (sx * l.w) / 2, l.y + (sy * l.h) / 2];
                return [x, height(x, y) + 2 * lift, -y];
              });
        return <Line key={l.id} points={pts} color="#ffe08a" lineWidth={2} dashed dashSize={depth * 0.4} gapSize={depth * 0.25} />;
      })}
      {system.markers
        .filter((m) => m.kind === "cube")
        .map((m) => (
          <Cube key={m.id} system={system} t={t} x={m.x} y={m.y} a={m.size} top={height(m.x, m.y)} />
        ))}

      <Particles height={height} size={depth * 0.09} />
      <Moving system={system} height={height} lift={lift * 3} />

      <group position={[probe.x, height(probe.x, probe.y), -probe.y]}>
        <mesh position={[0, depth * 0.35, 0]}>
          <sphereGeometry args={[depth * 0.06, 16, 16]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <Line points={[[0, 0, 0], [0, depth * 0.35, 0]]} color="#ffffff" lineWidth={1} />
        <TextSprite text="P" color="#ffffff" position={[depth * 0.12, depth * 0.5, 0]} height={depth * 0.25} />
      </group>

      {psiSurface && <PsiSurface system={system} t={t} lift={depth * 1.4} palette={palette.series[0]} />}
      <TextSprite text={`x: ${w.x0} → ${w.x1}`} color={palette.muted} position={[centre.x, -depth * 1.3, -w.y0 + depth]} height={depth * 0.3} />
    </group>
  );
}

function Body({ x, y, a, depth, spin }: { x: number; y: number; a: number; depth: number; spin: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current && spin) ref.current.rotation.y += Math.sign(spin) * Math.min(dt, 0.1) * 1.2;
  });
  return (
    <mesh ref={ref} position={[x, -depth * 0.2, -y]}>
      <cylinderGeometry args={[a, a, depth * 1.8, 48]} />
      <meshStandardMaterial color="#8d97a1" metalness={0.6} roughness={0.3} />
    </mesh>
  );
}

function ElementMark({ el, t, height, depth }: { el: FlowElement; t: number; height: (x: number, y: number) => number; depth: number }) {
  if (!("x" in el) || el.kind === "doublet") return null;
  const top = height(el.x + 1e-3, el.y);
  const s = strength(el, t);
  if (el.kind === "source") {
    // A source wells up like a spring; a sink is a drain.
    return el.q * s >= 0 ? (
      <mesh position={[el.x, top + depth * 0.15, -el.y]}>
        <coneGeometry args={[depth * 0.12, depth * 0.3, 16]} />
        <meshStandardMaterial color="#1baf7a" emissive="#0c5c40" />
      </mesh>
    ) : (
      <mesh position={[el.x, top + depth * 0.02, -el.y]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[depth * 0.12, depth * 0.03, 8, 24]} />
        <meshStandardMaterial color="#e34948" />
      </mesh>
    );
  }
  return (
    <mesh position={[el.x, Math.max(top, -depth * 0.9) + depth * 0.05, -el.y]}>
      <sphereGeometry args={[depth * 0.07, 16, 16]} />
      <meshStandardMaterial color={el.kind === "forced" ? "#6250d6" : "#2a78d6"} />
    </mesh>
  );
}

/** Control volume: a cube with arrows for the mass flux through each face (green in, red out). */
function Cube({ system, t, x, y, a, top }: { system: KinematicsSystem; t: number; x: number; y: number; a: number; top: number }) {
  const z = system.z;
  const faces = useMemo(() => {
    const V = (dx: number, dy: number, dz: number) => velocity(system, x + dx, y + dy, z + dz, t);
    // [normal in table axes (x, y, z), velocity component through the face]
    return [
      [[1, 0, 0], V(a / 2, 0, 0)[0]],
      [[-1, 0, 0], -V(-a / 2, 0, 0)[0]],
      [[0, 1, 0], V(0, a / 2, 0)[1]],
      [[0, -1, 0], -V(0, -a / 2, 0)[1]],
      [[0, 0, 1], V(0, 0, a / 2)[2]],
      [[0, 0, -1], -V(0, 0, -a / 2)[2]],
    ] as [[number, number, number], number][];
  }, [system, t, x, y, z, a]);
  const peak = Math.max(1e-12, ...faces.map(([, f]) => Math.abs(f)));
  const centre = new THREE.Vector3(x, top + a / 2, -y);
  return (
    <group>
      <mesh position={centre}>
        <boxGeometry args={[a, a, a]} />
        <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.6} />
      </mesh>
      {faces.map(([n, flux], i) => {
        if (Math.abs(flux) < 1e-9 * peak) return null;
        const dir = new THREE.Vector3(n[0], n[2], -n[1]); // table (x, y, z) → scene (X, Y, Z)
        const len = (0.9 * a * Math.abs(flux)) / peak;
        const out = flux > 0;
        const start = centre.clone().addScaledVector(dir, a / 2 + (out ? 0 : len));
        const end = centre.clone().addScaledVector(dir, a / 2 + (out ? len : 0));
        return <Line key={i} points={[start, end]} color={out ? "#e34948" : "#1baf7a"} lineWidth={4} />;
      })}
    </group>
  );
}

/** Tracers and dye, copied from the simulation buffers every frame. */
function Particles({ height, size }: { height: (x: number, y: number) => number; size: number }) {
  const count = MAX_TRACERS + MAX_DYE;
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, [count]);
  const colours = useMemo(() => RAKE_COLOURS.map((c) => new THREE.Color(c)), []);
  const points = useRef<THREE.Points>(null);
  const layers = useKinematicsStore((s) => s.layers);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    if (!points.current) return;
    const { position, color } = points.current.geometry.attributes;
    const pos = position.array as Float32Array;
    const col = color.array as Float32Array;
    for (let i = 0; i < MAX_TRACERS; i++) {
      const j = 3 * i;
      if (!layers.tracers || i >= tracers.count) {
        pos[j + 1] = 1e6;
        continue;
      }
      const [x, y] = [tracers.x[i], tracers.y[i]];
      [pos[j], pos[j + 1], pos[j + 2]] = [x, height(x, y) + size * 0.3, -y];
      [col[j], col[j + 1], col[j + 2]] = [0.85, 0.9, 0.95];
    }
    for (let i = 0; i < MAX_DYE; i++) {
      const j = 3 * (MAX_TRACERS + i);
      const src = dye.src[i];
      if (src >= 254 && src !== TIMELINE) {
        pos[j + 1] = 1e6;
        continue;
      }
      const [x, y] = [dye.x[i], dye.y[i]];
      [pos[j], pos[j + 1], pos[j + 2]] = [x, height(x, y) + size * 0.4, -y];
      const c = src === TIMELINE ? null : colours[src % colours.length];
      [col[j], col[j + 1], col[j + 2]] = c ? [c.r, c.g, c.b] : [1, 1, 1];
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
  });

  return (
    <points ref={points} geometry={geometry} frustumCulled={false}>
      <pointsMaterial size={size} vertexColors transparent opacity={0.9} depthWrite={false} sizeAttenuation />
    </points>
  );
}

/** Fluid squares (outlines) and floating paddle wheels, updated every frame without React. */
function Moving({ system, height, lift }: { system: KinematicsSystem; height: (x: number, y: number) => number; lift: number }) {
  const group = useRef<THREE.Group>(null);
  const squares = system.markers.filter((m) => m.kind === "element");
  const wheelMarkers = system.markers.filter((m) => m.kind === "wheel");
  const outlines = useMemo(
    () =>
      squares.map(() => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * 4 * ELEMENT_N + 3), 3));
        return g;
      }),
    [squares.length], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const wheelRefs = useRef(new Map<string, THREE.Group>());
  useEffect(() => () => outlines.forEach((g) => g.dispose()), [outlines]);

  useFrame(() => {
    const N = ELEMENT_N + 1;
    squares.forEach((m, s) => {
      const sq = fluidSquares.get(m.id);
      const obj = group.current?.children[s] as THREE.Line | undefined;
      if (!sq || !obj) return;
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
      const ring: number[] = [];
      for (let i = 0; i < N; i++) ring.push(i);
      for (let j = 1; j < N; j++) ring.push(j * N + N - 1);
      for (let i = N - 2; i >= 0; i--) ring.push((N - 1) * N + i);
      for (let j = N - 2; j >= 0; j--) ring.push(j * N);
      ring.forEach((p, q) => {
        const [x, y] = [sq.pts[2 * p], sq.pts[2 * p + 1]];
        pos.setXYZ(q, x, height(x, y) + lift, -y);
      });
      pos.needsUpdate = true;
    });
    for (const m of wheelMarkers) {
      const wh = wheels.get(m.id);
      const obj = wheelRefs.current.get(m.id);
      if (!wh || !obj) continue;
      obj.position.set(wh.x, height(wh.x, wh.y) + lift, -wh.y);
      obj.rotation.y = wh.angle; // anticlockwise seen from above
    }
  });

  return (
    <>
      <group ref={group}>
        {outlines.map((g, i) => (
          <lineLoop key={i} geometry={g}>
            <lineBasicMaterial color="#ffd64d" />
          </lineLoop>
        ))}
      </group>
      {wheelMarkers.map((m) => (
        <group
          key={m.id}
          ref={(el) => {
            if (el) wheelRefs.current.set(m.id, el);
            else wheelRefs.current.delete(m.id);
          }}
        >
          {[0, 1].map((b) => (
            <mesh key={b} rotation={[0, (b * Math.PI) / 2, 0]}>
              <boxGeometry args={[m.size * 2, m.size * 0.35, m.size * 0.12]} />
              <meshStandardMaterial color="#f4f7fb" />
            </mesh>
          ))}
          <mesh position={[m.size * 0.75, m.size * 0.05, 0]}>
            <boxGeometry args={[m.size * 0.5, m.size * 0.4, m.size * 0.16]} />
            <meshStandardMaterial color="#ff5a5a" />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** ψ drawn as a surface over the table: its contour lines are the streamlines. */
function PsiSurface({ system, t, lift, palette }: { system: KinematicsSystem; t: number; lift: number; palette: string }) {
  const data = useMemo(() => {
    const [nx, ny] = [90, Math.max(16, Math.round((90 * (system.window.y1 - system.window.y0)) / (system.window.x1 - system.window.x0)))];
    const g = potentialGrid(system, "psi", t, nx, ny);
    if (!g) return null;
    const finite = Array.from(g.values).filter(Number.isFinite).sort((a, b) => a - b);
    if (finite.length < 4) return null;
    const [lo, hi] = [finite[Math.floor(0.03 * finite.length)], finite[Math.floor(0.97 * finite.length)]];
    const scale = (0.25 * Math.max(g.x1 - g.x0, g.y1 - g.y0)) / Math.max(hi - lo, 1e-9);
    const geo = new THREE.PlaneGeometry(g.x1 - g.x0, g.y1 - g.y0, nx - 1, ny - 1);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const [i, j] = [k % nx, ny - 1 - Math.floor(k / nx)];
      const v = g.values[j * nx + i];
      pos.setY(k, lift + (Number.isFinite(v) ? (Math.min(Math.max(v, lo), hi) - lo) * scale : 0));
    }
    geo.translate((g.x0 + g.x1) / 2, 0, -(g.y0 + g.y1) / 2);
    geo.computeVertexNormals();
    return geo;
  }, [system, t, lift]);
  useEffect(() => () => data?.dispose(), [data]);
  if (!data) return null;
  return (
    <mesh geometry={data}>
      <meshStandardMaterial color={palette} transparent opacity={0.55} side={THREE.DoubleSide} roughness={0.5} />
    </mesh>
  );
}
