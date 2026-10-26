"use client";

import { Grid } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { fmt, fmtParam } from "@/lib/format";
import { deflectionAt, internalForces, wAt, type BeamSolution } from "@/lib/solvers/beam";
import { sectionProps } from "@/lib/solvers/section";
import { useBeamAnalysis, useBeamStore, type BeamCollection } from "@/store/beamState";
import type { BeamSystem, Id, Support } from "@/types/beam";
import type { Section } from "@/types/section";
import { usePalette, type Palette } from "./three/palette";
import { Scene3D } from "./three/Scene3D";
import { TextSprite } from "./three/TextSprite";

// 3D presentation of the same analysis as the 2D view (not 3D FEA): the beam is extruded with
// its real cross-section, bent by the (exaggerated) elastic curve and coloured by bending stress
// σ = −M·y/I. World axes: x along the beam, y up, z across.

const COMPRESSION = new THREE.Color("#2a78d6"); // diverging pair, blue ↔ red with a grey midpoint
const TENSION = new THREE.Color("#e34948");
const NEUTRAL = new THREE.Color("#d9d9d6");

/** Section outline as (z, y) points, counter-clockwise. */
function outline(s: Section): [number, number][] {
  if (s.kind === "rect") return [[-s.b / 2, -s.h / 2], [s.b / 2, -s.h / 2], [s.b / 2, s.h / 2], [-s.b / 2, s.h / 2]];
  if (s.kind === "circle") {
    return Array.from({ length: 32 }, (_, i) => {
      const a = (2 * Math.PI * i) / 32;
      return [(s.d / 2) * Math.cos(a), (s.d / 2) * Math.sin(a)] as [number, number];
    });
  }
  const [b, h, tf, tw] = [s.b / 2, s.h / 2, s.tf, s.tw / 2];
  return [
    [-b, -h], [b, -h], [b, -h + tf], [tw, -h + tf], [tw, h - tf], [b, h - tf],
    [b, h], [-b, h], [-b, h - tf], [-tw, h - tf], [-tw, -h + tf], [-b, -h + tf],
  ];
}

const depthOf = (s: Section) => (s.kind === "circle" ? s.d : s.h);
const widthOf = (s: Section) => (s.kind === "circle" ? s.d : s.b);

// Visual scales: very slender sections are drawn deeper, and deflection is exaggerated so the
// largest value shows as L/12. Both factors are reported on screen.
function scales(sys: BeamSystem, sol: BeamSolution | null) {
  const sectionScale = Math.max(1, sys.length / 40 / depthOf(sys.section));
  const vMax = sol ? Math.abs(sol.maxDeflection.value) : 0;
  const gain = vMax > 0 ? sys.length / 12 / vMax : 0;
  return { sectionScale, gain, h: (depthOf(sys.section) * sectionScale) / 2, w: (widthOf(sys.section) * sectionScale) / 2 };
}

function beamGeometry(sys: BeamSystem, sol: BeamSolution | null, sectionScale: number, gain: number) {
  const pts = outline(sys.section).map(([z, y]) => [z * sectionScale, y * sectionScale] as [number, number]);
  const xs = sol ? sol.nodes.x : [0, sys.length];
  const lift = xs.map((x) => (sol ? deflectionAt(sol, x).v * gain : 0));
  const { I } = sectionProps(sys.section);
  const sigmaMax = sol?.sigmaMax || 1;
  const moment = xs.map((x) => (sol ? internalForces(sys, sol.reactions, x).M : 0));
  const colour = (i: number, yReal: number) => {
    const t = Math.max(-1, Math.min(1, (-moment[i] * yReal) / I / sigmaMax));
    return NEUTRAL.clone().lerp(t < 0 ? COMPRESSION : TENSION, Math.abs(t));
  };

  const position: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const vertex = (x: number, y: number, z: number, c: THREE.Color) => {
    position.push(x, y, z);
    color.push(c.r, c.g, c.b);
    return position.length / 3 - 1;
  };
  // Side walls: one strip per outline edge, so each face keeps its own normal.
  pts.forEach(([z0, y0], j) => {
    const [z1, y1] = pts[(j + 1) % pts.length];
    const first = position.length / 3;
    xs.forEach((x, i) => {
      vertex(x, y0 + lift[i], z0, colour(i, y0 / sectionScale));
      vertex(x, y1 + lift[i], z1, colour(i, y1 / sectionScale));
    });
    for (let i = 0; i + 1 < xs.length; i++) {
      const a = first + 2 * i;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  // End caps.
  const tris = THREE.ShapeUtils.triangulateShape(pts.map(([z, y]) => new THREE.Vector2(z, y)), []);
  for (const end of [0, xs.length - 1]) {
    const base = pts.map(([z, y]) => vertex(xs[end], y + lift[end], z, colour(end, y / sectionScale)));
    for (const [a, b, c] of tris) index.push(...(end === 0 ? [base[a], base[c], base[b]] : [base[a], base[b], base[c]]));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function Beam3D() {
  const system = useBeamStore((s) => s.system);
  const result = useBeamAnalysis();
  const palette = usePalette();
  const sol = result.stable ? result : null;
  const { sectionScale, gain } = scales(system, sol);

  const legend = (
    <div className="rounded-md border bg-background/85 px-2 py-1.5 text-xs backdrop-blur">
      <div className="mb-1 font-medium">Bending stress σ</div>
      <div className="h-2 w-48 rounded-sm" style={{ background: "linear-gradient(90deg, #2a78d6, #d9d9d6, #e34948)" }} />
      <div className="mt-0.5 flex justify-between tabular-nums text-muted-foreground">
        <span>−{fmt((sol?.sigmaMax ?? 0) / 1e6)} MPa</span>
        <span>0</span>
        <span>+{fmt((sol?.sigmaMax ?? 0) / 1e6)}</span>
      </div>
      <div className="flex justify-between text-muted-foreground">
        <span>compression</span>
        <span>tension</span>
      </div>
      <div className="mt-1 text-muted-foreground">
        Deflection ×{fmt(gain, 2)}
        {sectionScale > 1 && ` · section ×${fmt(sectionScale, 2)}`}
      </div>
    </div>
  );

  return (
    <Scene3D
      getBounds={() => {
        const L = useBeamStore.getState().system.length;
        return { centre: new THREE.Vector3(L / 2, 0, 0), size: L + 0.5 };
      }}
      onPointerMissed={() => useBeamStore.getState().select(null)}
      hint="Drag to orbit · scroll to zoom · edit the beam in 2D"
      overlay={legend}
    >
      <BeamScene system={system} sol={sol} palette={palette} />
    </Scene3D>
  );
}

function BeamScene({ system, sol, palette }: { system: BeamSystem; sol: BeamSolution | null; palette: Palette }) {
  const selection = useBeamStore((s) => s.selection);
  const hoverX = useBeamStore((s) => s.hoverX);
  const showReactions = useBeamStore((s) => s.showReactions);
  const L = system.length;
  const { sectionScale, gain, h, w } = scales(system, sol);
  const geometry = useMemo(() => beamGeometry(system, sol, sectionScale, gain), [system, sol, sectionScale, gain]);
  const lift = (x: number) => (sol ? deflectionAt(sol, x).v * gain : 0);
  const arrowLen = L / 9;
  const labelH = Math.max(0.2, L / 28);
  const ground = -h - L / 14;
  // Applied loads sit on the deflected top face: + down arrives from above, − leaves upward.
  const loadArrow = (x: number, len: number, down: boolean) => {
    const top = lift(x) + h;
    return { x, from: down ? top + len : top, to: down ? top : top + len };
  };
  const colorFor = (id: Id, base: string) => (selection?.id === id ? palette.select : base);
  const pick = (kind: BeamCollection | null, id?: Id) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    useBeamStore.getState().select(kind && id ? { kind, id } : null);
  };

  return (
    <group>
      <Grid
        position={[L / 2, ground, 0]}
        args={[L * 3, L * 3]}
        cellSize={L / 24}
        sectionSize={L / 6}
        cellColor={palette.grid}
        sectionColor={palette.muted}
        fadeDistance={L * 4}
        infiniteGrid
      />

      <mesh geometry={geometry} onClick={pick(null)}>
        <meshStandardMaterial vertexColors roughness={0.55} metalness={0.15} side={THREE.DoubleSide} />
      </mesh>

      {system.supports.map((s) => (
        <group key={s.id} onClick={pick("supports", s.id)}>
          <Support3D support={s} L={L} h={h} w={w} color={colorFor(s.id, palette.muted)} />
          <TextSprite text={s.label} color={palette.ink} position={[s.x, ground + labelH, w + L / 30]} height={labelH} />
        </group>
      ))}

      {system.pointLoads.map((p) => (
        <group key={p.id} onClick={pick("pointLoads", p.id)}>
          <Arrow3D {...loadArrow(p.x, arrowLen, p.P >= 0)} radius={L / 160} color={colorFor(p.id, palette.force)} />
          <TextSprite
            text={`${p.label} = ${fmtParam(p.P / 1000)} kN`}
            color={palette.ink}
            position={[p.x, lift(p.x) + h + arrowLen + labelH, 0]}
            height={labelH}
          />
        </group>
      ))}

      {system.distributed.map((d) => {
        const wMax = Math.max(Math.abs(d.w1), Math.abs(d.w2), 1);
        const n = Math.max(2, Math.round(((d.x2 - d.x1) / L) * 16));
        const xs = Array.from({ length: n + 1 }, (_, i) => d.x1 + ((d.x2 - d.x1) * i) / n);
        const len = (x: number) => (Math.abs(wAt(d, x)) / wMax) * arrowLen * 0.7;
        return (
          <group key={d.id} onClick={pick("distributed", d.id)}>
            {xs.map((x) =>
              len(x) > arrowLen * 0.05 ? (
                <Arrow3D key={x} {...loadArrow(x, len(x), wAt(d, x) >= 0)} radius={L / 320} color={colorFor(d.id, palette.force)} />
              ) : null,
            )}
            <TextSprite
              text={`${d.label} = ${d.w1 === d.w2 ? fmtParam(d.w1 / 1000) : `${fmtParam(d.w1 / 1000)} → ${fmtParam(d.w2 / 1000)}`} kN/m`}
              color={palette.ink}
              position={[(d.x1 + d.x2) / 2, Math.max(lift(d.x1), lift(d.x2)) + h + arrowLen * 0.7 + labelH, 0]}
              height={labelH}
            />
          </group>
        );
      })}

      {system.moments.map((m) => (
        <group key={m.id} onClick={pick("moments", m.id)} position={[m.x, lift(m.x), 0]}>
          <mesh rotation={[0, 0, -Math.PI / 4]}>
            <torusGeometry args={[h * 2.2 + L / 60, L / 300, 8, 32, Math.PI * 1.5]} />
            <meshStandardMaterial color={colorFor(m.id, palette.force)} />
          </mesh>
          <TextSprite
            text={`${m.label} = ${fmtParam(Math.abs(m.M) / 1000)} kN·m ${m.M >= 0 ? "↺" : "↻"}`}
            color={palette.ink}
            position={[0, h * 2.2 + L / 60 + labelH * 1.2, 0]}
            height={labelH}
          />
        </group>
      ))}

      {showReactions &&
        sol?.reactions.map((r) => {
          const s = system.supports.find((sp) => sp.id === r.supportId)!;
          if (Math.abs(r.F) < 1e-6) return null;
          return (
            <group key={r.supportId}>
              <Arrow3D
                x={s.x}
                z={w + L / 30}
                from={r.F > 0 ? ground - arrowLen * 0.8 : ground}
                to={r.F > 0 ? ground : ground - arrowLen * 0.8}
                radius={L / 200}
                color={palette.reaction}
              />
              <TextSprite
                text={`R${s.label} = ${fmt(r.F / 1000)} kN`}
                color={palette.reaction}
                position={[s.x, ground - arrowLen * 0.8 - labelH * 0.6, w + L / 30]}
                height={labelH}
              />
            </group>
          );
        })}

      {hoverX !== null && (
        <mesh position={[hoverX, lift(hoverX), 0]}>
          <boxGeometry args={[L / 400, h * 3, w * 3]} />
          <meshBasicMaterial color={palette.select} transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/** Arrow parallel to y at beam position x, from the tail height to the tip height. */
function Arrow3D({ x, z = 0, from, to, radius, color }: { x: number; z?: number; from: number; to: number; radius: number; color: string }) {
  const len = Math.abs(to - from);
  const dir = Math.sign(to - from) || -1; // +1 points up
  const headLen = Math.min(len * 0.35, radius * 8);
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, (from + to - dir * headLen) / 2, 0]}>
        <cylinderGeometry args={[radius, radius, Math.max(len - headLen, 1e-4), 10]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, to - (dir * headLen) / 2, 0]} rotation={[dir > 0 ? 0 : Math.PI, 0, 0]}>
        <coneGeometry args={[radius * 3, headLen, 16]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

function Support3D({ support, L, h, w, color }: { support: Support; L: number; h: number; w: number; color: string }) {
  const size = L / 28;
  const prism = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(-size, -size * 1.4);
    shape.lineTo(size, -size * 1.4);
    shape.closePath();
    return shape;
  }, [size]);
  const depth = 2 * w + size;

  if (support.kind === "fixed") {
    const side = support.x <= 1e-9 ? -1 : support.x >= L - 1e-9 ? 1 : 0;
    const thick = L / 50;
    return (
      <mesh position={[support.x + side * thick / 2, 0, 0]}>
        <boxGeometry args={[thick, Math.max(h * 6, L / 5), Math.max(w * 6, L / 6)]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
    );
  }
  const rollerGap = support.kind === "roller" ? size * 0.6 : 0;
  // Local y (group origin is the beam's underside): under the prism/rollers, and the ground.
  const base = -size * 1.4 - rollerGap;
  const floor = -L / 14;
  return (
    <group position={[support.x, -h, -depth / 2]}>
      <mesh>
        <extrudeGeometry args={[prism, { depth, bevelEnabled: false }]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      {support.kind === "roller" &&
        [-0.55, 0.55].map((f) => (
          <mesh key={f} position={[f * size, -size * 1.4 - rollerGap / 2, depth / 2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[rollerGap / 2, rollerGap / 2, depth, 16]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
        ))}
      <mesh position={[0, (base + floor) / 2, depth / 2]}>
        <boxGeometry args={[size * 3, Math.max(base - floor, L / 400), depth * 1.2]} />
        <meshStandardMaterial color={color} roughness={0.9} transparent opacity={0.55} />
      </mesh>
    </group>
  );
}
