"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import type { HeroMotion } from "@/types/site";

const { damp, lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;
const TURNS = 1.25; // turns of the gear over the whole pinned hero
const IDLE = 0.22; // rad/s, so the gear is never quite still
export const CAMERA_FAR = 7.4;
const CAMERA_NEAR = 6.0;

/**
 * Drives the gear from scroll. First half of the pin: it turns, tilts towards the viewer and the camera
 * pushes in. Second half (the next section sliding over): it lifts up and away. All inputs are damped
 * per frame, so scroll steps and pointer moves never show as jitter.
 */
export function GearRig({
  motion,
  rpmRef,
  children,
}: {
  motion: RefObject<HeroMotion>;
  rpmRef: RefObject<HTMLSpanElement | null>;
  children: ReactNode;
}) {
  const rig = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const s = useRef({ p: 0, x: 0, y: 0, idle: 0, angle: 0, rpm: 0, sinceReadout: 0 });

  useFrame(({ camera }, dt) => {
    if (!rig.current || !spin.current) return;
    const m = motion.current;
    const k = s.current;
    k.p = damp(k.p, m.progress, 4.5, dt);
    k.x = damp(k.x, m.pointerX, 3, dt);
    k.y = damp(k.y, m.pointerY, 3, dt);
    k.idle += IDLE * dt;

    const engage = smoothstep(k.p, 0, 0.5);
    const exit = smoothstep(k.p, 0.5, 1);

    const angle = k.idle + k.p * TAU * TURNS;
    spin.current.rotation.z = -angle;
    rig.current.rotation.set(lerp(-0.62, -0.34, engage) + k.y * 0.12, lerp(0.58, 0.32, engage) + k.x * 0.18, 0);
    rig.current.position.set(exit * 0.9, exit * 2.8, 0);
    camera.position.z = lerp(CAMERA_FAR, CAMERA_NEAR, engage);

    // Shaft-speed readout in the title block: the gear's real on-screen speed, written a few times a second.
    if (dt > 0) k.rpm = damp(k.rpm, (Math.abs(angle - k.angle) / dt / TAU) * 60, 3, dt);
    k.angle = angle;
    k.sinceReadout += dt;
    if (rpmRef.current && k.sinceReadout > 0.12) {
      k.sinceReadout = 0;
      rpmRef.current.textContent = k.rpm.toFixed(1);
    }
  });

  return (
    <group ref={rig}>
      <group ref={spin}>{children}</group>
    </group>
  );
}
