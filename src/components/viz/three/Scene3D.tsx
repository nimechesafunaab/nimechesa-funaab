"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useEffectEvent, useState, type ComponentRef, type ReactNode } from "react";
import * as THREE from "three";

type CameraPreset = "front" | "iso" | "top";
export interface Bounds {
  centre: THREE.Vector3;
  size: number; // rough width of the scene, world units
}

interface Props {
  getBounds: () => Bounds; // read when a camera preset is applied
  onPointerMissed?: () => void;
  hint: string;
  overlay?: ReactNode; // e.g. a colour legend, drawn bottom-right
  children: ReactNode;
}

/** Shared 3D frame: canvas, lights, orbit controls, camera presets and reset. */
export function Scene3D({ getBounds, onPointerMissed, hint, overlay, children }: Props) {
  const [camera, setCamera] = useState<{ preset: CameraPreset; n: number }>({ preset: "iso", n: 0 });
  const go = (preset: CameraPreset) => setCamera((c) => ({ preset, n: c.n + 1 }));
  const button = "rounded-md border bg-background/80 px-2 py-1 text-xs font-medium backdrop-blur hover:bg-muted";

  return (
    <div className="relative h-full w-full" style={{ background: "var(--viz-surface)" }}>
      <Canvas dpr={[1, 2]} camera={{ fov: 40, near: 0.05, far: 500, position: [8, 6, 12] }} onPointerMissed={onPointerMissed}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[6, 10, 8]} intensity={1.6} />
        <directionalLight position={[-6, 4, -4]} intensity={0.4} />
        {children}
        <CameraRig request={camera} getBounds={getBounds} />
      </Canvas>
      <div className="absolute top-2 right-2 flex gap-1">
        {(["front", "iso", "top"] as const).map((p) => (
          <button key={p} onClick={() => go(p)} className={`${button} capitalize`}>
            {p}
          </button>
        ))}
        <button onClick={() => go("iso")} className={button} title="Reset camera">
          Reset
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-2 left-2 text-xs text-muted-foreground">{hint}</p>
      {overlay && <div className="absolute right-2 bottom-2">{overlay}</div>}
    </div>
  );
}

function CameraRig({ request, getBounds }: { request: { preset: CameraPreset; n: number }; getBounds: () => Bounds }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as ComponentRef<typeof OrbitControls> | null;
  const readBounds = useEffectEvent(getBounds);

  // Move the camera only when a preset is requested, so the lecturer's own orbit is kept.
  useEffect(() => {
    const { centre, size } = readBounds();
    const d = size * 0.8;
    const offset = {
      front: new THREE.Vector3(0, 0, d * 1.35),
      iso: new THREE.Vector3(d * 0.55, d * 0.5, d * 1.05),
      top: new THREE.Vector3(0, d * 1.4, 0.001),
    }[request.preset];
    camera.position.copy(centre).add(offset);
    camera.lookAt(centre);
    controls?.target.copy(centre);
    controls?.update();
  }, [request, camera, controls]);

  return <OrbitControls makeDefault enableDamping />;
}
