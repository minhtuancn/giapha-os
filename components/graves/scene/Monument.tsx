"use client";

import { Instance, Instances } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { ExtrudeGeometry, Shape } from "three";
import { createCanvasTexture, pageFont } from "@/components/three/canvasText";
import type { CemeteryLayout } from "@/lib/graves/cemetery";
import { MONUMENT } from "@/lib/graves/tomb";
import { Block } from "./Architecture";
import Incense from "./Incense";
import { starPoints } from "./TombParts";

function starGeometry(radius: number) {
  const shape = new Shape();
  for (const [index, [x, y]] of starPoints(radius).entries()) {
    if (index) shape.lineTo(x, -y);
    else shape.moveTo(x, -y);
  }
  shape.closePath();
  return new ExtrudeGeometry(shape, { depth: radius * 0.18, bevelEnabled: true, bevelSize: radius * 0.04, bevelThickness: radius * 0.05, bevelSegments: 2 });
}

const STAR = starGeometry(1);
const STONE = "#ddd8cd";

/** What stands at the head of a martyrs' cemetery: the star, the words of the country, a bowl of incense. */
export function Monument({ z, night }: { z: number; night: boolean }) {
  const words = useMemo(
    () =>
      createCanvasTexture(220, 1100, (context) => {
        context.fillStyle = "#a3231c";
        context.fillRect(0, 0, 220, 1100);
        context.fillStyle = "#ffd447";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.font = `700 84px ${pageFont("--font-playfair", "Georgia, serif")}`;
        const parts = MONUMENT.split(" ");
        parts.forEach((word, index) => context.fillText(word, 110, ((index + 0.5) / parts.length) * 1100, 200));
      }),
    [],
  );
  useEffect(() => () => words.dispose(), [words]);
  return (
    <group position={[0, 0, z]}>
      {[[9, 0.25, 6.4], [7, 0.25, 4.8], [5, 0.25, 3.4]].map(([width, height, depth], step) => (
        <Block key={step} size={[width, height, depth]} at={[0, step * 0.25 + 0.125, 0]} color={STONE} />
      ))}
      <Block size={[2.6, 1, 1.6]} at={[0, 1.25, -0.5]} color={STONE} />
      <Block size={[1.5, 6.4, 0.9]} at={[0, 4.95, -0.5]} color={STONE} />
      {[-1, 1].map((side) => (
        <Block key={side} size={[0.45, 4.9, 0.7]} at={[side * 1.05, 4.2, -0.55]} color="#c9c2b4" />
      ))}
      <mesh position={[0, 4.65, -0.04]}>
        <planeGeometry args={[0.94, 4.7]} />
        <meshStandardMaterial map={words} emissive="#ffffff" emissiveMap={words} emissiveIntensity={night ? 0.5 : 0.15} roughness={0.5} />
      </mesh>
      <mesh geometry={STAR} position={[0, 8.95, -0.55]} scale={0.85} castShadow>
        <meshStandardMaterial color="#ffcd2e" emissive="#ffb300" emissiveIntensity={night ? 0.6 : 0.15} metalness={0.4} roughness={0.35} />
      </mesh>
      <group position={[0, 0.75, 1.1]} scale={2}>
        <Incense burning night={night} />
      </group>
    </group>
  );
}

/** Graves of other martyrs: the same stone with a star, nothing else is known of them. */
export function StarStones({ places }: { places: CemeteryLayout["strangers"] }) {
  const parts = [
    { key: "base", size: [1.5, 0.4, 2.4], y: 0.2, dz: 0, color: "#d9d6cf" },
    { key: "stone", size: [0.95, 1.1, 0.16], y: 0.95, dz: -1.1, color: "#3d3a39" },
  ] as const;
  return (
    <>
      {parts.map(({ key, size, y, dz, color }) => (
        <Instances key={key} limit={places.length} castShadow receiveShadow>
          <boxGeometry args={[...size]} />
          <meshStandardMaterial color={color} roughness={0.8} />
          {places.map(({ x, z }) => (
            <Instance key={`${x} ${z}`} position={[x, y, z + dz]} />
          ))}
        </Instances>
      ))}
      <Instances limit={places.length} geometry={STAR}>
        <meshStandardMaterial color="#ffcd2e" roughness={0.4} />
        {places.map(({ x, z }) => (
          <Instance key={`${x} ${z}`} position={[x, 1.12, z - 1.02]} scale={0.2} />
        ))}
      </Instances>
    </>
  );
}
