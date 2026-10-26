"use client";

import { Grid } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { fmt, fmtParam } from "@/lib/format";
import { DYE_COLOURS, DYE_LINE, profileStations } from "@/lib/layout/flowTypes";
import { axialVelocity, meterReading, pipeLength, sectionAt, sectionStarts, solveFlowTypes, stationAt } from "@/lib/solvers/flowTypes";
import { DYE_LINE_SOURCE, dye, isAlive, MAX_PARTICLES, meterAngles, useDyeSim } from "@/store/dyeSim";
import { useFlowTypesStore } from "@/store/flowTypesState";
import type { FlowTypesSystem } from "@/types/flowTypes";
import { usePalette, type Palette } from "./three/palette";
import { Scene3D } from "./three/Scene3D";
import { TextSprite } from "./three/TextSprite";

// The same apparatus in 3D: x along the pipe, y up, z towards the viewer. As in the 2D view the
// radius is stretched (by E) so the dye can be seen; the velocity profile becomes a surface.

const ALONG_X = new THREE.Euler(0, 0, -Math.PI / 2); // turns a y-axis cylinder or lathe to lie along +x
const GLASS = "#cfe6f2";
const METAL = "#8a9099";

function frame(sys: FlowTypesSystem) {
  const L = pipeLength(sys);
  const Dmax = Math.max(...sys.sections.flatMap((s) => [s.dIn, s.dOut]));
  const E = Math.max(1, L / (7 * Dmax));
  const R = (Dmax / 2) * E; // drawn radius of the widest section
  return { L, E, R, centre: new THREE.Vector3(L * 0.45, 0, 0), size: L * 1.05 };
}

export function FlowTypes3D() {
  const system = useFlowTypesStore((s) => s.system);
  const palette = usePalette();
  const { E } = frame(system);
  return (
    <Scene3D
      getBounds={() => frame(useFlowTypesStore.getState().system)}
      onPointerMissed={() => useFlowTypesStore.getState().select(null)}
      hint={`Drag to orbit · scroll to zoom · radial scale ×${fmtParam(Math.round(E))} · edit and drag in 2D`}
    >
      <Apparatus3D system={system} palette={palette} />
    </Scene3D>
  );
}

function Apparatus3D({ system, palette }: { system: FlowTypesSystem; palette: Palette }) {
  const t = useDyeSim((s) => s.tShown);
  const selection = useFlowTypesStore((s) => s.selection);
  const showProfiles = useFlowTypesStore((s) => s.showProfiles);
  const { L, E, R } = frame(system);
  const gas = !!system.fluid.gas;
  const r0 = (system.sections[0].dIn / 2) * E;
  const bellL = Math.max(R * 1.4, 0.04 * L);
  const tank = { w: Math.max(0.15 * L, R * 4.5), h: R * 5, d: R * 5 };
  const tankX = -bellL - tank.w / 2;
  const floor = -tank.h * 0.6;
  const sol = solveFlowTypes(system, t);

  const starts = sectionStarts(system);
  const sections = system.sections.map((s, i) => ({
    s,
    x: starts[i] + s.length / 2,
    x0: starts[i],
    step: i > 0 && system.sections[i - 1].dOut !== s.dIn ? system.sections[i - 1].dOut : null, // sudden change: draw the annulus
  }));

  return (
    <group>
      <Grid position={[L / 2, floor, 0]} args={[L * 3, L * 3]} cellSize={L / 20} sectionSize={L / 4} cellColor={palette.grid} sectionColor={palette.muted} fadeDistance={L * 4} infiniteGrid />

      {/* Glass pipe with water (or air) inside */}
      {sections.map(({ s, x, step, x0: xs }) => {
        const sel = selection?.kind === "sections" && selection.id === s.id;
        return (
          <group key={s.id}>
            <mesh position={[x, 0, 0]} rotation={ALONG_X} onClick={(e) => (e.stopPropagation(), useFlowTypesStore.getState().select({ kind: "sections", id: s.id }))}>
              <cylinderGeometry args={[(s.dOut / 2) * E, (s.dIn / 2) * E, s.length, 48, 1, true]} />
              <meshPhysicalMaterial color={sel ? palette.select : GLASS} transparent opacity={sel ? 0.4 : 0.2} roughness={0.06} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
            <mesh position={[x, 0, 0]} rotation={ALONG_X} raycast={() => null}>
              <cylinderGeometry args={[(s.dOut / 2) * E * 0.985, (s.dIn / 2) * E * 0.985, s.length, 48, 1, true]} />
              <meshStandardMaterial color={gas ? "#e9eef2" : palette.water} transparent opacity={gas ? 0.05 : 0.14} side={THREE.BackSide} depthWrite={false} />
            </mesh>
            {step !== null && (
              <mesh position={[xs, 0, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
                <ringGeometry args={[Math.min(step, s.dIn) * 0.5 * E, Math.max(step, s.dIn) * 0.5 * E, 48]} />
                <meshPhysicalMaterial color={GLASS} transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Head tank (or settling chamber) and bell-mouth */}
      <mesh position={[tankX, 0, 0]} raycast={() => null}>
        <boxGeometry args={[tank.w, tank.h, tank.d]} />
        <meshPhysicalMaterial color={GLASS} transparent opacity={0.12} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <TankEdges position={[tankX, 0, 0]} size={[tank.w, tank.h, tank.d]} color={palette.muted} />
      {!gas && (
        <mesh position={[tankX, -tank.h * 0.07, 0]} raycast={() => null}>
          <boxGeometry args={[tank.w * 0.99, tank.h * 0.86, tank.d * 0.99]} />
          <meshStandardMaterial color={palette.water} transparent opacity={0.28} depthWrite={false} />
        </mesh>
      )}
      <Bell r0={r0} rf={Math.min(r0 * 2.6, tank.h * 0.4)} length={bellL} />

      {/* Valve at the outlet */}
      <group position={[L + R * 1.2, 0, 0]}>
        <mesh rotation={ALONG_X}>
          <cylinderGeometry args={[R * 0.55, R * 0.55, R * 1.6, 24]} />
          <meshStandardMaterial color={METAL} metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, R * 1.3, 0]}>
          <cylinderGeometry args={[R * 0.08, R * 0.08, R * 1.6, 8]} />
          <meshStandardMaterial color={METAL} />
        </mesh>
        <mesh position={[0, R * 2.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[R * 0.6, R * 0.09, 10, 32]} />
          <meshStandardMaterial color="#c0392b" />
        </mesh>
      </group>

      {/* Stands */}
      {[0.22, 0.5, 0.78].map((f) => {
        const y0 = -(sectionAt(system, f * L).D / 2) * E;
        return (
          <mesh key={f} position={[f * L, (y0 + floor) / 2, 0]}>
            <cylinderGeometry args={[R * 0.06, R * 0.06, y0 - floor, 8]} />
            <meshStandardMaterial color={METAL} />
          </mesh>
        );
      })}

      {/* Dye needles */}
      {system.injectors.map((n, i) => {
        const y = n.r * (sectionAt(system, n.x).D / 2) * E;
        const atInlet = n.x < 0.02 * L; // fed down through the tank, like Reynolds' own apparatus
        const top = atInlet ? tank.h / 2 : R * 2.2;
        const xTip = atInlet ? 0 : n.x;
        const xRod = atInlet ? -bellL - tank.w * (0.15 + 0.08 * (i % 4)) : xTip - R * 0.5;
        return (
          <group key={n.id}>
            <mesh position={[xRod, (top + y) / 2, 0]}>
              <cylinderGeometry args={[R * 0.025, R * 0.025, top - y, 6]} />
              <meshStandardMaterial color={METAL} metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[(xRod + xTip) / 2, y, 0]} rotation={ALONG_X}>
              <cylinderGeometry args={[R * 0.025, R * 0.025, xTip - xRod, 6]} />
              <meshStandardMaterial color={DYE_COLOURS[i % DYE_COLOURS.length]} />
            </mesh>
          </group>
        );
      })}

      <Dye E={E} size={R * 0.22} />
      {sol.ok && showProfiles && <Profiles3D system={system} t={t} E={E} L={L} colour={palette.series[0]} />}

      {sol.ok &&
        system.meters.map((m, i) => {
          const reading = meterReading(system, m, t);
          const Rm = (sectionAt(system, reading.x).D / 2) * E;
          const labelY = (m.r >= 0 ? 1 : -1) * (Rm + R * 0.45) - reading.r * E; // just outside the wall
          return (
            <group key={m.id} position={[reading.x, reading.r * E, 0]}>
              <Wheel id={m.id} size={Rm * 0.24} selected={selection?.kind === "meters" && selection.id === m.id} palette={palette} />
              <TextSprite
                text={`${i + 1}: ${reading.irrotational ? "ω = 0" : `ω = ${fmt(reading.rotation)} rad/s`}`}
                color={palette.ink}
                position={[0, labelY, 0]}
                height={R * 0.32}
              />
            </group>
          );
        })}
    </group>
  );
}

function TankEdges({ position, size, color }: { position: [number, number, number]; size: [number, number, number]; color: string }) {
  const [w, h, d] = size;
  const geometry = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), [w, h, d]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments position={position} geometry={geometry}>
      <lineBasicMaterial color={color} />
    </lineSegments>
  );
}

function Bell({ r0, rf, length }: { r0: number; rf: number; length: number }) {
  const points = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const f = i / 23;
        return new THREE.Vector2(r0 + (rf - r0) * (1 - f) ** 2.2, f * length); // flares out towards the tank
      }),
    [r0, rf, length],
  );
  return (
    <mesh position={[-length, 0, 0]} rotation={ALONG_X} raycast={() => null}>
      <latheGeometry args={[points, 48]} />
      <meshPhysicalMaterial color={GLASS} transparent opacity={0.25} roughness={0.06} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}

/** The dye particles, copied from the simulation buffers every frame. */
function Dye({ E, size }: { E: number; size: number }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3));
    return g;
  }, []);
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.6)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  const colours = useMemo(() => [...DYE_COLOURS.map((c) => new THREE.Color(c)), new THREE.Color(DYE_LINE)], []);
  const points = useRef<THREE.Points>(null);
  useEffect(() => () => (geometry.dispose(), texture.dispose()), [geometry, texture]);

  useFrame(() => {
    if (!points.current) return;
    const { position, color } = points.current.geometry.attributes;
    const pos = position.array as Float32Array;
    const col = color.array as Float32Array;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const j = 3 * i;
      if (!isAlive(i)) {
        pos[j + 1] = 1e6; // parked out of sight
        continue;
      }
      [pos[j], pos[j + 1], pos[j + 2]] = [dye.x[i], dye.y[i] * E, dye.z[i] * E];
      const c = dye.src[i] === DYE_LINE_SOURCE ? colours[colours.length - 1] : colours[dye.src[i] % DYE_COLOURS.length];
      [col[j], col[j + 1], col[j + 2]] = [c.r, c.g, c.b];
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
  });

  return (
    <points ref={points} geometry={geometry} frustumCulled={false} renderOrder={2}>
      <pointsMaterial size={size} map={texture} vertexColors transparent opacity={0.85} depthWrite={false} sizeAttenuation />
    </points>
  );
}

/** Velocity profiles as surfaces of revolution: a paraboloid for laminar flow, blunt for turbulent. */
function Profiles3D({ system, t, E, L, colour }: { system: FlowTypesSystem; t: number; E: number; L: number; colour: string }) {
  const xs = profileStations(system);
  const stations = xs.map((x) => stationAt(system, x, t));
  const peak = Math.max(1e-9, ...stations.map((s) => s.Uc));
  const scale = (0.13 * L) / peak;
  return (
    <group>
      {stations.map((st, j) => {
        const points = Array.from({ length: 25 }, (_, i) => {
          const r = (i / 24) * st.R;
          return new THREE.Vector2(r * E, axialVelocity(st, r) * scale);
        }).reverse(); // from the wall (u = 0) to the axis, so the lathe faces outwards
        return (
          <group key={j} position={[xs[j], 0, 0]} rotation={ALONG_X}>
            <mesh raycast={() => null}>
              <latheGeometry args={[points, 40]} />
              <meshStandardMaterial color={colour} transparent opacity={0.2} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
            <mesh raycast={() => null}>
              <torusGeometry args={[st.R * E, st.R * E * 0.015, 6, 48]} />
              <meshBasicMaterial color={colour} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Wheel({ id, size, selected, palette }: { id: string; size: number; selected: boolean; palette: Palette }) {
  const rotor = useRef<THREE.Group>(null);
  useFrame(() => {
    if (rotor.current) rotor.current.rotation.z = meterAngles.get(id) ?? 0;
  });
  return (
    <group onClick={(e) => (e.stopPropagation(), useFlowTypesStore.getState().select({ kind: "meters", id }))}>
      <group ref={rotor}>
        {[0, 1].map((b) => (
          <mesh key={b} rotation={[0, 0, (b * Math.PI) / 2]}>
            <boxGeometry args={[size * 2, size * 0.18, size * 0.5]} />
            <meshStandardMaterial color={selected ? palette.select : "#2b3640"} />
          </mesh>
        ))}
        <mesh position={[size * 0.75, 0, 0]}>
          <boxGeometry args={[size * 0.5, size * 0.22, size * 0.55]} />
          <meshStandardMaterial color="#d03b3b" />
        </mesh>
      </group>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[size * 0.06, size * 0.06, size * 1.2, 8]} />
        <meshStandardMaterial color={METAL} />
      </mesh>
    </group>
  );
}
