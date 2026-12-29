"use client";

// Building parts of Vietnamese tombs: curved roofs, balustrades, screens, walls.

import { useMemo } from "react";
import {
  type BufferGeometry,
  CatmullRomCurve3,
  type CanvasTexture,
  DoubleSide,
  ExtrudeGeometry,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  type Texture,
  TubeGeometry,
  Vector3,
} from "three";
import { createCanvasTexture } from "@/components/three/canvasText";
import { useTint } from "./tint";

type Position = [number, number, number];

/** Drawn once and shared by every tomb. */
const textures = new Map<string, CanvasTexture>();
function shared(name: string, draw: () => CanvasTexture): CanvasTexture {
  const known = textures.get(name);
  if (known) return known;
  const texture = draw();
  texture.wrapS = texture.wrapT = RepeatWrapping;
  textures.set(name, texture);
  return texture;
}

/** Rows of rounded roof tiles, in greys that take the colour of the roof. */
const tiles = () =>
  shared("tiles", () =>
    createCanvasTexture(128, 128, (context) => {
      for (let column = 0; column < 4; column++) {
        const shade = context.createLinearGradient(column * 32, 0, column * 32 + 32, 0);
        shade.addColorStop(0, "#8a8a8a");
        shade.addColorStop(0.45, "#ffffff");
        shade.addColorStop(1, "#7a7a7a");
        context.fillStyle = shade;
        context.fillRect(column * 32, 0, 32, 128);
      }
      context.fillStyle = "rgba(0,0,0,.28)";
      for (let row = 0; row < 4; row++) context.fillRect(0, row * 32, 128, 4);
    }),
  );

/** Fine-grained pale stone, coloured by whoever uses it. */
export const paleStone = () =>
  shared("stone", () =>
    createCanvasTexture(256, 256, (context) => {
      context.fillStyle = "#ececec";
      context.fillRect(0, 0, 256, 256);
      let seed = 5;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let grain = 0; grain < 5200; grain++) {
        const shade = Math.round(190 + random() * 65);
        context.fillStyle = `rgba(${shade},${shade},${shade},.55)`;
        context.fillRect(random() * 256, random() * 256, 1 + random() * 2, 1 + random() * 2);
      }
    }),
  );

/** Broken porcelain set in lime, as on the tombs around Huế. */
export const mosaic = () =>
  shared("mosaic", () =>
    createCanvasTexture(256, 256, (context) => {
      context.fillStyle = "#efe7d6";
      context.fillRect(0, 0, 256, 256);
      let seed = 11;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const colors = ["#2c6e9e", "#3f9a86", "#d5a437", "#c4513a", "#f8f6ef", "#7fb3c8"];
      for (let row = 0; row < 14; row++) {
        for (let column = 0; column < 14; column++) {
          context.fillStyle = colors[Math.floor(random() * colors.length)];
          const [x, y] = [column * 18.3 + random() * 4, row * 18.3 + random() * 4];
          context.beginPath();
          context.moveTo(x + random() * 5, y + random() * 5);
          context.lineTo(x + 15, y + random() * 5);
          context.lineTo(x + 14, y + 14);
          context.lineTo(x + random() * 5, y + 15);
          context.fill();
        }
      }
    }),
  );

/** The plates of a turtle's back. */
export const turtleShell = () =>
  shared("turtle", () =>
    createCanvasTexture(512, 512, (context) => {
      context.fillStyle = "#cdbb9c";
      context.fillRect(0, 0, 512, 512);
      context.strokeStyle = "#8f7c5d";
      context.lineWidth = 7;
      const size = 42;
      for (let row = -1; row < 9; row++) {
        for (let column = -1; column < 9; column++) {
          const x = column * size * 1.732 + (row % 2 ? size * 0.866 : 0);
          const y = row * size * 1.5;
          context.beginPath();
          for (let corner = 0; corner < 6; corner++) {
            const angle = Math.PI / 6 + (corner * Math.PI) / 3;
            context.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
          }
          context.closePath();
          context.stroke();
        }
      }
    }),
  );

/** Square tiles or running bricks with pale joints, two metres of floor, in greys that take a colour. */
export const paving = (bricks: boolean) =>
  shared(bricks ? "bricks" : "paving", () =>
    createCanvasTexture(512, 512, (context) => {
      context.fillStyle = "#8f8f8f";
      context.fillRect(0, 0, 512, 512);
      let seed = 3;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const [wide, high] = bricks ? [64, 32] : [128, 128];
      for (let row = 0; row < 512 / high; row++) {
        const shift = bricks && row % 2 ? wide / 2 : 0;
        for (let column = -1; column < 512 / wide; column++) {
          const shade = Math.round(205 + random() * 45);
          context.fillStyle = `rgb(${shade},${shade},${shade})`;
          context.fillRect(column * wide + shift + 2, row * high + 2, wide - 4, high - 4);
        }
      }
    }),
  );

const RIDGE = 0.34;

/** Height of a hipped roof whose slopes sag and whose corners turn up; u and v run from -1 to 1. */
function roofHeight(u: number, v: number, rise: number, lift: number) {
  const along = Math.max(0, (Math.abs(u) - RIDGE) / (1 - RIDGE));
  const across = Math.abs(v);
  const out = Math.max(along, across);
  const corner = out ? Math.min(along, across) / out : 0;
  return rise * (1 - out) ** 1.55 + lift * corner ** 5 * out ** 5;
}

function roofGeometry(width: number, depth: number, rise: number, lift: number): BufferGeometry {
  const geometry = new PlaneGeometry(2, 2, 36, 28);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let index = 0; index < position.count; index++) {
    const u = position.getX(index);
    const v = -position.getY(index);
    const along = Math.max(0, (Math.abs(u) - RIDGE) / (1 - RIDGE));
    const front = Math.abs(v) >= along;
    // Tiles run down each slope.
    uv.setXY(index, front ? (u * width) / 1.1 : (v * depth) / 1.1, Math.max(along, Math.abs(v)) * (front ? depth : width) * 0.6);
    position.setXYZ(index, (u * width) / 2, roofHeight(u, v, rise, lift), (v * depth) / 2);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** The raised ridges: one on top, one down to each corner, whose end curls up. */
function ridgeGeometries(width: number, depth: number, rise: number, lift: number): BufferGeometry[] {
  const radius = 0.028 + width * 0.006;
  const line = (points: Array<[number, number]>, tip = false) => {
    const path = points.map(([u, v]) => new Vector3((u * width) / 2, roofHeight(u, v, rise, lift) + radius * 0.6, (v * depth) / 2));
    if (tip) {
      const end = path[path.length - 1];
      path.push(new Vector3(end.x * 1.045, end.y + lift * 0.45 + 0.03, end.z * 1.045));
    }
    return new TubeGeometry(new CatmullRomCurve3(path), 20, radius, 8);
  };
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) =>
    line([0, 0.25, 0.5, 0.75, 0.9, 1].map((out) => [x * (RIDGE + (1 - RIDGE) * out), z * out]), true),
  );
  return [line([[-RIDGE, 0], [0, 0], [RIDGE, 0]]), ...corners];
}

interface CurvedRoofProps {
  width: number;
  depth: number;
  /** Height of the eaves. */
  y: number;
  rise?: number;
  /** How far the corners turn up. */
  lift?: number;
  color: string;
  ridge?: string;
  /** Tiles, or smooth carved stone. */
  tiled?: boolean;
}

export function CurvedRoof({ width, depth, y, rise = 0.55, lift = 0.22, color, ridge = color, tiled = false }: CurvedRoofProps) {
  const stone = useTint(color);
  const face = tiled ? color : stone;
  const line = tiled || ridge !== color ? ridge : stone;
  const roof = useMemo(() => roofGeometry(width, depth, rise, lift), [width, depth, rise, lift]);
  const ridges = useMemo(() => ridgeGeometries(width, depth, rise, lift), [width, depth, rise, lift]);
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={roof} castShadow receiveShadow>
        <meshStandardMaterial color={face} map={tiled ? tiles() : paleStone()} roughness={tiled ? 0.55 : 0.7} side={DoubleSide} />
      </mesh>
      {ridges.map((geometry, index) => (
        <mesh key={index} geometry={geometry} castShadow>
          <meshStandardMaterial color={line} roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, -0.02, 0]} castShadow>
        <boxGeometry args={[width * 0.84, 0.1, depth * 0.84]} />
        <meshStandardMaterial color={tiled ? "#7a4a33" : face} map={tiled ? null : paleStone()} roughness={0.7} />
      </mesh>
      {/* The jewel in the middle of the ridge. */}
      <mesh position={[0, rise + 0.1, 0]} castShadow>
        <sphereGeometry args={[0.045 + width * 0.012, 16, 12]} />
        <meshStandardMaterial color={line} roughness={0.4} />
      </mesh>
    </group>
  );
}

/** Stone the colour of the quarries of Ninh Bình, or any other. */
export function Block({ size, at, color, map, roughness = 0.6 }: { size: Position; at: Position; color: string; map?: Texture | null; roughness?: number }) {
  const stone = useTint(color);
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial map={map === undefined ? paleStone() : map} color={map ? color : stone} roughness={roughness} />
    </mesh>
  );
}

/** Four square columns on small feet. */
export function Columns({ width, depth, from, to, thickness = 0.16, color, map }: { width: number; depth: number; from: number; to: number; thickness?: number; color: string; map?: Texture | null }) {
  return (
    <>
      {[-width / 2, width / 2].flatMap((x) =>
        [-depth / 2, depth / 2].map((z) => (
          <group key={`${x}${z}`} position={[x, 0, z]}>
            <Block size={[thickness * 1.6, 0.14, thickness * 1.6]} at={[0, from + 0.07, 0]} color={color} />
            <Block size={[thickness, to - from, thickness]} at={[0, (from + to) / 2, 0]} color={color} map={map} />
            <Block size={[thickness * 1.5, 0.1, thickness * 1.5]} at={[0, to - 0.05, 0]} color={color} />
          </group>
        )),
      )}
    </>
  );
}

function Post({ at, height, color: own }: { at: Position; height: number; color: string }) {
  const color = useTint(own);
  return (
    <group position={at}>
      <Block size={[0.15, height, 0.15]} at={[0, height / 2, 0]} color={color} />
      {/* A lotus bud on top. */}
      <mesh position={[0, height + 0.09, 0]} scale={[1, 1.35, 1]} castShadow>
        <sphereGeometry args={[0.075, 14, 10]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
    </group>
  );
}

/** A carved railing around a tomb, open towards the visitor. */
export function Balustrade({ width, depth, height = 0.55, opening = 1.1, y = 0.16, color: own }: { width: number; depth: number; height?: number; opening?: number; y?: number; color: string }) {
  const color = useTint(own);
  const [x, z] = [width / 2, depth / 2];
  const wing = (width - opening) / 2;
  const runs: Array<{ from: [number, number]; length: number; turned: boolean }> = [
    { from: [-x, 0], length: depth, turned: true },
    { from: [x, 0], length: depth, turned: true },
    { from: [0, -z], length: width, turned: false },
    { from: [-x + wing / 2, z], length: wing, turned: false },
    { from: [x - wing / 2, z], length: wing, turned: false },
  ];
  const posts: Array<[number, number]> = [[-x, -z], [0, -z], [x, -z], [-x, 0], [x, 0], [-x, z], [x, z], [-opening / 2, z], [opening / 2, z]];
  return (
    <group position={[0, y, 0]}>
      {posts.map(([px, pz]) => (
        <Post key={`${px}${pz}`} at={[px, 0, pz]} height={height + 0.08} color={color} />
      ))}
      {runs.map(({ from, length, turned }, index) => (
        <group key={index} position={[from[0], 0, from[1]]} rotation={[0, turned ? Math.PI / 2 : 0, 0]}>
          <Block size={[length, 0.07, 0.1]} at={[0, height, 0]} color={color} />
          <Block size={[length, 0.08, 0.1]} at={[0, 0.08, 0]} color={color} />
          <Block size={[length, height * 0.42, 0.05]} at={[0, height * 0.38, 0]} color={color} />
          {Array.from({ length: Math.max(1, Math.round(length / 0.32)) }, (_, step, count = Math.max(1, Math.round(length / 0.32))) => (
            <mesh key={step} position={[((step + 0.5) / count - 0.5) * length, height * 0.79, 0]}>
              <sphereGeometry args={[0.055, 10, 8]} />
              <meshStandardMaterial color={color} roughness={0.6} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function screenGeometry(width: number, height: number) {
  const half = width / 2;
  const shape = new Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, height * 0.68);
  shape.quadraticCurveTo(-half * 0.95, height * 0.84, -half * 0.62, height * 0.8);
  shape.quadraticCurveTo(-half * 0.42, height * 0.78, -half * 0.36, height * 0.92);
  shape.quadraticCurveTo(-half * 0.18, height, 0, height);
  shape.quadraticCurveTo(half * 0.18, height, half * 0.36, height * 0.92);
  shape.quadraticCurveTo(half * 0.42, height * 0.78, half * 0.62, height * 0.8);
  shape.quadraticCurveTo(half * 0.95, height * 0.84, half, height * 0.68);
  shape.lineTo(half, 0);
  shape.closePath();
  return new ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 14 });
}

/** The spirit screen: a wall like an unrolled scroll, the rolls at both ends. */
export function Screen({ width, height, z, y = 0.16, color: own, map }: { width: number; height: number; z: number; y?: number; color: string; map?: Texture | null }) {
  const color = useTint(own);
  const wall = useMemo(() => screenGeometry(width, height), [width, height]);
  return (
    <group position={[0, y, z]}>
      <mesh geometry={wall} castShadow receiveShadow>
        <meshStandardMaterial color={color} map={map ? null : paleStone()} roughness={0.65} />
      </mesh>
      {map && (
        <mesh position={[0, height * 0.42, 0.145]}>
          <planeGeometry args={[width * 0.88, height * 0.56]} />
          <meshStandardMaterial map={map} roughness={0.35} />
        </mesh>
      )}
      {[-width / 2, width / 2].map((x) => (
        <mesh key={x} position={[x, height * 0.36, 0.06]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, height * 0.76, 18]} />
          <meshStandardMaterial color={color} roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
}

function ringGeometry(radius: number, thickness: number, height: number, opening: number) {
  const [from, to] = [-Math.PI / 2 + opening / 2, (Math.PI * 3) / 2 - opening / 2];
  const shape = new Shape();
  shape.absarc(0, 0, radius, from, to, false);
  shape.absarc(0, 0, radius - thickness, to, from, true);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 48 });
  // Lie down, opening towards the visitor.
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** The wall that embraces a grave, open in front. `stretch` makes it an oval. */
export function RingWall({ radius, height, opening = 1, stretch = 1, y = 0.16, color: own, trim }: { radius: number; height: number; opening?: number; stretch?: number; y?: number; color: string; trim: Texture }) {
  const color = useTint(own);
  const wall = useMemo(() => ringGeometry(radius, 0.16, height, opening), [radius, height, opening]);
  const coping = useMemo(() => ringGeometry(radius + 0.04, 0.24, 0.07, opening), [radius, opening]);
  const end = [Math.sin(opening / 2) * radius * stretch, Math.cos(opening / 2) * (radius - 0.08)];
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={wall} scale={[stretch, 1, 1]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      <mesh geometry={coping} position={[0, height, 0]} scale={[stretch, 1, 1]} castShadow>
        <meshStandardMaterial map={trim} roughness={0.4} />
      </mesh>
      {[-1, 1].map((side) => (
        <Post key={side} at={[side * end[0], 0, end[1]]} height={height + 0.28} color={color} />
      ))}
    </group>
  );
}

/** A flat picture frame with rounded top, for the plate of a Muslim marker. */
export function markerGeometry(width: number, height: number) {
  const half = width / 2;
  const shape = new Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, height - half);
  shape.quadraticCurveTo(-half, height - half * 0.35, 0, height);
  shape.quadraticCurveTo(half, height - half * 0.35, half, height - half);
  shape.lineTo(half, 0);
  shape.closePath();
  return new ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 16 });
}

