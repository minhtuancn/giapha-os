"use client";

import { CameraControls, CameraControlsImpl, Html, Instance, Instances, useTexture } from "@react-three/drei";
import { Canvas, type ThreeEvent, useThree } from "@react-three/fiber";
import { type RefObject, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { RepeatWrapping } from "three";
import { createCanvasTexture, pageFont } from "@/components/three/canvasText";
import type { Light } from "@/components/three/light";
import { SceneSpeed, useSceneQuality } from "@/components/three/quality";
import { type CemeteryLayout, layoutCemetery, layoutPlan, MONUMENT_DEPTH, type PlacedTomb } from "@/lib/graves/cemetery";
import type { CemeteryKind } from "@/lib/graves/overview";
import type { Plan } from "@/lib/graves/plan";
import type { AreaDesign } from "@/lib/graves/design";
import { isForTwo, type Region, tombSize } from "@/lib/graves/tomb";
import Altar from "./Altar";
import { CurvedRoof, paleStone } from "./Architecture";
import Fence from "./Fence";
import Floor, { NorthStone } from "./Floor";
import { Monument, StarStones } from "./Monument";
import Tomb from "./Tomb";
import { useStone } from "./TombParts";
import type { Visitor } from "@/lib/graves/visitors";
import type { Pose } from "@/hooks/useVisitors";
import Visitors from "./Visitors";
import Walk, { type Step } from "./Walk";

/** From a corner, straight from above, in through the gate, on foot, or from grave to grave. */
export type CemeteryView = "overview" | "above" | "gate" | "altar" | "walk" | "tour";

const SKY: Record<Light, { air: string; from: string; ground: string; glow: number; sun: string; strength: number; at: [number, number, number] }> = {
  day: { air: "#cfe3ea", from: "#ffffff", ground: "#8a9a6a", glow: 1.3, sun: "#fff0d6", strength: 2.4, at: [18, 26, 16] },
  dusk: { air: "#eebd97", from: "#ffd9bd", ground: "#6f6a58", glow: 0.9, sun: "#ff9d5c", strength: 2.6, at: [-26, 11, 18] },
  night: { air: "#141c2e", from: "#7d8fc0", ground: "#1d2a22", glow: 0.9, sun: "#a9bdf0", strength: 0.7, at: [18, 26, 16] },
};
const FOV = 42;
/** Metres in front of the altar from which its words can be read. */
const ALTAR_VIEW = 5.6;
const PLAIN = { width: null, length: null, height: null, color: null, bench: false, roof: null };
/** With more graves than this the names would cover each other. */
const MAX_NAMES = 60;

interface CemeterySceneProps {
  title: string;
  tombs: PlacedTomb[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Where everything stands; by generation when nobody drew a plan. */
  plan: Plan | null;
  design: AreaDesign;
  /** The letter for north on the stone at the gate. */
  north: string;
  region: Region;
  kind: CemeteryKind;
  view: CemeteryView;
  steps: RefObject<Set<Step>>;
  light: Light;
  reducedMotion: boolean;
  /** Who of the family is here too, and where I stand for them. */
  visitors: Array<Visitor & { label: string }>;
  pose: RefObject<(() => Pose) | null>;
}

const { ACTION } = CameraControlsImpl;

const heightOf = (tomb: PlacedTomb) => tombSize(tomb).height;
/** Empty tombs drawn in full; more of them are drawn like the graves of others. */
const MAX_BUILT = 40;

/** The same trees at every visit. */
function treePositions(width: number, depth: number) {
  const positions: Array<{ x: number; z: number; size: number }> = [];
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let index = 0; index < 46; index++) {
    const angle = (index / 46) * Math.PI * 2;
    const spread = 1.35 + random() * 0.9;
    const x = (Math.cos(angle) * width * spread) / 1.6;
    const z = (Math.sin(angle) * depth * spread) / 1.6;
    // Keep the view from the gate open.
    if (z > depth / 2 - 1 && Math.abs(x) < width / 2 + 2) continue;
    if (Math.abs(x) < width / 2 + 1.5 && Math.abs(z) < depth / 2 + 1.5) continue;
    positions.push({ x, z, size: 0.8 + random() * 0.7 });
  }
  return positions;
}

const FOLIAGE = [
  { position: [0, 2.5, 0], size: 1.15, color: "#5d8f4e" },
  { position: [0.7, 2.1, 0.3], size: 0.8, color: "#6c9d58" },
  { position: [-0.6, 2.2, -0.35], size: 0.85, color: "#4f8047" },
] as const;

function Trees({ width, depth }: { width: number; depth: number }) {
  const trees = useMemo(() => treePositions(width, depth), [width, depth]);
  return (
    <>
      <Instances limit={60} castShadow>
        <cylinderGeometry args={[0.12, 0.2, 2, 8]} />
        <meshStandardMaterial color="#6b4a2f" roughness={1} />
        {trees.map(({ x, z, size }) => (
          <Instance key={`${x}`} position={[x, size, z]} scale={size} />
        ))}
      </Instances>
      <Instances limit={180} castShadow>
        <icosahedronGeometry args={[1, 2]} />
        <meshStandardMaterial roughness={1} />
        {trees.flatMap(({ x, z, size }) =>
          FOLIAGE.map(({ position: [dx, y, dz], size: leaf, color }) => (
            <Instance key={`${x}${dx}`} position={[x + dx * size, y * size, z + dz * size]} scale={leaf * size} color={color} />
          )),
        )}
      </Instances>
    </>
  );
}

/** Stone gates in the north, glazed ones around Huế, plain red tiles in the south. */
const GATES: Record<Region, { post: string; wall: string; roof: string; ridge: string; lift: number; tiled: boolean }> = {
  north: { post: "#aeb8ba", wall: "#b9c0bf", roof: "#98a3a6", ridge: "#828d90", lift: 0.42, tiled: false },
  central: { post: "#efe4cd", wall: "#e3d6bb", roof: "#d59a2f", ridge: "#2f7f86", lift: 0.5, tiled: true },
  south: { post: "#f3efe6", wall: "#e8e1d4", roof: "#b4472f", ridge: "#8f3524", lift: 0.08, tiled: true },
};

/** Low wall with the gate that carries the name of the cemetery. */
function Enclosure({ title, region, fence, width, depth, gateless }: { title: string; region: Region; fence: AreaDesign["fence"]; width: number; depth: number; gateless: boolean }) {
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
  const gate = 5;

  return (
    <group>
      <Fence design={fence} width={width} depth={depth} opening={gate} wall={look.wall} />
      <group visible={!gateless}>
      {[-gate / 2, gate / 2].map((x) => (
        <mesh key={x} position={[x, 1.75, depth / 2]} castShadow>
          <boxGeometry args={[0.6, 3.5, 0.6]} />
          <meshStandardMaterial map={paleStone()} color={look.post} roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 3.35, depth / 2]} castShadow>
        <boxGeometry args={[gate, 0.95, 0.3]} />
        <meshStandardMaterial map={wood} roughness={0.6} />
      </mesh>
      <mesh position={[0, 3.35, depth / 2 + 0.17]}>
        <planeGeometry args={[4.6, 0.72]} />
        <meshStandardMaterial map={sign} roughness={0.5} />
      </mesh>
      <group position={[0, 0, depth / 2]}>
        <CurvedRoof width={gate + 2} depth={2} y={3.9} rise={0.75} lift={look.lift} color={look.roof} ridge={look.ridge} tiled={look.tiled} />
      </group>
      </group>
    </group>
  );
}

/** Graves nobody here knows: a plain stone each, without a name and nothing to open. */
function Strangers({ places, kind }: { places: CemeteryLayout["strangers"]; kind: CemeteryKind }) {
  if (!places.length) return null;
  if (kind === "martyrs") return <StarStones places={places} />;
  if (kind === "unclaimed")
    return (
      <Instances limit={places.length} castShadow receiveShadow>
        <sphereGeometry args={[1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#6f8a45" roughness={1} />
        {places.map(({ x, z }) => (
          <Instance key={`${x} ${z}`} position={[x, 0, z]} scale={[0.7, 0.45, 1]} />
        ))}
      </Instances>
    );
  return (
    <>
      <Instances limit={places.length} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.34, 2.5]} />
        <meshStandardMaterial color="#b7b1a6" roughness={0.95} />
        {places.map(({ x, z }) => (
          <Instance key={`${x} ${z}`} position={[x, 0.17, z]} />
        ))}
      </Instances>
      <Instances limit={places.length} castShadow>
        <boxGeometry args={[0.9, 1.1, 0.16]} />
        <meshStandardMaterial color="#a39d92" roughness={0.95} />
        {places.map(({ x, z }) => (
          <Instance key={`${x} ${z}`} position={[x, 0.85, z - 1.1]} />
        ))}
      </Instances>
    </>
  );
}

function Ground({ width, depth, size, rows, altarZ, floor }: { floor: AreaDesign["floor"]; width: number; depth: number; size: number; rows: number[]; altarZ: number | null }) {
  const [grass, path] = useTexture(["/textures/grass.webp", "/textures/marble.webp"], (textures) => {
    const [lawn, stone] = textures as unknown as Array<import("three").Texture>;
    lawn.wrapS = lawn.wrapT = RepeatWrapping;
    lawn.repeat.set(40, 40);
    stone.wrapS = stone.wrapT = RepeatWrapping;
  });
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[Math.max(140, size * 1.7), 48]} />
        <meshStandardMaterial map={grass} color="#dcf5b0" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, depth / 2 + 4]} receiveShadow>
        <planeGeometry args={[3, 13]} />
        <meshStandardMaterial map={path} roughness={0.9} />
      </mesh>
      <Floor design={floor} width={width} depth={depth} />
      {/* On grass, a paved path in front of every row. */}
      {floor.style === "grass" && rows.map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, z + 2.35]} receiveShadow>
          <planeGeometry args={[width - 3, 0.9]} />
          <meshStandardMaterial map={path} color="#d9d2c4" roughness={0.95} />
        </mesh>
      ))}
      {floor.style === "grass" && altarZ !== null && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, (altarZ + depth / 2) / 2 - 1]} receiveShadow>
          <planeGeometry args={[6, depth / 2 - altarZ + 2]} />
          <meshStandardMaterial map={path} color="#d9d2c4" roughness={0.95} />
        </mesh>
      )}
    </>
  );
}

function SceneContent({ title, tombs, plan, design, north, region, kind, view, steps, selectedId, onSelect, light, reducedMotion, visitors, pose, shadows }: CemeterySceneProps & { shadows: boolean }) {
  const walking = view === "walk";
  const night = light === "night";
  const sky = SKY[light];
  const controls = useRef<CameraControls>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const behind = kind === "martyrs" ? MONUMENT_DEPTH : 0;
  const layout = useMemo(() => (plan ? layoutPlan(plan, tombs, behind, design) : layoutCemetery(tombs, behind, design)), [plan, tombs, behind, design]);
  const { spots, strangers, built, width, depth, altarZ } = layout;
  /** What stands on a plot that is kept for somebody. */
  const empty = useMemo<PlacedTomb>(
    () => ({ id: "", name: "", lines: [], row: 0, order: 0, line: 0, prepared: true, style: design.tomb.style ?? "slab", options: { ...PLAIN, color: design.tomb.color } }),
    [design.tomb],
  );
  const size = Math.max(width, depth);
  const rows = useMemo(() => [...new Set([...spots, ...strangers, ...built].map(({ z }) => z))], [spots, strangers, built]);
  const selected = spots.find(({ tomb }) => tomb.id === selectedId);
  // The details cover the right side of a wide view.
  const wide = useThree(({ size }) => size.width > 640);
  const tall = useThree(({ size }) => size.height > size.width);
  const aspect = useThree(({ size }) => size.width / size.height);
  // High enough to see the walls all around.
  const high = (Math.max(depth, width / aspect) / (2 * Math.tan((FOV * Math.PI) / 360))) * 1.12 + 4;
  const above = view === "above" && !selectedId;
  const hovered = spots.find(({ tomb }) => tomb.id === hoveredId);

  // Only the graves of the family can be looked at closely.
  const nearest = selected || view === "altar" ? 2.5 : 11;

  const back = selected ? Math.max((heightOf(selected.tomb) - 2.1) * 1.25, isForTwo(selected.tomb.style) ? 2.4 : 0) : 0;
  // Close to a grave in the front row the viewer stands under the roof of the gate.
  const viewer = selected ? selected.z + 4.6 + back : view === "altar" && altarZ !== null ? altarZ + ALTAR_VIEW : null;
  const underGate = !walking && viewer !== null && viewer > depth / 2 - 2;

  // Walk up to the chosen grave, or step back to see them all.
  useEffect(() => {
    if (walking) return;
    const smooth = !reducedMotion;
    if (selected) {
      void controls.current?.setLookAt(
        selected.x + (wide ? 1.6 : 0.7),
        // Over the headstone of the row in front.
        3.1 + back * 0.8,
        selected.z + 4.6 + back,
        selected.x + (wide ? 1.1 : 0),
        wide ? 0.6 : 0.9,
        selected.z - 0.6,
        smooth,
      );
    } else if (view === "above") {
      void controls.current?.setLookAt(0, high, 0.01, 0, 0, 0, smooth);
    } else if (view === "altar" && altarZ !== null) {
      void controls.current?.setLookAt(1.2, 2.4, altarZ + ALTAR_VIEW, 0, 1.4, altarZ, smooth);
    } else if (view === "gate") {
      void controls.current?.setLookAt(0, 2.1, depth / 2 + (tall ? 15 : 10), 0, 2, 0, smooth);
    } else {
      // A tall screen sees less to the sides.
      const distance = Math.max(depth, width) * (tall ? 1.3 : 1);
      if (spots.every(({ z }) => z === spots[0]?.z)) {
        // A single row stands right behind the gate, whose roof would hide it
        // from above: look in through the gate instead.
        void controls.current?.setLookAt(width * 0.12, 4.4, depth / 2 + distance * 0.7, 0, 2.2, 0, smooth);
      } else {
        void controls.current?.setLookAt(width * 0.3, 2 + distance * 0.5, depth * 0.3 + distance * 0.75, 0, 0.5, 0, smooth);
      }
    }
  }, [selected, back, spots, width, depth, wide, tall, reducedMotion, walking, view, high, altarZ]);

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

  return (
    <>
      <color attach="background" args={[sky.air]} />
      <fog attach="fog" args={[sky.air, Math.max(40, size, above ? high : 0), Math.max(105, size * 2.8, above ? high * 2.5 : 0)]} />
      <hemisphereLight args={[sky.from, sky.ground, sky.glow]} />
      <directionalLight
        position={sky.at}
        intensity={sky.strength}
        color={sky.sun}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        shadow-camera-far={90}
      />

      <Ground width={width} depth={depth} size={size} rows={rows} altarZ={altarZ} floor={design.floor} />
      <Strangers places={built.length > MAX_BUILT ? [...strangers, ...built.slice(MAX_BUILT)] : strangers} kind={kind} />
      {built.slice(0, MAX_BUILT).map(({ x, z }) => (
        <group key={`${x} ${z}`} position={[x, 0, z]}>
          <Tomb tomb={empty} night={night} />
        </group>
      ))}
      {design.facing !== null && <NorthStone facing={design.facing} label={north} position={[5, 0.02, depth / 2 + 3]} />}
      {kind === "martyrs" && <Monument z={-depth / 2 + 5.5} night={night} />}
      <Enclosure title={title} region={region} fence={design.fence} width={width} depth={depth} gateless={underGate || !design.gate} />
      <Trees width={width} depth={depth} />
      {altarZ !== null && <Altar z={altarZ} design={design.altar} burning={tombs.some(({ burning }) => burning)} night={night} />}

      {spots.map(({ tomb, x, z }) => (
        <group
          key={tomb.id}
          position={[x, 0, z]}
          onClick={(event) => select(event, tomb.id)}
          onPointerOver={(event) => {
            event.stopPropagation();
            setHoveredId(tomb.id);
          }}
          onPointerOut={() => setHoveredId((id) => (id === tomb.id ? null : id))}
        >
          <Tomb tomb={tomb} night={night} highlighted={tomb.id === selectedId || tomb.id === hoveredId} />
        </group>
      ))}

      {hovered && hovered !== selected && !above && (
        <Html position={[hovered.x, heightOf(hovered.tomb) + 0.4, hovered.z]} center style={{ pointerEvents: "none" }}>
          <span className="whitespace-nowrap rounded-full bg-stone-900/85 px-3 py-1 text-xs font-semibold text-white">
            {[hovered.tomb.name, hovered.tomb.partner?.name].filter(Boolean).join(" · ")}
          </span>
        </Html>
      )}

      {above && spots.length <= MAX_NAMES && spots.map(({ tomb, x, z }) => (
        <Html key={tomb.id} position={[x, 0.5, z + 1.9]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
          <span className="whitespace-nowrap rounded-full bg-stone-900/80 px-2 py-0.5 text-[11px] font-semibold text-white">{tomb.name}</span>
        </Html>
      ))}

      <Visitors visitors={visitors} layout={layout} selected={selected} walking={walking} poseRef={pose} still={reducedMotion} />

      {walking ? (
        <Walk layout={layout} held={steps} selected={selected} />
      ) : (
        <CameraControls
          ref={controls}
          makeDefault
          minDistance={nearest}
          maxDistance={Math.max(70, size * 1.6, high * 1.2)}
          maxPolarAngle={Math.PI / 2 - 0.05}
          smoothTime={0.45}
          // No sliding sideways from the chosen grave to a stranger's.
          mouseButtons-right={selected ? ACTION.NONE : ACTION.TRUCK}
          touches-two={selected ? ACTION.TOUCH_DOLLY : ACTION.TOUCH_DOLLY_TRUCK}
        />
      )}
    </>
  );
}

export default function CemeteryScene(props: CemeterySceneProps) {
  const quality = useSceneQuality(1.75);
  return (
    <Canvas
      shadows
      dpr={quality.dpr}
      frameloop={props.reducedMotion ? "demand" : "always"}
      camera={{ fov: FOV, position: [8, 18, 40] }}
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
