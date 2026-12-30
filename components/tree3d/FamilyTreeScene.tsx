"use client";

import { Billboard, CameraControls, useTexture } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { memo, type RefObject, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Color, DoubleSide, type Group, type InstancedMesh, Mesh, Object3D, QuadraticBezierCurve3, RepeatWrapping, Shape, ShapeGeometry, type Texture, TubeGeometry, Vector3,
} from "three";
import { createCanvasTexture, pageFont, wrapText } from "@/components/three/canvasText";
import type { Light } from "@/components/three/light";
import { Shutter, type TakePicture } from "@/components/three/Shutter";
import { SceneSpeed, useSceneQuality } from "@/components/three/quality";
import { CAMERA_RISE, frameTree, type Limb, type TreeLayout3D, type TreeNode3D } from "@/lib/tree3d/layout";
import type { Person } from "@/types";

/** All of it, straight from above, from the foot up, or close to the ancestor. */
export type TreeView = "whole" | "above" | "below" | "founder";

const WHOLE: { id: TreeView } = { id: "whole" };

interface FamilyTreeSceneProps {
  layout: TreeLayout3D;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** The branch pointed at or asked about; it lights up. */
  branchId?: string | null;
  onBranchHover?: (id: string | null) => void;
  /** A tap on the wood of a branch, away from the names. */
  onBranchPick?: (id: string) => void;
  /** Where to look from. A new object goes there again after the viewer moved. */
  view?: { id: TreeView };
  /** Without leaves every branch can be seen. */
  leaves?: boolean;
  spinning: boolean;
  /** The tree as it was in this year; all of it when left out. */
  year?: number;
  light: Light;
  reducedMotion: boolean;
  generationLabel: (depth: number) => string;
  /** Filled with what takes a picture of the scene. */
  shutterRef?: RefObject<TakePicture | null>;
  /** A picture on a page: it turns, but leaves scrolling and taps to the page. */
  decorative?: boolean;
}

/** The colours behind the scene, from top to bottom; the page draws the same. */
const BEHIND: Record<Light, { sky: string[]; ink: string }> = {
  day: { sky: ["#b8e6fe", "#f0f9ff", "#f7fee7"], ink: "#134e4a" },
  dusk: { sky: ["#a3b3ff", "#ffd7a8", "#fef3c6"], ink: "#431407" },
  night: { sky: ["#020618", "#0f172b", "#002c22"], ink: "#f5f5f4" },
};

const FOV = 45;
const SKY: Record<Light, { from: string; ground: string; glow: number; sun: string; strength: number; at: [number, number, number] }> = {
  day: { from: "#fffbeb", ground: "#8fa86f", glow: 1.7, sun: "#ffe8c2", strength: 2.6, at: [0.6, 1.3, 0.8] },
  dusk: { from: "#ffe0c7", ground: "#7d6b52", glow: 1.2, sun: "#ff9a54", strength: 2.9, at: [-1.1, 0.5, 0.8] },
  night: { from: "#c7d2fe", ground: "#3b2f25", glow: 1.1, sun: "#dbeafe", strength: 1.1, at: [0.6, 1.3, 0.8] },
};
/** How far the leaves reach above the highest name. */
const LEAVES = 2;
/** Height of the grass; the ancestor hangs on the trunk above it. */
const GROUND = -2.5;
const CARD = { width: 2.8, height: 1.05 };

const GENDER_COLORS: Record<string, { fill: string; text: string }> = {
  male: { fill: "#059669", text: "#ecfdf5" },
  female: { fill: "#e11d48", text: "#fff1f2" },
};
const OTHER_COLOR = { fill: "#78716c", text: "#fafaf9" };

/** Name plate: initial in the colour of the gender, name, years and generation. */
function drawCard(person: Person, generation: string, night: boolean, scale: number) {
  return createCanvasTexture(512 * scale, 192 * scale, (context) => {
    context.scale(scale, scale);
    const color = GENDER_COLORS[person.gender] ?? OTHER_COLOR;
    context.fillStyle = night ? "#292524" : "#fffdf8";
    context.strokeStyle = person.is_deceased ? "#a8a29e" : color.fill;
    context.lineWidth = 8;
    context.beginPath();
    context.roundRect(6, 6, 500, 180, 40);
    context.fill();
    context.stroke();

    context.fillStyle = color.fill;
    context.beginPath();
    context.arc(92, 96, 56, 0, Math.PI * 2);
    context.fill();
    const serif = pageFont("--font-playfair", "Georgia, serif");
    const sans = pageFont("--font-inter", "system-ui, sans-serif");
    context.fillStyle = color.text;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `700 58px ${serif}`;
    context.fillText(person.full_name.trim().split(/\s+/).at(-1)?.charAt(0).toUpperCase() ?? "?", 92, 100);

    context.textAlign = "left";
    context.fillStyle = night ? "#f5f5f4" : "#1c1917";
    context.font = `600 46px ${sans}`;
    const lines = wrapText(context, person.full_name, 334, 2);
    const years = person.birth_year || person.death_year
      ? `${person.birth_year ?? "?"}${person.is_deceased ? ` – ${person.death_year ?? "?"}` : ""}`
      : "";
    const details = [years, generation].filter(Boolean).join(" · ");
    const top = 96 - (lines.length * 48 + (details ? 40 : 0)) / 2 + 22;
    lines.forEach((line, index) => context.fillText(line, 162, top + index * 48, 334));
    if (details) {
      context.fillStyle = night ? "#a8a29e" : "#78716c";
      context.font = `500 34px ${sans}`;
      context.fillText(details, 162, top + lines.length * 48 - 2, 334);
    }
  });
}

interface CardProps {
  person: Person;
  generation: string;
  night: boolean;
  scale: number;
  selected: boolean;
  /** Hidden plates must not catch taps either. */
  shown: boolean;
  onSelect: (id: string) => void;
}

const noRaycast = () => {};

/** Taps, but not the end of a drag. */
const isTap = (event: ThreeEvent<MouseEvent>) => event.delta < 6;

/** Kept as it is while the years pass. */
const Card = memo(function Card({ person, generation, night, scale, selected, shown, onSelect }: CardProps) {
  const texture = useMemo(() => drawCard(person, generation, night, scale), [person, generation, night, scale]);
  useEffect(() => () => texture.dispose(), [texture]);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = "pointer";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hovered]);

  return (
    <mesh
      userData={{ plate: true }}
      raycast={shown ? Mesh.prototype.raycast : noRaycast}
      scale={selected ? 1.25 : hovered ? 1.12 : 1}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        if (isTap(event)) onSelect(person.id);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <planeGeometry args={[CARD.width, CARD.height]} />
      <meshBasicMaterial map={texture} transparent alphaTest={0.05} toneMapped={false} side={DoubleSide} />
    </mesh>
  );
});

const SEGMENTS = 18;
const SIDES = 10;
/** Room to tap a twig that is thinner than a finger. */
const TOUCH_RADIUS = 0.3;

/** The same numbers every time, so that a tree does not change its looks. */
function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Bark: ridges along the wood, drawn so that the picture repeats without a seam. */
function drawBark() {
  const size = 256;
  const texture = createCanvasTexture(size, size, (context) => {
    const random = randomFrom(7);
    context.fillStyle = "#8a6242";
    context.fillRect(0, 0, size, size);
    for (let index = 0; index < 420; index++) {
      const x = random() * size;
      const y = random() * size;
      const length = 30 + random() * 90;
      const sway = (random() - 0.5) * 14;
      const dark = random() < 0.6;
      context.strokeStyle = dark ? `rgba(58, 36, 20, ${0.15 + random() * 0.4})` : `rgba(196, 154, 112, ${0.1 + random() * 0.3})`;
      context.lineWidth = 1 + random() * (dark ? 3.5 : 2);
      for (const dx of [0, -size]) for (const dy of [-size, 0, size]) {
        context.beginPath();
        context.moveTo(x + dx, y + dy);
        context.quadraticCurveTo(x + dx + length / 2, y + dy + sway, x + dx + length, y + dy);
        context.stroke();
      }
    }
  });
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  return texture;
}

function WoodMaterial({ bark, night, lit = false }: { bark: Texture; night: boolean; lit?: boolean }) {
  return (
    <meshStandardMaterial
      map={bark}
      bumpMap={bark}
      bumpScale={2.5}
      color={night ? "#c9b29c" : "#ffffff"}
      emissive={lit ? "#d97706" : "#000000"}
      emissiveIntensity={lit ? 0.55 : 0}
      roughness={0.95}
    />
  );
}

/** A tube along the limb that gets thinner from one end to the other. */
function limbGeometry({ start, bend, end, startRadius, endRadius }: Pick<Limb, "start" | "bend" | "end" | "startRadius" | "endRadius">) {
  const curve = new QuadraticBezierCurve3(new Vector3(...start), new Vector3(...bend), new Vector3(...end));
  const geometry = new TubeGeometry(curve, SEGMENTS, 1, SIDES);
  const { position, uv } = geometry.attributes;
  const center = new Vector3();
  const point = new Vector3();
  const length = curve.getLength() / 2.5;
  const around = Math.max(1, Math.round(startRadius * 5));
  for (let ring = 0; ring <= SEGMENTS; ring++) {
    const along = ring / SEGMENTS;
    curve.getPointAt(along, center);
    const radius = startRadius + (endRadius - startRadius) * along;
    for (let side = 0; side <= SIDES; side++) {
      const index = ring * (SIDES + 1) + side;
      point.fromBufferAttribute(position, index).sub(center).multiplyScalar(radius).add(center);
      position.setXYZ(index, point.x, point.y, point.z);
      uv.setXY(index, along * length, (side / SIDES) * around);
    }
  }
  geometry.computeBoundingSphere();
  return geometry;
}

interface WoodProps {
  limbs: Limb[];
  /** Everyone on the branch that lights up. */
  lit: Set<string>;
  year: number;
  night: boolean;
  bark: Texture;
  onHover?: (id: string | null) => void;
  onPick?: (id: string) => void;
}

/** The trunk and branches, grown as far as they were in the year shown. */
function Wood({ limbs, lit, year, night, bark, onHover, onPick }: WoodProps) {
  const tubes = useMemo(
    () =>
      limbs.map((limb) => ({
        limb,
        geometry: limbGeometry(limb),
        touch: limbGeometry({ ...limb, startRadius: Math.max(TOUCH_RADIUS, limb.startRadius), endRadius: Math.max(TOUCH_RADIUS, limb.endRadius) }),
      })),
    [limbs],
  );
  useEffect(() => () => tubes.forEach(({ geometry, touch }) => { geometry.dispose(); touch.dispose(); }), [tubes]);
  const invalidate = useThree((state) => state.invalidate);

  useLayoutEffect(() => {
    for (const { limb, geometry } of tubes) {
      const grown = limb.toYear > limb.fromYear ? (year - limb.fromYear) / (limb.toYear - limb.fromYear) : Number(year >= limb.toYear);
      const rings = Math.round(Math.min(1, Math.max(0, grown)) * SEGMENTS);
      geometry.setDrawRange(0, rings * SIDES * 6);
    }
    invalidate();
  }, [tubes, year, invalidate]);

  // A name right behind the wood is what was meant.
  const onPlate = (event: ThreeEvent<MouseEvent | PointerEvent>) =>
    event.intersections.some(({ object, distance }) => object.userData.plate && distance < event.distance + 1.5);

  return tubes.map(({ limb, geometry, touch }) => {
    const { personId } = limb;
    const glows = personId !== null && lit.has(personId);
    return (
      <group key={limb.id} visible={year > limb.fromYear || year >= limb.toYear}>
        <mesh geometry={geometry} raycast={noRaycast} castShadow receiveShadow>
          <WoodMaterial bark={bark} night={night} lit={glows} />
        </mesh>
        {/* Knots close the open ends where wood divides. */}
        <mesh position={limb.start} raycast={noRaycast} castShadow>
          <sphereGeometry args={[limb.startRadius, 12, 10]} />
          <WoodMaterial bark={bark} night={night} lit={glows} />
        </mesh>
        <mesh position={limb.end} visible={year >= limb.toYear} raycast={noRaycast}>
          <sphereGeometry args={[limb.endRadius, 12, 10]} />
          <WoodMaterial bark={bark} night={night} lit={glows} />
        </mesh>
        {personId && onPick && year >= limb.toYear && (
          <mesh
            geometry={touch}
            onClick={(event) => {
              if (onPlate(event)) return;
              event.stopPropagation();
              if (isTap(event)) onPick(personId);
            }}
            onPointerMove={(event) => {
              if (onPlate(event)) return onHover?.(null);
              event.stopPropagation();
              onHover?.(personId);
            }}
            onPointerOut={() => onHover?.(null)}
          >
            <meshBasicMaterial visible={false} />
          </mesh>
        )}
      </group>
    );
  });
}

/** Roots that hold the trunk in the grass. */
function Roots({ foot, night, bark }: { foot: number; night: boolean; bark: Texture }) {
  const roots = useMemo(() => {
    const random = randomFrom(31);
    return Array.from({ length: 7 }, (_, index) => {
      const angle = (index / 7) * Math.PI * 2 + random() * 0.5;
      const reach = foot * (3 + random() * 2);
      const x = Math.cos(angle);
      const z = Math.sin(angle);
      return limbGeometry({
        start: [x * foot * 0.5, GROUND + 1.1, z * foot * 0.5],
        bend: [x * foot * 1.5, GROUND + 0.1, z * foot * 1.5],
        end: [x * reach, GROUND - 0.12, z * reach],
        startRadius: foot * 0.55,
        endRadius: foot * 0.12,
      });
    });
  }, [foot]);
  useEffect(() => () => roots.forEach((geometry) => geometry.dispose()), [roots]);

  return roots.map((geometry, index) => (
    <mesh key={index} geometry={geometry} raycast={noRaycast} castShadow receiveShadow>
      <WoodMaterial bark={bark} night={night} />
    </mesh>
  ));
}

/** A lawn that fades into the background. */
function Lawn({ radius, night }: { radius: number; night: boolean }) {
  const grass = useTexture("/textures/grass.webp", (texture) => {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(7, 7);
  });
  const fade = useMemo(
    () =>
      createCanvasTexture(256, 256, (context) => {
        const gradient = context.createRadialGradient(128, 128, 60, 128, 128, 127);
        gradient.addColorStop(0, "#ffffff");
        gradient.addColorStop(1, "#000000");
        context.fillStyle = gradient;
        context.fillRect(0, 0, 256, 256);
      }),
    [],
  );
  useEffect(() => () => fade.dispose(), [fade]);

  return (
    <mesh position={[0, GROUND, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast} receiveShadow>
      <circleGeometry args={[radius, 64]} />
      <meshStandardMaterial map={grass} alphaMap={fade} transparent depthWrite={false} color={night ? "#5f7a5a" : "#d3f5a8"} emissive={night ? "#0c1a0e" : "#4d7a2a"} emissiveIntensity={0.45} roughness={1} />
    </mesh>
  );
}

const LEAF_COLORS = ["#3f7d3a", "#569648", "#74ab4f", "#97c05c", "#c3cf63"];
const MAX_LEAVES = 7000;

function drawLeaf() {
  const shape = new Shape();
  shape.moveTo(0, -0.3);
  shape.quadraticCurveTo(0.2, -0.05, 0, 0.34);
  shape.quadraticCurveTo(-0.2, -0.05, 0, -0.3);
  return new ShapeGeometry(shape, 4);
}

/** Leaves in a crown over every twig, thickest around those without children yet. */
function Leaves({ nodes, year, night }: { nodes: TreeNode3D[]; year: number; night: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  const shape = useMemo(() => drawLeaf(), []);
  useEffect(() => () => shape.dispose(), [shape]);
  // Oldest first, so that an earlier year is a shorter list.
  const leaves = useMemo(() => {
    const random = randomFrom(97);
    const twigs = nodes.filter(({ depth, weight }) => depth > 1 || (depth > 0 && weight === 1)).sort((a, b) => a.year - b.year);
    const each = Math.min(64, Math.floor(MAX_LEAVES / Math.max(1, twigs.length)));
    return twigs.flatMap(({ position: [x, y, z], weight, year: born }) =>
      Array.from({ length: weight === 1 ? each : Math.ceil(each / 3) }, () => {
        // Even over a flattened ball that rests on the end of the twig.
        const angle = random() * Math.PI * 2;
        const rise = random() * 2 - 1;
        const out = 1.45 * Math.cbrt(0.15 + random() * 0.85);
        const flat = Math.sqrt(1 - rise * rise) * out;
        return {
          year: born,
          position: [x + Math.cos(angle) * flat, y + 0.75 + rise * out * 0.6, z + Math.sin(angle) * flat] as const,
          rotation: [random() * 2 - 1, random() * Math.PI * 2, random() * 2 - 1] as const,
          size: 0.75 + random() * 0.6,
          // Lighter on top, where the sun is.
          color: LEAF_COLORS[Math.min(LEAF_COLORS.length - 1, Math.floor(((rise + 1) / 2) * 3 + random() * 2))],
        };
      }),
    );
  }, [nodes]);

  useLayoutEffect(() => {
    if (!mesh.current) return;
    const leaf = new Object3D();
    const color = new Color();
    leaves.forEach(({ position, rotation, size, color: name }, index) => {
      leaf.position.set(...position);
      leaf.rotation.set(...rotation);
      leaf.scale.setScalar(size);
      leaf.updateMatrix();
      mesh.current!.setMatrixAt(index, leaf.matrix);
      mesh.current!.setColorAt(index, color.set(name));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [leaves]);

  useLayoutEffect(() => {
    if (!mesh.current) return;
    const later = leaves.findIndex((leaf) => leaf.year > year);
    mesh.current.count = later === -1 ? leaves.length : later;
    invalidate();
  }, [leaves, year, invalidate]);

  if (leaves.length === 0) return null;
  return (
    <instancedMesh key={leaves.length} ref={mesh} args={[shape, undefined, leaves.length]} frustumCulled={false} raycast={noRaycast} castShadow>
      <meshStandardMaterial side={DoubleSide} roughness={0.7} emissive={night ? "#1c3a22" : "#2f4a1c"} emissiveIntensity={night ? 1 : 0.35} />
    </instancedMesh>
  );
}

/** A year on the scale beside the tree. */
function YearMark({ year, height, x, reached, night }: { year: number; height: number; x: number; reached: boolean; night: boolean }) {
  const texture = useMemo(
    () =>
      createCanvasTexture(192, 64, (context) => {
        context.fillStyle = night ? "#5eead4" : "#0f766e";
        context.font = `600 40px ${pageFont("--font-inter", "system-ui, sans-serif")}`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(String(year), 96, 34, 188);
      }),
    [year, night],
  );
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group position={[x, height, 0]}>
      <mesh raycast={noRaycast}>
        <sphereGeometry args={[0.14, 12, 8]} />
        <meshBasicMaterial color="#14b8a6" transparent opacity={reached ? 1 : 0.3} />
      </mesh>
      <Billboard>
        <mesh position={[-1.3, 0, 0]} raycast={noRaycast}>
          <planeGeometry args={[2.1, 0.7]} />
          <meshBasicMaterial map={texture} transparent opacity={reached ? 1 : 0.35} toneMapped={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

const inFront = (weight: number) => 0.7 + Math.sqrt(weight) * 0.1;

function SceneContent({
  layout, selectedId, onSelect, branchId = null, onBranchHover, onBranchPick, view = WHOLE, leaves = true, spinning, year = layout.lastYear, light, reducedMotion, generationLabel, decorative, shadows,
}: FamilyTreeSceneProps & { shadows: boolean }) {
  const { nodes, limbs, marks, height, radius } = layout;
  const night = light === "night";
  const sky = SKY[light];
  const controls = useRef<CameraControls>(null);
  const turning = useRef<Group>(null);
  const aspect = useThree(({ size }) => size.width / size.height);
  const widest = Math.max(4, radius);
  const scaleX = -(widest + 1.8);
  const bark = useMemo(() => drawBark(), []);
  useEffect(() => () => bark.dispose(), [bark]);
  // Parents come before their children in the list.
  const lit = useMemo(() => {
    const branch = new Set<string>();
    if (branchId) for (const { person, parentId } of nodes) if (person.id === branchId || (parentId && branch.has(parentId))) branch.add(person.id);
    return branch;
  }, [nodes, branchId]);
  const reach = widest + height;
  const foot = Math.max(0.3, (limbs[0]?.startRadius ?? 0.2) * 1.05);
  const spin = spinning && !selectedId && !branchId && !reducedMotion;

  useFrame((_, delta) => {
    if (spin && turning.current) turning.current.rotation.y += Math.min(delta, 0.1) * 0.08;
  });

  // Fit the tree, also on a narrow phone, above the timeline at the bottom of the picture.
  useEffect(() => {
    const look = (from: [number, number, number], to: [number, number, number]) => void controls.current?.setLookAt(...from, ...to, !reducedMotion);
    const slope = Math.tan(((FOV / 2) * Math.PI) / 180);
    // A little to the front of the middle, above the timeline.
    if (view.id === "above") return look([0, height + (widest + 2) / (slope * Math.min(1, aspect)), widest * 0.2 + 0.01], [0, height / 2, widest * 0.2]);
    if (view.id === "founder") return look([0, 0, 8 / Math.min(1, aspect * 1.4)], [0, -1, 0]);
    const points = nodes.map(({ position: [x, y, z] }) => ({ reach: Math.hypot(x, z) + LEAVES * 0.6, y: y + LEAVES }));
    points.push({ reach: -scaleX + 1, y: height });
    const { distance, middle } = frameTree(points, slope, aspect, decorative ? -0.85 : -0.4);
    if (view.id === "below") return look([distance * 0.2, GROUND + 1.6, distance * 0.62], [0, height * 0.42, 0]);
    look([0, middle + distance * CAMERA_RISE, distance], [0, middle, 0]);
  }, [nodes, height, scaleX, widest, aspect, view, reducedMotion, decorative]);

  useEffect(() => {
    const node = nodes.find(({ person, spouses }) => person.id === selectedId || spouses.some(({ id }) => id === selectedId));
    if (!node || !turning.current) return;
    const target = turning.current.localToWorld(new Vector3(...node.position));
    const away = new Vector3(target.x, 0, target.z);
    if (away.lengthSq() < 0.01) away.set(0, 0, 1);
    away.normalize().multiplyScalar(6.5);
    void controls.current?.setLookAt(target.x + away.x, target.y + 1.5, target.z + away.z, target.x, target.y - 0.3, target.z, !reducedMotion);
  }, [selectedId, nodes, reducedMotion]);

  // Small plates for large families, to stay within the memory of a phone.
  const scale = nodes.length > 200 ? 0.5 : 1;

  return (
    <>
      <hemisphereLight args={[sky.from, sky.ground, sky.glow]} />
      <directionalLight
        key={reach}
        position={[reach * sky.at[0], reach * sky.at[1], reach * sky.at[2]]}
        intensity={sky.strength}
        color={sky.sun}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.05}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-far={reach * 4}
      />

      <group ref={turning}>
        <mesh position={[0, GROUND / 2, 0]} raycast={noRaycast} castShadow receiveShadow>
          <cylinderGeometry args={[foot, foot * 1.35, -GROUND, 20]} />
          <WoodMaterial bark={bark} night={night} />
        </mesh>
        <Roots foot={foot} night={night} bark={bark} />
        <Suspense fallback={null}>
          <Lawn radius={Math.max(8, widest * 1.15)} night={night} />
        </Suspense>
        <Wood limbs={limbs} lit={lit} year={year} night={night} bark={bark} onHover={onBranchHover} onPick={onBranchPick} />
        {leaves && <Leaves nodes={nodes} year={year} night={night} />}
        {nodes.map(({ person, spouses, position, depth, weight, year: born, spouseYear, bare }) => !bare && (
          <Billboard key={person.id} position={position} visible={born <= year}>
            {/* Hangs under its place on the branch, in front of the wood. */}
            <group position={[0, -0.6, inFront(weight)]}>
              <Card person={person} generation={generationLabel(depth)} night={night} scale={scale} selected={person.id === selectedId} shown={born <= year} onSelect={onSelect} />
            </group>
            {spouses.map((spouse, index) => (
              <group key={spouse.id} visible={spouseYear <= year} position={[0, -0.6 - (CARD.height * 0.92 + index * CARD.height * 0.8), inFront(weight) - 0.02]} scale={0.8}>
                <Card person={spouse} generation="" night={night} scale={scale * 0.75} selected={spouse.id === selectedId} shown={spouseYear <= year} onSelect={onSelect} />
              </group>
            ))}
          </Billboard>
        ))}
      </group>

      {/* The scale stands still while the tree turns. */}
      {!decorative && marks.length > 0 && (
        <mesh position={[scaleX, height / 2, 0]} raycast={noRaycast}>
          <cylinderGeometry args={[0.03, 0.03, height, 6]} />
          <meshBasicMaterial color="#14b8a6" transparent opacity={0.4} />
        </mesh>
      )}
      {!decorative && marks.map((mark) => (
        <YearMark key={mark.year} year={mark.year} height={mark.height} x={scaleX} reached={mark.year <= year} night={night} />
      ))}

      <CameraControls ref={controls} makeDefault minDistance={3} maxDistance={Math.max(60, widest * 8 + 30)} maxPolarAngle={Math.PI * (view.id === "below" ? 0.85 : 0.62)} enabled={!decorative} smoothTime={0.4} />
    </>
  );
}

export default function FamilyTreeScene(props: FamilyTreeSceneProps) {
  const quality = useSceneQuality(2);
  const moving = props.spinning && !props.reducedMotion;
  return (
    <Canvas shadows dpr={quality.dpr} frameloop={moving ? "always" : "demand"} camera={{ fov: FOV, position: [0, 14, 40], far: 600 }} style={props.decorative ? { pointerEvents: "none", touchAction: "auto" } : undefined} aria-hidden="true">
      <SceneSpeed active={moving} onSlow={quality.lower} />
      <SceneContent {...props} shadows={quality.shadows} />
      {props.shutterRef && <Shutter shutterRef={props.shutterRef} {...BEHIND[props.light]} />}
    </Canvas>
  );
}
