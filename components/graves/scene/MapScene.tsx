"use client";

import { CameraControls, CameraControlsImpl, Html } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { type RefObject, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { type DirectionalLight, Vector3 } from "three";
import type { Light } from "@/components/three/light";
import { SceneSpeed, useSceneQuality } from "@/components/three/quality";
import { isForTwo, type Region, tombSize } from "@/lib/graves/tomb";
import { beside, canStand, dice, encloses, isTaken, type Plant, plantTrees, type Point, type Standing, type World, type WorldTomb } from "@/lib/graves/world";
import { FOV, MAX_NAMES } from "./CemeteryScene";
import { NorthStone } from "./Floor";
import Gate from "./Gate";
import { BoundaryWall, Building, FamilyEdge, Inside, PathStrip, PlainTombs, TombArea } from "./MapGround";
import { Meadow, Sky, SKY, Trees, Tufts } from "./Nature";
import Tomb from "./Tomb";
import Walk, { type Step, type WalkGround } from "./Walk";

export const MAP_VIEWS = ["overview", "above", "gate"] as const;
export type MapView = (typeof MAP_VIEWS)[number] | "walk";

export interface MapSceneProps {
  title: string;
  world: World;
  tombs: WorldTomb[];
  /** The parts of the families, each in its colour. */
  edges: Array<{ id: string; color: string; corners: Point[] }>;
  region: Region;
  /** The letter for north. */
  north: string;
  view: MapView;
  steps: RefObject<Set<Step>>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  light: Light;
  reducedMotion: boolean;
}

const { ACTION } = CameraControlsImpl;
/** Tombs built in every detail at one time, and how far away. */
const FINE = { most: 40, light: 16, metres: 55 };
const TUFTS = 1100;

/** Where the viewer looks, on the ground. */
function useFocus() {
  const get = useThree((state) => state.get);
  const [ahead, spot] = useMemo(() => [new Vector3(), new Vector3()], []);
  return () => {
    const { camera, controls } = get();
    if (controls) return (controls as unknown as CameraControlsImpl).getTarget(spot);
    return spot.copy(camera.position).add(camera.getWorldDirection(ahead).multiplyScalar(9));
  };
}

/** The sun follows the viewer: sharp shadows close by, wide ones from high above. */
function Sun({ light, shadows }: { light: Light; shadows: boolean }) {
  const { sun, strength, at } = SKY[light];
  const lamp = useRef<DirectionalLight>(null);
  const focus = useFocus();
  const from = useMemo(() => new Vector3(...at).normalize().multiplyScalar(120), [at]);
  useFrame(({ camera }) => {
    const own = lamp.current;
    if (!own) return;
    const middle = focus();
    const far = camera.position.distanceTo(middle);
    const reach = [24, 48, 96, 180].find((size) => size > far * 0.75) ?? 180;
    // In steps, so that the edges of shadows do not crawl.
    const step = reach / 12;
    const [x, z] = [Math.round(middle.x / step) * step, Math.round(middle.z / step) * step];
    if (own.target.position.x === x && own.target.position.z === z && own.shadow.camera.right === reach) return;
    own.target.position.set(x, 0, z);
    own.position.copy(from).add(own.target.position);
    own.target.updateMatrixWorld();
    Object.assign(own.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    own.shadow.camera.updateProjectionMatrix();
  });
  return <directionalLight ref={lamp} position={from} intensity={strength} color={sun} castShadow={shadows} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03} shadow-camera-far={320} />;
}

/** Which tombs are close enough to be built in every detail. */
function useNear(tombs: Standing[], most: number): Set<string> {
  const focus = useFocus();
  const [near, setNear] = useState(() => new Set(tombs.slice(0, most).map(({ id }) => id)));
  const last = useRef(0);
  useFrame(({ camera }) => {
    if (tombs.length <= most || performance.now() - last.current < 400) return;
    last.current = performance.now();
    const middle = focus();
    const found = tombs
      .map((tomb) => ({ id: tomb.id, far: Math.hypot(tomb.x - camera.position.x, camera.position.y, tomb.z - camera.position.z), aside: Math.hypot(tomb.x - middle.x, tomb.z - middle.z) }))
      .filter(({ far }) => far < FINE.metres)
      .sort((a, b) => a.aside + a.far - b.aside - b.far)
      .slice(0, most)
      .map(({ id }) => id);
    if (found.length !== near.size || found.some((id) => !near.has(id))) setNear(new Set(found));
  });
  return near;
}

function Label({ at, height, color, children }: { at: Point; height: number; color?: string; children: string }) {
  return (
    <Html position={[at.x, height, at.z]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
      <span className="flex items-center gap-1.5 rounded-full bg-stone-900/80 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white">
        {color && <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
        {children}
      </span>
    </Html>
  );
}

function SceneContent({ title, world, tombs, edges, region, north, view, steps, selectedId, onSelect, light, reducedMotion, shadows }: MapSceneProps & { shadows: boolean }) {
  const walking = view === "walk";
  const night = light === "night";
  const sky = SKY[light];
  const controls = useRef<CameraControls>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const { width, depth, entrance, boundary } = world;
  const size = Math.max(width, depth);
  const wide = useThree(({ size: canvas }) => canvas.width > 640);
  const aspect = useThree(({ size: canvas }) => canvas.width / canvas.height);
  const high = (Math.max(depth, width / aspect) / (2 * Math.tan((FOV * Math.PI) / 360))) * 1.05 + 4;

  const placed = useMemo(() => {
    const known = new Map(tombs.map((tomb) => [tomb.id, tomb]));
    return world.tombs.flatMap((spot) => (known.has(spot.id) ? [{ spot, ...known.get(spot.id)! }] : []));
  }, [world, tombs]);
  const spots = useMemo(() => placed.map(({ spot }) => spot), [placed]);
  const stones = useMemo(() => new Map(placed.flatMap(({ id, tomb }) => (tomb.options?.color ? [[id, tomb.options.color] as const] : []))), [placed]);
  const nearby = useNear(spots, shadows ? FINE.most : FINE.light);
  const near = useMemo(() => (selectedId ? new Set([...nearby, selectedId]) : nearby), [nearby, selectedId]);
  const selected = placed.find(({ id }) => id === selectedId);
  const hovered = placed.find(({ id }) => id === hoveredId);
  const back = selected ? Math.max((tombSize(selected.tomb).height - 2.1) * 1.25, isForTwo(selected.tomb.style) ? 2.4 : 0) : 0;

  const plants = useMemo(() => plantTrees(world), [world]);
  const tufts = useMemo(() => {
    const random = dice(19);
    return Array.from({ length: TUFTS }, (): Plant => ({ x: (random() - 0.5) * (width + 24), z: (random() - 0.5) * (depth + 24), size: 0.6 + random() * 0.8 })).filter(
      // Inside the grass is cut.
      (point, index) => (index % 9 === 0 || !encloses(boundary, point)) && !isTaken(world, point, 0.3),
    );
  }, [world, width, depth, boundary]);

  const ground = useMemo<WalkGround>(() => {
    const start = selected ? beside(selected.spot, 0, selected.spot.length / 2 + 1) : beside(entrance, 0, 8);
    return { start: { ...start, yaw: selected?.spot.angle ?? entrance.angle, pitch: selected ? -0.14 : 0 }, free: (x, z) => canStand(world, { x, z }) };
  }, [world, entrance, selected]);

  useEffect(() => {
    if (walking) return;
    const go = (eye: Point, y: number, target: Point, targetY: number) => void controls.current?.setLookAt(eye.x, y, eye.z, target.x, targetY, target.z, !reducedMotion);
    const middle = { x: 0, z: 0 };
    if (selected) {
      const { spot } = selected;
      // The details cover the right side of a wide view.
      go(beside(spot, wide ? 1.6 : 0.7, 4.6 + back), 3.1 + back * 0.8, beside(spot, wide ? 1.1 : 0, -0.6), wide ? 0.6 : 0.9);
    } else if (view === "above") go({ x: 0, z: 0.01 }, high, middle, 0);
    else if (view === "gate") go(beside(entrance, 0, wide ? 11 : 15), 2.1, beside(entrance, 0, -10), 1.9);
    else {
      // From the side of the entrance, a little to the right.
      const far = Math.hypot(width, depth) * (wide ? 0.66 : 1.45) + 6;
      const angle = entrance.angle + 0.45;
      go({ x: Math.sin(angle) * far, z: Math.cos(angle) * far }, far * 0.62, middle, 0);
    }
  }, [selected, back, view, walking, wide, high, width, depth, entrance, reducedMotion]);

  useEffect(() => {
    document.body.style.cursor = hoveredId ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hoveredId]);

  const select = (event: ThreeEvent<MouseEvent>, id: string) => {
    event.stopPropagation();
    // The end of a drag is not a click.
    if (event.delta < 6) onSelect(id);
  };
  const above = view === "above" && !selected;
  const names = !walking && !selected;

  return (
    <>
      <Sky light={light} fine={shadows} />
      <fog attach="fog" args={[sky.air, Math.max(70, size * 1.2, above ? high : 0), Math.max(200, size * 3.4, above ? high * 2.5 : 0)]} />
      <hemisphereLight args={[sky.from, sky.ground, sky.glow]} />
      <Sun light={light} shadows={shadows} />

      <Meadow radius={Math.max(230, size * 3.6)} fine={shadows} />
      {boundary.length >= 3 && <Inside boundary={boundary} />}
      {world.paths.map((way, index) => (
        <PathStrip key={way.id} way={way} level={index % 12} />
      ))}
      <BoundaryWall walls={world.walls} region={region} />
      {edges.map(({ id, color, corners }) => (
        <FamilyEdge key={id} corners={corners} color={color} />
      ))}
      {world.areas.map((area) => (
        <TombArea key={area.id} area={area} />
      ))}
      {world.buildings.map((building) => (
        <Building key={building.id} building={building} region={region} />
      ))}
      {world.gates.map(({ id, label, x, z, angle, width: span }) => (
        <group key={id} position={[x, 0, z]} rotation={[0, angle, 0]}>
          <Gate title={label || title} region={region} width={Math.max(2.4, span)} />
        </group>
      ))}
      <group position={[beside(entrance, 4.5, 3.5).x, 0.03, beside(entrance, 4.5, 3.5).z]}>
        <NorthStone facing={180} label={north} position={[0, 0, 0]} />
      </group>
      <Trees plants={plants} fine={shadows} />
      {shadows && <Tufts places={tufts} />}

      <PlainTombs tombs={world.strangers} />
      <PlainTombs tombs={spots} hidden={near} colors={stones} onSelect={select} onHover={setHoveredId} />
      {placed.filter(({ id }) => near.has(id)).map(({ id, spot, tomb }) => (
        <group
          key={id}
          position={[spot.x, 0, spot.z]}
          rotation={[0, spot.angle, 0]}
          onClick={(event) => select(event, id)}
          onPointerOver={(event) => {
            event.stopPropagation();
            setHoveredId(id);
          }}
          onPointerOut={() => setHoveredId((before) => (before === id ? null : before))}
        >
          <Tomb tomb={tomb} night={night} highlighted={id === selectedId || id === hoveredId} />
        </group>
      ))}

      {names && [...world.areas, ...world.buildings].filter(({ label }) => label).map((box) => (
        <Label key={box.id} at={box} height={box.kind === "building" ? 5 : 2.6}>{box.label}</Label>
      ))}
      {above && world.paths.filter(({ label }) => label).map(({ id, label, points }) => (
        <Label key={id} at={points.length === 2 ? { x: (points[0].x + points[1].x) / 2, z: (points[0].z + points[1].z) / 2 } : points[Math.floor(points.length / 2)]} height={0.5}>{label}</Label>
      ))}
      {above && placed.length <= MAX_NAMES && placed.map(({ id, spot, label, color }) => (
        <Label key={id} at={beside(spot, 0, 1.9)} height={0.5} color={color}>{label}</Label>
      ))}
      {hovered && hovered !== selected && !(above && placed.length <= MAX_NAMES) && (
        <Label at={hovered.spot} height={tombSize(hovered.tomb).height + 0.4} color={hovered.color}>{hovered.label}</Label>
      )}

      {walking ? (
        <Walk ground={ground} held={steps} />
      ) : (
        <CameraControls
          ref={controls}
          makeDefault
          minDistance={selected ? 2.5 : 8}
          maxDistance={Math.max(90, size * 1.8, high * 1.2)}
          maxPolarAngle={Math.PI / 2 - 0.05}
          smoothTime={0.45}
          mouseButtons-right={selected ? ACTION.NONE : ACTION.TRUCK}
          touches-two={selected ? ACTION.TOUCH_DOLLY : ACTION.TOUCH_DOLLY_TRUCK}
        />
      )}
    </>
  );
}

/** A cemetery as it is drawn on the map, with every tomb at its place. */
export default function MapScene(props: MapSceneProps) {
  const quality = useSceneQuality(1.75);
  return (
    <Canvas
      shadows
      dpr={quality.dpr}
      frameloop={props.reducedMotion ? "demand" : "always"}
      camera={{ fov: FOV, near: 0.25, far: 2600, position: [20, 40, 70] }}
      onPointerMissed={() => props.view !== "walk" && props.onSelect(null)}
      // A finger on the scene turns it and does not scroll the page.
      style={{ touchAction: "none" }}
      aria-hidden="true"
    >
      <SceneSpeed active={!props.reducedMotion} onSlow={quality.lower} />
      <Suspense fallback={null}>
        <SceneContent {...props} shadows={quality.shadows} />
      </Suspense>
    </Canvas>
  );
}
