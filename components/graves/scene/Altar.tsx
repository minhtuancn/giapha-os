"use client";

import { useEffect, useMemo } from "react";
import { createCanvasTexture, pageFont, wrapText } from "@/components/three/canvasText";
import { altarHeight, type AreaDesign } from "@/lib/graves/design";
import { Block, Columns, CurvedRoof, paleStone, Screen } from "./Architecture";
import Incense from "./Incense";
import { useStone } from "./TombParts";

const PALE = "#e2dbcf";
/** Top of the offering table in front of a stone, in metres. */
const TABLE = 0.89;

/** Whether gold letters can be read on it, or dark red ones are needed. */
function isDark(color: string) {
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
  return red * 0.3 + green * 0.59 + blue * 0.11 < 120;
}

type Words = Pick<AreaDesign["altar"], "heading" | "left" | "right">;

/** The words of the family: a heading between two parallel sentences, each written downwards. */
function Carving({ words: { heading, left, right }, width, height, color, position }: { words: Words; width: number; height: number; color: string; position: [number, number, number] }) {
  const texture = useMemo(
    () =>
      createCanvasTexture(1024, Math.round((1024 * height) / width), (context) => {
        const tall = context.canvas.height;
        const serif = pageFont("--font-playfair", "Georgia, serif");
        context.fillStyle = context.strokeStyle = isDark(color) ? "#f1d08a" : "#8a2a1c";
        context.textAlign = "center";
        context.textBaseline = "middle";
        const sides = [[left, 82], [right, 942]].filter(([line]) => line) as Array<[string, number]>;
        for (const [line, x] of sides) {
          const parts = line.split(" ");
          const step = Math.min(84, (tall - 40) / parts.length);
          context.font = `700 ${Math.round(Math.min(46, step * 0.8))}px ${serif}`;
          parts.forEach((part, index) => context.fillText(part, x, tall / 2 + (index - (parts.length - 1) / 2) * step, 150));
        }
        const room = sides.length ? 660 : 960;
        const size = Math.min(110, tall * 0.4);
        context.font = `700 ${Math.round(size)}px ${serif}`;
        const lines = wrapText(context, heading, room, 3);
        const step = Math.min(size * 1.2, (tall - 30) / Math.max(1, lines.length));
        lines.forEach((line, index) => context.fillText(line, 512, tall / 2 + (index - (lines.length - 1) / 2) * step, room));
      }),
    [heading, left, right, width, height, color],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  if (!heading && !left && !right) return null;
  return (
    <mesh position={position}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial map={texture} transparent roughness={0.5} />
    </mesh>
  );
}

function OfferingTable({ width, top, color, burning, night }: { width: number; top: number; color: string; burning: boolean; night: boolean }) {
  return (
    <>
      {[-0.37, 0.37].map((side) => (
        <Block key={side} size={[0.24, top - 0.3, 0.7]} at={[side * width, (top + 0.02) / 2, 0]} color={color} />
      ))}
      <Block size={[width, 0.14, 0.95]} at={[0, top - 0.07, 0]} color={color} roughness={0.45} />
      <group position={[0, top, 0]} scale={1.3}>
        <Incense burning={burning} night={night} />
      </group>
      {[-0.35, 0.35].map((side) => (
        <mesh key={side} position={[side * width, top + 0.14, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.07, 0.28, 16]} />
          <meshStandardMaterial color="#a8322a" roughness={0.6} />
        </mesh>
      ))}
    </>
  );
}

/** Where the whole family lights incense, in the shape they chose. */
export default function Altar({ z, design, burning, night }: { z: number; design: AreaDesign["altar"]; burning: boolean; night: boolean }) {
  const { marble } = useStone();
  const { style, width } = design;
  const height = altarHeight(design);
  const color = design.color ?? PALE;
  const table = width * 0.72;
  const back = width * 0.8;
  // The eaves of a roofed altar leave less for the stone.
  const stone = (style === "roofed" ? height - 0.85 : height) - 0.16;
  const written = Math.min(stone - TABLE - 0.32, back * 0.62);
  const words = { color, words: design, width: back * 0.9, height: written };
  const wordsY = 0.16 + stone - written / 2 - 0.12;

  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, 0.08, 0]} receiveShadow castShadow>
        <boxGeometry args={[width, 0.16, 1.9]} />
        <meshStandardMaterial map={marble} roughness={0.8} />
      </mesh>
      {style === "urn" ? (
        <>
          <Block size={[0.9, 0.2, 0.9]} at={[0, 0.26, 0]} color={color} />
          <mesh position={[0, 0.36 + (height - 0.36) * 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.34, (height - 0.36) * 0.5, 24]} />
            <meshStandardMaterial map={paleStone()} color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.36 + (height - 0.36) * 0.75, 0]} castShadow>
            <cylinderGeometry args={[0.56, 0.3, (height - 0.36) * 0.5, 32]} />
            <meshStandardMaterial map={paleStone()} color={color} roughness={0.6} />
          </mesh>
          {[-0.62, 0.62].map((x) => (
            <mesh key={x} position={[x, height - 0.1, 0]} castShadow>
              <torusGeometry args={[0.15, 0.045, 10, 20]} />
              <meshStandardMaterial color={color} roughness={0.6} />
            </mesh>
          ))}
          <group position={[0, height, 0]} scale={1.6}>
            <Incense burning={burning} night={night} />
          </group>
        </>
      ) : (
        <OfferingTable width={table} top={style === "table" ? height : TABLE} color={color} burning={burning} night={night} />
      )}
      {style === "table" && design.heading && (
        <>
          <Block size={[table * 0.62, height - 0.36, 0.1]} at={[0, (height + 0.02) / 2, 0.24]} color={color} />
          <Carving words={{ heading: design.heading, left: "", right: "" }} width={table * 0.58} height={height - 0.42} color={color} position={[0, (height + 0.02) / 2, 0.3]} />
        </>
      )}
      {(style === "stele" || style === "roofed") && (
        <>
          <Block size={[back, stone, 0.18]} at={[0, 0.16 + stone / 2, -0.72]} color={color} />
          {style === "stele" && <Block size={[back + 0.16, 0.12, 0.3]} at={[0, height + 0.02, -0.72]} color={color} />}
          <Carving {...words} position={[0, wordsY, -0.62]} />
        </>
      )}
      {style === "scroll" && (
        <>
          <Screen width={back} height={stone} z={-0.8} color={color} />
          {/* Below the curled top of the scroll. */}
          <Carving {...words} width={back * 0.84} position={[0, wordsY - stone * 0.17, -0.64]} height={Math.min(written, stone * 0.8 - TABLE)} />
        </>
      )}
      {style === "roofed" && (
        <>
          <Columns width={width * 0.9} depth={1.6} from={0.16} to={height - 0.75} color={color} />
          <CurvedRoof width={width + 0.6} depth={2.7} y={height - 0.72} rise={0.55} lift={0.3} color="#b4472f" ridge="#8f3524" tiled />
        </>
      )}
    </group>
  );
}
