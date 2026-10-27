"use client";

import { ContactShadows, Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { GearModel } from "@/components/site/hero/GearModel";
import { CAMERA_FAR, GearRig } from "@/components/site/hero/GearRig";
import type { HeroMotion } from "@/types/site";

interface Props {
  motion: RefObject<HeroMotion>;
  rpmRef: RefObject<HTMLSpanElement | null>;
  active: boolean; // false once the hero is scrolled away: stop rendering
  onReady: () => void;
  onFallback: () => void; // frame rate stayed low even at DPR 1
}

// Consecutive low-fps samples (~2.5 s each) at DPR 1 before swapping to the still: about 7.5 s.
const SLOW_SAMPLES_AT_FLOOR = 3;

/** Live hero canvas. Loaded lazily (client only) by GearStage. */
export default function GearCanvas({ motion, rpmRef, active, onReady, onFallback }: Props) {
  const maxDpr = Math.min(window.devicePixelRatio, 2);
  const [dpr, setDpr] = useState(Math.min(1.5, maxDpr));
  const slowAtFloor = useRef(0);

  return (
    <Canvas
      className="pointer-events-none"
      dpr={dpr}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0, CAMERA_FAR], fov: 28, near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.95;
      }}
    >
      {/* Dynamic DPR: step between 1 and the device ratio with the measured frame rate. Give up on the live
          gear only if the frame rate is still low with DPR already at 1 (drei's `flipflops` counts every
          step, up or down, so a fast machine stepping up would trip it). */}
      <PerformanceMonitor
        onIncline={() => {
          slowAtFloor.current = 0;
        }}
        onDecline={({ factor }) => {
          // factor steps by 0.1 in floating point, so "at the floor" is a small epsilon, not exactly 0.
          if (factor < 0.05 && ++slowAtFloor.current >= SLOW_SAMPLES_AT_FLOOR) onFallback();
        }}
        onChange={({ factor }) => setDpr(Math.min(maxDpr, Math.round((1 + factor) * 4) / 4))}
      />
      <Suspense fallback={null}>
        <GearRig motion={motion} rpmRef={rpmRef}>
          <GearModel onReady={onReady} />
        </GearRig>
        <ContactShadows position={[0, -1.75, 0]} scale={7} blur={2.8} far={4} opacity={0.38} resolution={256} color="#1a1410" />
        <Studio />
      </Suspense>
    </Canvas>
  );
}

// Poly Haven "Studio Small 03" by Greg Zaal, CC0, 1K. Self-hosted: drei's presets load from a third-party CDN.
const STUDIO_HDRI = "/hdri/studio_small_03_1k.hdr";

/**
 * Reflection environment: the studio HDRI, brightened with two large softboxes so the steel reads light
 * against the white page, and a warm tangerine kicker. Rendered once into a cube map.
 */
function Studio() {
  return (
    <Environment files={STUDIO_HDRI} resolution={256} frames={1}>
      <Lightformer form="rect" intensity={2.2} position={[0, 4, 3]} rotation-x={Math.PI / 2.6} scale={[10, 4, 1]} />
      <Lightformer form="rect" intensity={1.2} position={[-5, 0.5, 3]} rotation-y={Math.PI / 2.4} scale={[6, 5, 1]} />
      <Lightformer form="ring" color="#ff8427" intensity={2} position={[3, -2, -5]} scale={4} />
    </Environment>
  );
}
