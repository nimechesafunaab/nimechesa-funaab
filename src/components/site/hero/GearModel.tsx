"use client";

import { useGLTF } from "@react-three/drei";
import { useEffect, useEffectEvent, useMemo } from "react";
import * as THREE from "three";

// Meshopt-compressed (see README); no Draco, so no decoder is fetched from a CDN.
export const GEAR_URL = "/models/helical-gear.glb";
const DIAMETER = 2.35; // world units the gear is scaled to

/** The real helical gear model: polished steel, centred, scaled, and turned so its shaft axis is local Z. */
export function GearModel({ onReady }: { onReady: () => void }) {
  const { scene } = useGLTF(GEAR_URL, false, true);
  const fit = useMemo(() => fitGear(scene), [scene]);
  const ready = useEffectEvent(onReady);
  useEffect(() => ready(), []);

  return (
    <group rotation={fit.rotation} scale={fit.scale}>
      <primitive object={scene} position={fit.offset} />
    </group>
  );
}

useGLTF.preload(GEAR_URL, false, true);

function fitGear(scene: THREE.Object3D) {
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = Array.isArray(o.material) ? o.material.map(steel) : steel(o.material);
  });
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  // A gear is wider than it is thick, so its thinnest extent is the shaft axis.
  const axis = size.x < size.y && size.x < size.z ? "x" : size.y < size.z ? "y" : "z";
  return {
    offset: box.getCenter(new THREE.Vector3()).negate(),
    rotation: new THREE.Euler(axis === "y" ? Math.PI / 2 : 0, axis === "x" ? -Math.PI / 2 : 0, 0),
    scale: DIAMETER / Math.max(size.x, size.y, size.z),
  };
}

/** Polished steel: fully metallic, roughness held to 0.25–0.4, authored maps kept. */
function steel(material: THREE.Material) {
  const m =
    material instanceof THREE.MeshStandardMaterial ? material : new THREE.MeshStandardMaterial({ color: "#c4c7cc" });
  m.metalness = 1;
  m.roughness = THREE.MathUtils.clamp(m.roughness, 0.25, 0.4);
  m.envMapIntensity = 1.35;
  return m;
}
