"use client";

import { Instance, Instances } from "@react-three/drei";
import type { AreaDesign } from "@/lib/graves/design";
import { paleStone } from "./Architecture";

const USUAL: Record<AreaDesign["fence"]["style"], string> = { none: "", wall: "", balustrade: "#b9c1c2", hedge: "#4f7f3f" };
/** Metres between two posts of a railing. */
const POST = 1.6;

interface Run {
  x: number;
  z: number;
  length: number;
  turned: boolean;
}

/** Around the area, open in front. `wall` is the colour of the region. */
export default function Fence({ design, width, depth, opening, wall }: { design: AreaDesign["fence"]; width: number; depth: number; opening: number; wall: string }) {
  const { style, height } = design;
  if (style === "none") return null;
  const color = design.color ?? (USUAL[style] || wall);
  const side = (width - opening) / 2;
  const runs: Run[] = [
    { x: 0, z: -depth / 2, length: width, turned: false },
    { x: -width / 2, z: 0, length: depth, turned: true },
    { x: width / 2, z: 0, length: depth, turned: true },
    { x: -(opening + side) / 2, z: depth / 2, length: side, turned: false },
    { x: (opening + side) / 2, z: depth / 2, length: side, turned: false },
  ];
  const bar = (tall: number, thick: number, y: number) =>
    runs.map(({ x, z, length, turned }) => (
      <mesh key={`${x} ${z} ${y}`} position={[x, y, z]} castShadow receiveShadow>
        <boxGeometry args={turned ? [thick, tall, length] : [length, tall, thick]} />
        <meshStandardMaterial map={style === "balustrade" ? paleStone() : null} color={color} roughness={0.95} />
      </mesh>
    ));
  if (style === "wall") return <>{bar(height, 0.3, height / 2)}</>;
  if (style === "hedge") return <>{bar(height, 0.55, height / 2)}</>;

  const posts = runs.flatMap(({ x, z, length, turned }) => {
    const count = Math.max(1, Math.round(length / POST));
    return Array.from({ length: count + 1 }, (_, index) => {
      const along = (index / count - 0.5) * length;
      return turned ? [x, z + along] : [x + along, z];
    });
  });
  return (
    <>
      {bar(0.07, 0.14, height - 0.035)}
      {bar(0.08, 0.14, 0.06)}
      {bar(height * 0.45, 0.06, height * 0.42)}
      <Instances limit={posts.length} castShadow>
        <boxGeometry args={[0.18, height + 0.08, 0.18]} />
        <meshStandardMaterial map={paleStone()} color={color} roughness={0.7} />
        {posts.map(([x, z]) => (
          <Instance key={`${x} ${z}`} position={[x, (height + 0.08) / 2, z]} />
        ))}
      </Instances>
      <Instances limit={posts.length} castShadow>
        <sphereGeometry args={[0.1, 12, 8]} />
        <meshStandardMaterial color={color} roughness={0.6} />
        {posts.map(([x, z]) => (
          <Instance key={`${x} ${z}`} position={[x, height + 0.15, z]} />
        ))}
      </Instances>
    </>
  );
}
