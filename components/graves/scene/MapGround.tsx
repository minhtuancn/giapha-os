"use client";

import { type ThreeEvent, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, type InstancedMesh, Matrix4, Quaternion, Shape, ShapeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Region } from "@/lib/graves/tomb";
import { beside, type Point, ribbon, type Standing, type StandingBox, type Wall, type Way } from "@/lib/graves/world";
import { Block, Columns, CurvedRoof, paleStone, paving } from "./Architecture";
import { GATES } from "./Gate";
import { useStone } from "./TombParts";

const strip = (points: Point[], width: number, aside = 0) => {
  const { positions, uvs, indices } = ribbon(points, width, aside);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(positions.map((_, index) => (index % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
};

/** A paved path with a kerb on both sides. */
export function PathStrip({ way: { points, width }, level }: { way: Way; level: number }) {
  const middle = useMemo(() => strip(points, width), [points, width]);
  const kerbs = useMemo(() => mergeGeometries([-1, 1].map((side) => strip(points, 0.14, side * (width / 2 + 0.05)))), [points, width]);
  useEffect(() => () => {
    middle.dispose();
    kerbs.dispose();
  }, [middle, kerbs]);
  return (
    // Two that cross do not flicker.
    <group position={[0, 0.02 + level * 0.003, 0]}>
      <mesh geometry={middle} receiveShadow>
        <meshStandardMaterial map={paving(false)} color="#d3ccbd" roughness={0.92} side={DoubleSide} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3 - level} />
      </mesh>
      <mesh geometry={kerbs} position={[0, 0.012, 0]} receiveShadow>
        <meshStandardMaterial map={paleStone()} color="#b5b2a8" roughness={0.9} side={DoubleSide} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
      </mesh>
    </group>
  );
}

/** Mown ground inside the boundary: the same meadow, a little brighter. */
export function Inside({ boundary }: { boundary: Point[] }) {
  const geometry = useMemo(() => {
    const outline = new Shape();
    boundary.forEach(({ x, z }, index) => (index ? outline.lineTo(x, -z) : outline.moveTo(x, -z)));
    return new ShapeGeometry(outline);
  }, [boundary]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} receiveShadow>
      <meshLambertMaterial color="#b4d177" transparent opacity={0.3} depthWrite={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
    </mesh>
  );
}

const cube = new BoxGeometry(1, 1, 1);

/** Straight pieces of wall, wherever they run. */
function Bars({ walls, height, thick, y, color }: { walls: Wall[]; height: number; thick: number; y: number; color: string }) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const own = mesh.current;
    if (!own) return;
    walls.forEach(({ from, to }, index) => {
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const turned = new Quaternion().setFromEuler(new Euler(0, Math.atan2(-dz, dx), 0));
      // A little longer, so that corners are closed.
      own.setMatrixAt(index, new Matrix4().compose(new Vector3((from.x + to.x) / 2, y, (from.z + to.z) / 2), turned, new Vector3(Math.hypot(dx, dz) + thick * 0.8, height, thick)));
    });
    own.instanceMatrix.needsUpdate = true;
    own.computeBoundingSphere();
    invalidate();
  }, [walls, height, thick, y, invalidate]);
  if (!walls.length) return null;
  return (
    <instancedMesh key={walls.length} ref={mesh} args={[cube, undefined, walls.length]} castShadow receiveShadow dispose={null}>
      <meshStandardMaterial map={paleStone()} color={color} roughness={0.92} />
    </instancedMesh>
  );
}

/** Metres between two pillars of the wall. */
const PILLAR = 4;
const pillarsOf = (walls: Wall[]): Wall[] =>
  walls.flatMap(({ from, to }) => {
    const count = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / PILLAR));
    const [dx, dz] = [(to.x - from.x) / count, (to.z - from.z) / count];
    const length = Math.hypot(dx, dz) || 1;
    return Array.from({ length: count + 1 }, (_, index) => {
      const at = { x: from.x + dx * index, z: from.z + dz * index };
      return { from: at, to: { x: at.x + (dx / length) * 0.12, z: at.z + (dz / length) * 0.12 } };
    });
  });

/** The wall around the cemetery: a plastered body with a coping, and pillars. */
export function BoundaryWall({ walls, region }: { walls: Wall[]; region: Region }) {
  const pillars = useMemo(() => pillarsOf(walls), [walls]);
  const { wall, post, ridge, tiled } = GATES[region];
  return (
    <>
      <Bars walls={walls} height={1.1} thick={0.2} y={0.55} color={wall} />
      <Bars walls={walls} height={0.09} thick={0.34} y={1.14} color={tiled ? ridge : post} />
      <Bars walls={walls} height={0.22} thick={0.27} y={0.11} color="#9a978d" />
      <Bars walls={pillars} height={1.42} thick={0.36} y={0.71} color={post} />
      <Bars walls={pillars} height={0.1} thick={0.5} y={1.47} color={tiled ? ridge : wall} />
    </>
  );
}

const around = (corners: Point[]): Wall[] => corners.map((from, index) => ({ from, to: corners[(index + 1) % corners.length] }));

/** The part of one family, by a low edge in its colour that anyone can step over. */
export function FamilyEdge({ corners, color }: { corners: Point[]; color: string }) {
  const walls = useMemo(() => around(corners), [corners]);
  return <Bars walls={walls} height={0.16} thick={0.16} y={0.08} color={color} />;
}

/** Paved, with a low wall that is open in front. */
export function TombArea({ area }: { area: StandingBox }) {
  const { x, z, angle, width, length } = area;
  const walls = useMemo<Wall[]>(() => {
    const open = Math.min(2.6, width * 0.5) / 2;
    const [w, l] = [width / 2, length / 2];
    const at = (right: number, front: number) => beside({ x, z, angle }, right, front);
    return [
      { from: at(-open, l), to: at(-w, l) },
      { from: at(-w, l), to: at(-w, -l) },
      { from: at(-w, -l), to: at(w, -l) },
      { from: at(w, -l), to: at(w, l) },
      { from: at(w, l), to: at(open, l) },
    ];
  }, [x, z, angle, width, length]);
  const floor = useMemo(() => {
    const own = paving(false).clone();
    own.repeat.set(width / 2, length / 2);
    own.needsUpdate = true;
    return own;
  }, [width, length]);
  useEffect(() => () => floor.dispose(), [floor]);
  const corners = useMemo(() => walls.slice(1).map(({ from }) => ({ from, to: { x: from.x + 0.02, z: from.z } })), [walls]);
  return (
    <>
      <mesh position={[x, 0.014, z]} rotation={[-Math.PI / 2, 0, angle]} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial map={floor} color="#cfc4b4" roughness={0.88} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-20} />
      </mesh>
      <Bars walls={walls} height={0.5} thick={0.16} y={0.25} color="#c9ccc6" />
      <Bars walls={walls} height={0.07} thick={0.26} y={0.53} color="#b3b9b7" />
      <Bars walls={corners} height={0.85} thick={0.28} y={0.42} color="#b9c0bd" />
    </>
  );
}

/** A small hall: a porch of columns in front of a closed room. */
export function Building({ building: { x, z, angle, width, length }, region }: { building: StandingBox; region: Region }) {
  const { wood } = useStone();
  const { roof, ridge, lift, tiled, wall } = GATES[region];
  const porch = Math.min(1.6, length * 0.3);
  const high = Math.min(3.4, 2.3 + Math.min(width, length) * 0.12);
  const door = Math.min(1.8, width * 0.45);
  return (
    <group position={[x, 0, z]} rotation={[0, angle, 0]}>
      <Block size={[width, 0.24, length]} at={[0, 0.12, 0]} color="#b7b4aa" />
      <Block size={[width * 0.9, high - 0.24, length * 0.92 - porch]} at={[0, (high + 0.24) / 2, -porch / 2]} color={wall} />
      <Columns width={width * 0.82} depth={length * 0.84} from={0.24} to={high} thickness={0.2} color="#8f2f22" map={null} />
      <mesh position={[0, 0.24 + Math.min(2.2, high - 0.5) / 2, length * 0.46 - porch + 0.02]} castShadow>
        <boxGeometry args={[door, Math.min(2.2, high - 0.5), 0.08]} />
        <meshStandardMaterial map={wood} color="#b98b63" roughness={0.6} />
      </mesh>
      <CurvedRoof width={width + 0.9} depth={length + 0.9} y={high} rise={Math.min(2, Math.min(width, length) * 0.26)} lift={lift} color={roof} ridge={ridge} tiled={tiled} />
    </group>
  );
}

const part = (width: number, height: number, length: number, y: number, z: number, shade: string) => {
  const geometry = new BoxGeometry(width, height, length).applyMatrix4(new Matrix4().makeTranslation(0, y, z));
  const { r, g, b } = new Color(shade);
  geometry.setAttribute("color", new Float32BufferAttribute(Array.from({ length: geometry.attributes.position.count }, () => [r, g, b]).flat(), 3));
  return geometry;
};
let plain: BufferGeometry | undefined;
/** A tomb seen from afar, one metre wide and long: a floor, a chest in two steps and the stone at its head. */
const plainTomb = () =>
  (plain ??= mergeGeometries([
    part(1, 0.16, 1, 0.08, 0, "#e6e1d6"),
    part(0.66, 0.36, 0.62, 0.34, -0.03, "#6f6660"),
    part(0.56, 0.16, 0.54, 0.6, -0.03, "#5d5651"),
    part(0.56, 1.35, 0.05, 0.83, -0.4, "#3b3a38"),
    part(0.62, 0.12, 0.07, 1.54, -0.4, "#4a4846"),
  ]));

/** Tombs that are far away, or of nobody known. */
export function PlainTombs({ tombs, hidden, colors, onSelect, onHover }: { tombs: Standing[]; hidden?: Set<string>; colors?: Map<string, string>; onSelect?: (event: ThreeEvent<MouseEvent>, id: string) => void; onHover?: (id: string | null) => void }) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const own = mesh.current;
    if (!own) return;
    tombs.forEach(({ id, x, z, angle, width, length }, index) => {
      const shown = hidden?.has(id) ? 0 : 1;
      own.setMatrixAt(index, new Matrix4().compose(new Vector3(x, 0, z), new Quaternion().setFromEuler(new Euler(0, angle, 0)), new Vector3(width * shown, shown, length * shown)));
      own.setColorAt(index, new Color(colors?.get(id) ?? "#ffffff"));
    });
    own.instanceMatrix.needsUpdate = true;
    if (own.instanceColor) own.instanceColor.needsUpdate = true;
    own.computeBoundingSphere();
    invalidate();
  }, [tombs, hidden, colors, invalidate]);
  if (!tombs.length) return null;
  const idOf = (event: ThreeEvent<PointerEvent | MouseEvent>) => tombs[event.instanceId ?? -1]?.id ?? null;
  return (
    <instancedMesh
      key={tombs.length}
      ref={mesh}
      args={[plainTomb(), undefined, tombs.length]}
      castShadow
      receiveShadow
      dispose={null}
      onClick={(event) => {
        const id = idOf(event);
        if (id) onSelect?.(event, id);
      }}
      onPointerMove={(event) => {
        if (!onHover) return;
        event.stopPropagation();
        onHover(idOf(event));
      }}
      onPointerOut={() => onHover?.(null)}
    >
      <meshStandardMaterial map={paleStone()} vertexColors roughness={0.75} />
    </instancedMesh>
  );
}
