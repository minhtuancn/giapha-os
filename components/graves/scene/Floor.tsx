"use client";

import { useTexture } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { RepeatWrapping } from "three";
import type { AreaDesign, FloorStyle } from "@/lib/graves/design";
import { createCanvasTexture } from "@/components/three/canvasText";
import { paving } from "./Architecture";

const USUAL: Record<FloorStyle, string> = { grass: "#ffffff", brick: "#c06a4c", tile: "#cf8f72", granite: "#d8d2c8", marble: "#efe9dd" };

/** Paving inside the fence; grass is what grows there anyway. */
export default function Floor({ design: { style, color }, width, depth }: { design: AreaDesign["floor"]; width: number; depth: number }) {
  const [granite, marble] = useTexture(["/textures/granite.webp", "/textures/marble.webp"]);
  const texture = useMemo(() => {
    const own = (style === "granite" ? granite : style === "marble" ? marble : paving(style === "brick")).clone();
    // Each picture covers two metres.
    own.wrapS = own.wrapT = RepeatWrapping;
    own.repeat.set(width / 2, depth / 2);
    own.anisotropy = 8;
    own.needsUpdate = true;
    return own;
  }, [style, granite, marble, width, depth]);
  useEffect(() => () => texture.dispose(), [texture]);
  if (style === "grass") return null;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial map={texture} color={color ?? USUAL[style]} roughness={0.85} />
    </mesh>
  );
}

/** A stone beside the gate that shows where north is. */
export function NorthStone({ facing, label, position }: { facing: number; label: string; position: [number, number, number] }) {
  const texture = useMemo(
    () =>
      createCanvasTexture(256, 256, (context) => {
        context.fillStyle = "#efe6d3";
        context.beginPath();
        context.arc(128, 128, 126, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "#8a5a2b";
        context.lineWidth = 6;
        context.stroke();
        for (const [side, ink] of [[1, "#b3261e"], [-1, "#57524f"]] as const) {
          context.fillStyle = ink;
          context.beginPath();
          context.moveTo(128, 128 - side * 66);
          context.lineTo(150, 128);
          context.lineTo(106, 128);
          context.fill();
        }
        context.fillStyle = "#b3261e";
        context.font = "700 46px sans-serif";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(label, 128, 36);
      }),
    [label],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    // The gate looks along +z; north is as far from there as the gate faces from north.
    <mesh position={position} rotation={[-Math.PI / 2, 0, ((facing + 180) * Math.PI) / 180]}>
      <circleGeometry args={[1.3, 40]} />
      <meshStandardMaterial map={texture} roughness={0.8} />
    </mesh>
  );
}
