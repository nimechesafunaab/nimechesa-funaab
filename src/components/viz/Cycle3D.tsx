"use client";

import { Grid } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { fmt } from "@/lib/format";
import { pointAt, stateLabel } from "@/lib/layout/cycle";
import type { CycleSolution } from "@/lib/solvers/cycle";
import { analyzeCycle, useCycleAnalysis, useCycleStore } from "@/store/cycleState";
import type { CycleSystem, Device } from "@/types/cycle";
import { usePalette, type Palette } from "./three/palette";
import { Scene3D } from "./three/Scene3D";
import { TextSprite } from "./three/TextSprite";

// 3D presentation of the cycle solution (not CFD): a piston engine for closed cycles, a ring of
// steady-flow devices otherwise. Both follow the shared phase marker used by the diagrams.

const WARM = ["#fff1d6", "#fdd49e", "#fdbb84", "#fc8d59", "#ef6548", "#d7301f", "#990000"]; // sequential, cool → hot
const warm = (t: number) => WARM[Math.min(WARM.length - 1, Math.max(0, Math.round(t * (WARM.length - 1))))];

export function Cycle3D() {
  const system = useCycleStore((s) => s.system);
  const result = useCycleAnalysis();
  const palette = usePalette();
  const legend = result.ok && (
    <div className="space-y-1 rounded-md border bg-background/85 px-2 py-1.5 text-xs backdrop-blur">
      <div className="font-medium">Gas temperature</div>
      <div className="h-2 w-40 rounded-sm" style={{ background: `linear-gradient(90deg, ${WARM.join(", ")})` }} />
      <div className="flex justify-between tabular-nums text-muted-foreground">
        <span>{fmt(result.Tmin)} K</span>
        <span>{fmt(result.Tmax)} K</span>
      </div>
    </div>
  );
  return (
    <Scene3D
      getBounds={() =>
        useCycleStore.getState().system.mode === "piston" ? { centre: new THREE.Vector3(0, 0.6, 0), size: 4.5 } : { centre: new THREE.Vector3(0, 0, 0), size: 9 }
      }
      onPointerMissed={() => useCycleStore.getState().select(null)}
      hint="Drag to orbit · scroll to zoom · Play/Pause runs the cycle"
      overlay={legend || undefined}
    >
      {result.ok ? (
        system.mode === "piston" ? <Engine sol={result} palette={palette} /> : <FlowLoop system={system} sol={result} palette={palette} />
      ) : null}
    </Scene3D>
  );
}

// ── Piston engine ────────────────────────────────────────────────────────────
// The clearance is set from the compression ratio r = v_max/v_min, so the drawing is to scale:
// gas column height = clearance · v / v_min, and the slider-crank turns the crank to match.
function Engine({ sol, palette }: { sol: CycleSolution; palette: Palette }) {
  const vs = sol.states.map((s) => s.v);
  const [vmin, vmax] = [Math.min(...vs), Math.max(...vs)];
  const S = 1.6; // stroke
  const clear = S / Math.max(vmax / vmin - 1, 0.05);
  const head = 2.4;
  const rc = S / 2;
  const rod = 1.75 * S;
  const pinDrop = 0.25; // gudgeon pin below the crown
  const crankY = head - clear - S - pinDrop - rod + rc; // at BDC the pin sits rod − rc above the crank centre
  const gas = useRef<THREE.Mesh>(null);
  const gasMat = useRef<THREE.MeshStandardMaterial>(null);
  const piston = useRef<THREE.Group>(null);
  const rodRef = useRef<THREE.Mesh>(null);
  const crank = useRef<THREE.Group>(null);
  const flame = useRef<THREE.PointLight>(null);
  const branch = useRef(1); // +1 on the downstroke, −1 on the upstroke

  useFrame(() => {
    const { phase, system: sys } = useCycleStore.getState();
    const r = analyzeCycle(sys);
    if (!r.ok || !gas.current || !piston.current || !rodRef.current || !crank.current || !gasMat.current) return;
    const here = pointAt(sys, r, phase);
    const ahead = pointAt(sys, r, phase + 0.002);
    if (Math.abs(ahead.state.v - here.state.v) > 1e-9 * vmax) branch.current = ahead.state.v > here.state.v ? 1 : -1;

    const crown = head - clear * (here.state.v / vmin);
    const pin = crown - pinDrop;
    const d = pin - crankY;
    const c = Math.max(-1, Math.min(1, (d * d + rc * rc - rod * rod) / (2 * d * rc)));
    const theta = branch.current > 0 ? Math.acos(c) : 2 * Math.PI - Math.acos(c);
    const crankPin = new THREE.Vector3(rc * Math.sin(theta), crankY + rc * Math.cos(theta), 0);

    gas.current.position.y = (crown + head) / 2;
    gas.current.scale.y = Math.max(head - crown, 1e-3);
    const tNorm = (here.state.T - r.Tmin) / Math.max(r.Tmax - r.Tmin, 1e-9);
    gasMat.current.color.set(warm(tNorm));
    const q = r.processes[here.index].q;
    gasMat.current.emissive.set(q > 0 ? "#ff6a00" : "#000000");
    gasMat.current.emissiveIntensity = q > 0 ? 0.6 : 0;
    if (flame.current) flame.current.intensity = q > 0 ? 3 : 0;

    piston.current.position.y = crown;
    const mid = new THREE.Vector3(0, pin, 0).add(crankPin).multiplyScalar(0.5);
    rodRef.current.position.copy(mid);
    rodRef.current.rotation.z = Math.atan2(crankPin.x, pin - crankPin.y);
    crank.current.rotation.z = -theta;
  });

  return (
    <group>
      <Grid position={[0, crankY - rc - 0.4, 0]} args={[10, 10]} cellSize={0.25} sectionSize={1} cellColor={palette.grid} sectionColor={palette.muted} fadeDistance={14} infiniteGrid />
      {/* Cylinder wall and head */}
      <mesh position={[0, head - (clear + S + 0.6) / 2, 0]}>
        <cylinderGeometry args={[0.54, 0.54, clear + S + 0.6, 40, 1, true]} />
        <meshStandardMaterial color={palette.muted} transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, head + 0.06, 0]}>
        <cylinderGeometry args={[0.6, 0.6, 0.12, 40]} />
        <meshStandardMaterial color={palette.muted} metalness={0.4} roughness={0.5} />
      </mesh>
      <pointLight ref={flame} position={[0, head - 0.1, 0]} color="#ff8a3d" intensity={0} distance={3} />
      {/* Gas column, scaled each frame */}
      <mesh ref={gas}>
        <cylinderGeometry args={[0.5, 0.5, 1, 40]} />
        <meshStandardMaterial ref={gasMat} transparent opacity={0.75} />
      </mesh>
      {/* Piston, rod and crank */}
      <group ref={piston}>
        <mesh position={[0, -0.2, 0]}>
          <cylinderGeometry args={[0.5, 0.5, 0.4, 40]} />
          <meshStandardMaterial color={palette.ink} metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
      <mesh ref={rodRef}>
        <boxGeometry args={[0.12, rod, 0.12]} />
        <meshStandardMaterial color={palette.muted} metalness={0.6} roughness={0.4} />
      </mesh>
      <group ref={crank} position={[0, crankY, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[rc + 0.25, rc + 0.25, 0.12, 40]} />
          <meshStandardMaterial color={palette.ink} metalness={0.5} roughness={0.5} transparent opacity={0.85} />
        </mesh>
        <mesh position={[0, rc, 0.09]}>
          <cylinderGeometry args={[0.08, 0.08, 0.1, 16]} />
          <meshStandardMaterial color={palette.select} />
        </mesh>
      </group>
      <EngineLabel head={head} palette={palette} sol={sol} />
    </group>
  );
}

// The current process and state, re-rendered only when the process changes.
function EngineLabel({ head, palette, sol }: { head: number; palette: Palette; sol: CycleSolution }) {
  const system = useCycleStore((s) => s.system);
  const phase = useCycleStore((s) => s.phase);
  const here = pointAt(system, sol, phase);
  const text = `${stateLabel(system, here.index)} ${system.processes[here.index].label}`;
  return (
    <>
      <TextSprite text={text} color={palette.ink} position={[0, head + 0.55, 0]} height={0.22} />
      <TextSprite text={`T = ${fmt(here.state.T)} K · p = ${fmt(here.state.p / 1e3)} kPa`} color={palette.ink} position={[0, head + 0.3, 0]} height={0.18} />
    </>
  );
}

// ── Steady-flow devices ──────────────────────────────────────────────────────
const ring = (f: number) => {
  const a = -Math.PI * 0.75 + 2 * Math.PI * f;
  return new THREE.Vector3(3.2 * Math.cos(a), 0, 2 * Math.sin(a));
};

function FlowLoop({ system, sol, palette }: { system: CycleSystem; sol: CycleSolution; palette: Palette }) {
  const n = system.processes.length;
  const curve = useMemo(() => new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => ring(i / 48)), true), []);
  const particles = useRef<THREE.Group>(null);
  const COUNT = 36;

  useFrame(() => {
    const { phase, system: sys } = useCycleStore.getState();
    const r = analyzeCycle(sys);
    if (!r.ok || !particles.current) return;
    particles.current.children.forEach((child, i) => {
      const f = (phase + i / COUNT) % 1;
      const here = pointAt(sys, r, f);
      child.position.copy(ring((here.index + here.t) / sys.processes.length));
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.color.set(warm((here.state.T - r.Tmin) / Math.max(r.Tmax - r.Tmin, 1e-9)));
      child.scale.setScalar(i === 0 ? 1.8 : 1); // particle 0 is the shared phase marker
    });
  });

  return (
    <group>
      <Grid position={[0, -1.2, 0]} args={[20, 20]} cellSize={0.5} sectionSize={2} cellColor={palette.grid} sectionColor={palette.muted} fadeDistance={20} infiniteGrid />
      <mesh>
        <tubeGeometry args={[curve, 160, 0.09, 12, true]} />
        <meshStandardMaterial color={palette.muted} transparent opacity={0.45} />
      </mesh>
      <group ref={particles}>
        {Array.from({ length: COUNT }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.07, 10, 10]} />
            <meshBasicMaterial />
          </mesh>
        ))}
      </group>
      {system.processes.map((p, i) => {
        const c = ring((i + 0.5) / n);
        const tangent = curve.getTangent(((i + 0.5) / n + 1) % 1);
        const q = sol.processes[i].q;
        const heat = Math.abs(q) > 1e-6 * sol.qIn ? (q > 0 ? palette.series[7] : palette.series[0]) : null;
        return (
          <group key={p.id} position={c} onClick={(e) => (e.stopPropagation(), useCycleStore.getState().select({ kind: "process", id: p.id }))}>
            <group rotation={[0, -Math.atan2(tangent.z, tangent.x), 0]}>
              <Device3D device={p.device} palette={palette} />
            </group>
            {heat && (
              <mesh position={[0, q > 0 ? 0.95 : 1.15, 0]} rotation={[q > 0 ? Math.PI : 0, 0, 0]}>
                <coneGeometry args={[0.12, 0.3, 16]} />
                <meshStandardMaterial color={heat} />
              </mesh>
            )}
            <TextSprite text={p.label} color={palette.ink} position={[0, 1.45, 0]} height={0.26} />
          </group>
        );
      })}
    </group>
  );
}

function Device3D({ device, palette }: { device: Device; palette: Palette }) {
  const mat = <meshStandardMaterial color="#8a8f98" metalness={0.55} roughness={0.4} />;
  switch (device) {
    case "compressor":
      return (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.28, 0.55, 0.9, 32]} />
          {mat}
        </mesh>
      );
    case "turbine":
      return (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.55, 0.28, 0.9, 32]} />
          {mat}
        </mesh>
      );
    case "pump":
      return (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.38, 0.38, 0.3, 32]} />
          {mat}
        </mesh>
      );
    case "valve":
      return (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <octahedronGeometry args={[0.3]} />
          {mat}
        </mesh>
      );
    default:
      return (
        <mesh>
          <boxGeometry args={[0.9, 0.7, 0.7]} />
          <meshStandardMaterial color={palette.muted} metalness={0.2} roughness={0.6} />
        </mesh>
      );
  }
}
