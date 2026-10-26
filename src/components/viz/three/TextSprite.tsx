"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

interface Props {
  text: string;
  color: string;
  position: [number, number, number];
  height?: number; // world units
}

/** Camera-facing text drawn into a canvas texture (no DOM overlay, works offline), always on top. */
export function TextSprite({ text, color, position, height = 0.3 }: Props) {
  const { texture, aspect } = useMemo(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const px = 64;
    const font = `600 ${px}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(text).width) + 16;
    canvas.height = Math.ceil(px * 1.35);
    ctx.font = font; // resizing the canvas resets its state
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.fillText(text, 8, canvas.height / 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { texture, aspect: canvas.width / canvas.height };
  }, [text, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite position={position} scale={[height * aspect, height, 1]} raycast={() => null} renderOrder={10}>
      <spriteMaterial map={texture} transparent depthTest={false} depthWrite={false} />
    </sprite>
  );
}
