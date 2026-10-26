"use client";

import { Grid, Line } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { fmt } from "@/lib/format";
import { linkCurves, tankDepth, velocityColour, type LinkCurve } from "@/lib/layout/pipe";
import type { PipeResult } from "@/lib/solvers/pipe";
import { usePipeAnalysis, usePipeStore, type PipeCollection } from "@/store/pipeState";
import type { Id, PipeNode, PipeSystem } from "@/types/pipe";
import { usePalette, type Palette } from "./three/palette";
import { Scene3D } from "./three/Scene3D";
import { TextSprite } from "./three/TextSprite";

// 3D presentation of the same network solution as the profile view: x across, elevation z up.
// Pipes are coloured by velocity and carry moving particles; tanks show their water level.

const toV3 = (p: { x: number; z: number }, depth = 0) => new THREE.Vector3(p.x, p.z, depth);

function sceneSize(sys: PipeSystem) {
  const xs = sys.nodes.map((n) => n.x);
  const zs = sys.nodes.map((n) => n.z);
  if (!xs.length) return { centre: new THREE.Vector3(0, 0, 0), size: 40, S: 40, floor: -2 };
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const S = Math.max(30, x1 - x0, z1 - z0);
  return {
    centre: new THREE.Vector3((x0 + x1) / 2, (z0 + z1) / 2, 0),
    size: S * 1.25,
    S,
    floor: z0 - tankDepth(sys) - S / 25,
  };
}

export function Pipe3D() {
  const system = usePipeStore((s) => s.system);
  const result = usePipeAnalysis();
  const palette = usePalette();
  const vMax = result.ok ? Math.max(0.01, ...result.pipes.map((p) => p.V)) : 1;

  const legend = (
    <div className="space-y-1 rounded-md border bg-background/85 px-2 py-1.5 text-xs backdrop-blur">
      <div className="font-medium">Velocity</div>
      <div className="h-2 w-40 rounded-sm" style={{ background: `linear-gradient(90deg, ${velocityColour(0)}, ${velocityColour(0.5)}, ${velocityColour(1)})` }} />
      <div className="flex justify-between tabular-nums text-muted-foreground">
        <span>0</span>
        <span>{fmt(vMax)} m/s</span>
      </div>
    </div>
  );

  return (
    <Scene3D
      getBounds={() => sceneSize(usePipeStore.getState().system)}
      onPointerMissed={() => !usePipeStore.getState().tool && usePipeStore.getState().select(null)}
      hint="Drag to orbit · scroll to zoom · move nodes in 2D"
      overlay={legend}
    >
      <PipeScene system={system} result={result} palette={palette} vMax={vMax} />
    </Scene3D>
  );
}

function PipeScene({ system, result, palette, vMax }: { system: PipeSystem; result: PipeResult; palette: Palette; vMax: number }) {
  const selection = usePipeStore((s) => s.selection);
  const tool = usePipeStore((s) => s.tool);
  const showGradeLines = usePipeStore((s) => s.showGradeLines);
  const { S, floor } = sceneSize(system);
  const depth = tankDepth(system);
  const curves = linkCurves(system);
  const Dmax = Math.max(0.01, ...system.pipes.map((p) => p.D));
  const radius = (D: number) => (S / 170) * (0.6 + (1.4 * D) / Dmax);
  const labelH = S / 34;
  const isSel = (id: Id) => selection?.id === id || tool?.from === id;
  const pick = (kind: PipeCollection, id: Id) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const store = usePipeStore.getState();
    if (kind === "nodes") store.clickNode(id);
    else if (!store.tool) store.select({ kind, id });
  };

  return (
    <group>
      <Grid
        position={[sceneSize(system).centre.x, floor, 0]}
        args={[S * 4, S * 4]}
        cellSize={S / 20}
        sectionSize={S / 4}
        cellColor={palette.grid}
        sectionColor={palette.muted}
        fadeDistance={S * 5}
        infiniteGrid
      />

      {curves.map((l) => {
        if (l.kind === "pumps") {
          const pump = system.pumps.find((p) => p.id === l.id)!;
          const pr = result.ok ? result.pumps.find((p) => p.id === l.id) : undefined;
          return (
            <group key={l.id} onClick={pick("pumps", l.id)}>
              <Tube curve={l} radius={S / 260} color={palette.muted} />
              <Pump3D centre={toV3(l.mid)} size={S / 45} spin={pr && !pr.closed ? pump.speed : 0} color={isSel(l.id) ? palette.select : palette.ink} />
              <TextSprite
                text={`${pump.label}${pr ? (pr.closed ? " · shut" : ` · +${fmt(pr.H)} m`) : ""}`}
                color={palette.ink}
                position={[l.mid.x, l.mid.z + S / 22, 0]}
                height={labelH}
              />
            </group>
          );
        }
        const pipe = system.pipes.find((p) => p.id === l.id)!;
        const pf = result.ok ? result.pipes.find((p) => p.id === l.id) : undefined;
        const color = isSel(l.id) ? palette.select : velocityColour(pf ? pf.V / vMax : 0);
        return (
          <group key={l.id} onClick={pick("pipes", l.id)}>
            <Tube curve={l} radius={radius(pipe.D)} color={color} />
            {pf && <FlowParticles curve={l} rate={Math.sign(pf.Q) * Math.min(pf.V, 8)} radius={radius(pipe.D) * 0.55} color={palette.waterFlow} S={S} />}
            <TextSprite
              text={`${pipe.label}${pf ? ` · ${fmt(Math.abs(pf.Q) * 1000)} L/s` : ""}`}
              color={palette.ink}
              position={[l.mid.x, l.mid.z - radius(pipe.D) - labelH, 0]}
              height={labelH}
            />
          </group>
        );
      })}

      {system.nodes.map((n) => (
        <group key={n.id} onClick={pick("nodes", n.id)}>
          <Node3D node={n} depth={depth} S={S} palette={palette} selected={isSel(n.id)} />
          <TextSprite
            text={n.kind === "junction" && result.ok ? `${n.label} · H = ${fmt(result.heads[n.id])} m` : `${n.label} · z = ${fmt(n.z)} m`}
            color={palette.ink}
            position={[n.x, n.z + (n.kind === "reservoir" ? depth * 0.5 : 0) + S / 26, 0]}
            height={labelH}
          />
        </group>
      ))}

      {showGradeLines && result.ok && (
        <group position={[0, 0, -S / 30]}>
          {result.pipes.map((pf) => {
            const pipe = system.pipes.find((p) => p.id === pf.id)!;
            const [a, b] = [system.nodes.find((n) => n.id === pipe.a)!, system.nodes.find((n) => n.id === pipe.b)!];
            return (
              <group key={pf.id}>
                <Line points={[[a.x, pf.egl[0], 0], [b.x, pf.egl[1], 0]]} color={palette.series[1]} lineWidth={2} dashed dashSize={S / 60} gapSize={S / 100} />
                <Line points={[[a.x, pf.hgl[0], 0], [b.x, pf.hgl[1], 0]]} color={palette.series[0]} lineWidth={2} />
              </group>
            );
          })}
        </group>
      )}
    </group>
  );
}

function Tube({ curve, radius, color }: { curve: LinkCurve; radius: number; color: string }) {
  const path = useMemo(() => new THREE.QuadraticBezierCurve3(toV3(curve.p), toV3(curve.c), toV3(curve.q)), [curve.p, curve.c, curve.q]);
  return (
    <mesh>
      <tubeGeometry args={[path, 48, radius, 16, false]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.2} transparent opacity={0.85} />
    </mesh>
  );
}

/** Particles riding the pipe centreline; speed ∝ velocity, direction from the sign of Q. */
function FlowParticles({ curve, rate, radius, color, S }: { curve: LinkCurve; rate: number; radius: number; color: string; S: number }) {
  const path = useMemo(() => new THREE.QuadraticBezierCurve3(toV3(curve.p), toV3(curve.c), toV3(curve.q)), [curve.p, curve.c, curve.q]);
  const length = useMemo(() => path.getLength() || 1, [path]);
  const group = useRef<THREE.Group>(null);
  const phase = useRef(0);
  const count = Math.max(3, Math.min(14, Math.round((length / S) * 14)));

  useFrame((_, dt) => {
    if (!group.current || !usePipeStore.getState().animate) return;
    phase.current = (((phase.current + (rate * (S / 40) * Math.min(dt, 0.1)) / length) % 1) + 1) % 1;
    group.current.children.forEach((child, i) => child.position.copy(path.getPoint((phase.current + i / count) % 1)));
  });

  return (
    <group ref={group}>
      {Array.from({ length: count }, (_, i) => (
        <mesh key={i} position={path.getPoint(i / count)}>
          <sphereGeometry args={[radius, 10, 10]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

function Pump3D({ centre, size, spin, color }: { centre: THREE.Vector3; size: number; spin: number; color: string }) {
  const impeller = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (impeller.current && usePipeStore.getState().animate) impeller.current.rotation.z -= spin * 8 * Math.min(dt, 0.1);
  });
  return (
    <group position={centre}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[size, size, size * 0.8, 32]} />
        <meshStandardMaterial color={color} transparent opacity={0.45} />
      </mesh>
      <mesh ref={impeller} position={[0, 0, size * 0.45]}>
        <boxGeometry args={[size * 1.7, size * 0.25, size * 0.1]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

function Node3D({ node, depth, S, palette, selected }: { node: PipeNode; depth: number; S: number; palette: Palette; selected: boolean }) {
  const edge = selected ? palette.select : palette.muted;
  if (node.kind === "reservoir") {
    const w = S / 9;
    const wall = S / 300;
    const h = depth * 1.35;
    const yMid = node.z - depth + h / 2;
    return (
      <group position={[node.x, 0, 0]}>
        <mesh position={[0, node.z - depth / 2, 0]}>
          <boxGeometry args={[w, depth, w * 0.8]} />
          <meshStandardMaterial color={palette.water} transparent opacity={0.6} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[(side * w) / 2, yMid, 0]}>
            <boxGeometry args={[wall, h, w * 0.8]} />
            <meshStandardMaterial color={edge} />
          </mesh>
        ))}
        <mesh position={[0, node.z - depth, 0]}>
          <boxGeometry args={[w, wall, w * 0.8]} />
          <meshStandardMaterial color={edge} />
        </mesh>
      </group>
    );
  }
  if (node.kind === "outlet") {
    return (
      <mesh position={[node.x, node.z, 0]}>
        <sphereGeometry args={[S / 90, 16, 16]} />
        <meshStandardMaterial color={selected ? palette.select : palette.waterFlow} />
      </mesh>
    );
  }
  return (
    <mesh position={[node.x, node.z, 0]}>
      <sphereGeometry args={[S / 110, 16, 16]} />
      <meshStandardMaterial color={selected ? palette.select : palette.ink} />
    </mesh>
  );
}
