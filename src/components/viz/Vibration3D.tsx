"use client";

import { Grid } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { fmtParam } from "@/lib/format";
import { anchorShapes, linkShapes, MASS_SIZE, nodeCentres, type LinkShape } from "@/lib/layout/vibration";
import { useVibrationSim } from "@/store/vibrationSim";
import { useVibrationStore } from "@/store/vibrationState";
import type { Id, VibrationSystem } from "@/types/vibration";
import { usePalette, type Palette } from "./three/palette";
import { Scene3D } from "./three/Scene3D";
import { TextSprite } from "./three/TextSprite";

// 3D presentation of the same system and simulation as the 2D view (not 3D FEA).
// Layout (x, y) maps to world (x, −y, 0); all motion happens along world X.

const X_AXIS = new THREE.Vector3(1, 0, 0);
const dir = new THREE.Vector3();

/** Puts a group's origin at p with its local +X pointing at q; returns the length. */
function alignAlong(obj: THREE.Object3D, p: { x: number; y: number }, q: { x: number; y: number }) {
  dir.set(q.x - p.x, -(q.y - p.y), 0);
  const L = dir.length() || 1e-6;
  obj.position.set(p.x, -p.y, 0);
  obj.quaternion.setFromUnitVectors(X_AXIS, dir.divideScalar(L));
  return L;
}

function sceneBounds(sys: VibrationSystem) {
  const pts = [...sys.masses, ...sys.anchors].map((n) => n.pos);
  if (pts.length === 0) return { centre: new THREE.Vector3(0, 0, 0), size: 8, floor: -1 };
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const centre = new THREE.Vector3((Math.min(...xs) + Math.max(...xs)) / 2, -(Math.min(...ys) + Math.max(...ys)) / 2, 0);
  const size = Math.max(8, Math.max(...xs) - Math.min(...xs) + 3, Math.max(...ys) - Math.min(...ys) + 3);
  return { centre, size, floor: -Math.max(...ys) - MASS_SIZE / 2 - 0.4 };
}

export function Vibration3D() {
  const palette = usePalette();
  return (
    <Scene3D
      getBounds={() => sceneBounds(useVibrationStore.getState().system)}
      onPointerMissed={() => !useVibrationStore.getState().tool && useVibrationStore.getState().select(null)}
      hint="Drag to orbit · scroll to zoom · edit layout in 2D"
    >
      <Scene palette={palette} />
    </Scene3D>
  );
}

function Scene({ palette }: { palette: Palette }) {
  const system = useVibrationStore((s) => s.system);
  const selection = useVibrationStore((s) => s.selection);
  const tool = useVibrationStore((s) => s.tool);
  const objects = useRef(new Map<string, THREE.Object3D>());
  const register = (key: string) => (obj: THREE.Object3D | null) => {
    if (obj) objects.current.set(key, obj);
    else objects.current.delete(key);
  };

  // Rest geometry decides lane offsets, wall sizes and component proportions.
  const rest = linkShapes(system, nodeCentres(system, [], 0));
  const anchors = anchorShapes(system, rest);
  const { floor } = sceneBounds(system);

  // One frame loop moves everything from the shared simulation state.
  useFrame(() => {
    const { system: sys, displayGain, playback } = useVibrationStore.getState();
    const { display, state } = useVibrationSim.getState();
    const centres = nodeCentres(sys, display, displayGain);
    for (const m of sys.masses) {
      const c = centres.get(m.id)!;
      objects.current.get(`mass:${m.id}`)?.position.set(c.x, -c.y, 0);
    }
    for (const l of linkShapes(sys, centres)) {
      const obj = objects.current.get(`link:${l.id}`);
      if (!obj) continue;
      const L = alignAlong(obj, l.p, l.q);
      if (l.kind === "springs") obj.scale.x = L / l.restLength;
      else obj.getObjectByName("rod")?.position.setX(L - 0.55 * l.restLength);
    }
    for (const f of sys.forces) {
      const obj = objects.current.get(`force:${f.id}`);
      const c = centres.get(f.massId);
      if (!obj || !c) continue;
      obj.position.set(c.x, -c.y + MASS_SIZE / 2 + 0.8, 0);
      const phase = playback.kind === "response" && state.t > 0 ? Math.sin(f.omega * state.t) : 1;
      const ratio = Math.sign(f.F0) * phase;
      obj.scale.x = Math.abs(ratio) < 1e-3 ? 1e-3 : ratio;
    }
  });

  const onNode = (e: ThreeEvent<MouseEvent>, id: Id) => {
    e.stopPropagation();
    useVibrationStore.getState().clickNode(id);
  };
  const onPart = (e: ThreeEvent<MouseEvent>, kind: "springs" | "dampers" | "forces", id: Id) => {
    e.stopPropagation();
    if (!useVibrationStore.getState().tool) useVibrationStore.getState().select({ kind, id });
  };
  const highlighted = (id: Id) => selection?.id === id || tool?.from === id;

  return (
    <group>
      <Grid
        position={[0, floor, 0]}
        args={[40, 40]}
        cellSize={0.5}
        sectionSize={2}
        cellColor={palette.grid}
        sectionColor={palette.muted}
        fadeDistance={40}
        infiniteGrid
      />

      {system.masses.map((m, i) => (
        <group key={m.id} ref={register(`mass:${m.id}`)} onClick={(e) => onNode(e, m.id)}>
          <mesh>
            <boxGeometry args={[MASS_SIZE, MASS_SIZE, MASS_SIZE]} />
            <meshStandardMaterial
              color={palette.series[i % 8]}
              emissive={highlighted(m.id) ? palette.select : "#000000"}
              emissiveIntensity={highlighted(m.id) ? 0.45 : 0}
              roughness={0.45}
              metalness={0.1}
            />
          </mesh>
          <TextSprite text={`${m.label} = ${fmtParam(m.m)} kg`} color={palette.ink} position={[0, MASS_SIZE / 2 + 0.3, 0]} />
        </group>
      ))}

      {anchors.map((a) => (
        <mesh
          key={a.id}
          position={[a.pos.x - a.facing * 0.12, -(a.top + a.bottom) / 2, 0]}
          onClick={(e) => onNode(e, a.id)}
        >
          <boxGeometry args={[0.24, a.bottom - a.top, 1.4]} />
          <meshStandardMaterial
            color={palette.muted}
            emissive={highlighted(a.id) ? palette.select : "#000000"}
            emissiveIntensity={highlighted(a.id) ? 0.5 : 0}
            roughness={0.8}
          />
        </mesh>
      ))}

      {rest.map((l) =>
        l.kind === "springs" ? (
          <group key={l.id} ref={register(`link:${l.id}`)} onClick={(e) => onPart(e, "springs", l.id)}>
            <Spring3D link={l} color={highlighted(l.id) ? palette.select : palette.ink} />
          </group>
        ) : (
          <group key={l.id} ref={register(`link:${l.id}`)} onClick={(e) => onPart(e, "dampers", l.id)}>
            <Damper3D link={l} color={highlighted(l.id) ? palette.select : palette.ink} />
          </group>
        ),
      )}

      {rest.map((l) => (
        <TextSprite
          key={`label:${l.id}`}
          text={`${l.label} = ${fmtParam(l.value)} ${l.kind === "springs" ? "N/m" : "N·s/m"}`}
          color={palette.ink}
          position={[(l.p.x + l.q.x) / 2, -(l.p.y + l.q.y) / 2 + (l.lane <= 0 ? 0.5 : -0.5), 0]}
        />
      ))}

      {system.forces.map((f) => (
        <group key={f.id} ref={register(`force:${f.id}`)} onClick={(e) => onPart(e, "forces", f.id)}>
          <mesh position={[0.4, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <cylinderGeometry args={[0.05, 0.05, 0.8, 12]} />
            <meshStandardMaterial color={highlighted(f.id) ? palette.select : palette.force} />
          </mesh>
          <mesh position={[0.9, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.13, 0.25, 16]} />
            <meshStandardMaterial color={highlighted(f.id) ? palette.select : palette.force} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Helix along +X from 0 to `length`; the radius tapers to zero at both ends. */
class Helix extends THREE.Curve<THREE.Vector3> {
  length: number;
  radius: number;
  coils: number;
  constructor(length: number, radius: number, coils: number) {
    super();
    this.length = length;
    this.radius = radius;
    this.coils = coils;
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const taper = Math.min(1, Math.min(t, 1 - t) / 0.1);
    const a = 2 * Math.PI * this.coils * t;
    return target.set(t * this.length, this.radius * taper * Math.cos(a), this.radius * taper * Math.sin(a));
  }
}

// Built at rest length; the frame loop stretches it along X by L / restLength.
function Spring3D({ link, color }: { link: LinkShape; color: string }) {
  const curve = useMemo(() => new Helix(link.restLength, 0.17, 7), [link.restLength]);
  return (
    <>
      <mesh>
        <tubeGeometry args={[curve, 220, 0.03, 8, false]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.6} />
      </mesh>
    </>
  );
}

// Cylinder fixed to end p, piston rod ("rod" group) moved by the frame loop with end q.
function Damper3D({ link, color }: { link: LinkShape; color: string }) {
  const R = link.restLength;
  const start = 0.15 * R;
  const end = 0.65 * R;
  return (
    <>
      <mesh position={[start / 2, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, start, 10]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[(start + end) / 2, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.15, 0.15, end - start, 24, 1, true]} />
        <meshStandardMaterial color={color} transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
      <group name="rod" position={[R - 0.55 * R, 0, 0]}>
        <mesh rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.13, 0.13, 0.05, 24]} />
          <meshStandardMaterial color={color} metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[(0.55 * R) / 2, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 0.55 * R, 10]} />
          <meshStandardMaterial color={color} metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
    </>
  );
}
