"use client";

import { useEffect, useMemo } from "react";
import { createCanvasTexture, pageFont } from "@/components/three/canvasText";
import type { Region } from "@/lib/graves/tomb";
import { CurvedRoof, paleStone } from "./Architecture";
import { useStone } from "./TombParts";

/** Stone gates in the north, glazed ones around Huế, plain red tiles in the south. */
export const GATES: Record<Region, { post: string; wall: string; roof: string; ridge: string; lift: number; tiled: boolean }> = {
  north: { post: "#aeb8ba", wall: "#b9c0bf", roof: "#98a3a6", ridge: "#828d90", lift: 0.42, tiled: false },
  central: { post: "#efe4cd", wall: "#e3d6bb", roof: "#d59a2f", ridge: "#2f7f86", lift: 0.5, tiled: true },
  south: { post: "#f3efe6", wall: "#e8e1d4", roof: "#b4472f", ridge: "#8f3524", lift: 0.08, tiled: true },
};
/** Metres that one arch spans; a wider gate has open sides. */
const WIDEST = 7;

/** The gate that carries the name of the cemetery, looking along +z. */
export default function Gate({ title, region, width = 5 }: { title: string; region: Region; width?: number }) {
  const { wood } = useStone();
  const sign = useMemo(
    () =>
      createCanvasTexture(1024, 160, (context) => {
        context.fillStyle = "#4a1c14";
        context.fillRect(0, 0, 1024, 160);
        context.strokeStyle = "#d9a441";
        context.lineWidth = 6;
        context.strokeRect(10, 10, 1004, 140);
        context.fillStyle = "#f1d08a";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.font = `700 78px ${pageFont("--font-playfair", "Georgia, serif")}`;
        context.fillText(title, 512, 84, 950);
      }),
    [title],
  );
  useEffect(() => () => sign.dispose(), [sign]);

  const look = GATES[region];
  const arch = Math.min(width, WIDEST);
  const posts = [-arch / 2, arch / 2, ...(width > WIDEST + 1 ? [-width / 2, width / 2] : [])];
  return (
    <group>
      {posts.map((x, index) => (
        <mesh key={x} position={[x, index < 2 ? 1.75 : 1.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.6, index < 2 ? 3.5 : 2.2, 0.6]} />
          <meshStandardMaterial map={paleStone()} color={look.post} roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 3.35, 0]} castShadow>
        <boxGeometry args={[arch, 0.95, 0.3]} />
        <meshStandardMaterial map={wood} roughness={0.6} />
      </mesh>
      <mesh position={[0, 3.35, 0.17]} scale={[(arch - 0.4) / 4.6, Math.min(1, (arch - 0.4) / 4.6 + 0.2), 1]}>
        <planeGeometry args={[4.6, 0.72]} />
        <meshStandardMaterial map={sign} roughness={0.5} />
      </mesh>
      <CurvedRoof width={arch + 2} depth={2} y={3.9} rise={0.75} lift={look.lift} color={look.roof} ridge={look.ridge} tiled={look.tiled} />
    </group>
  );
}
