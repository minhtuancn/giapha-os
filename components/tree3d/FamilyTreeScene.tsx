"use client";

import { Billboard, CameraControls } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Color, DoubleSide, type Group, type InstancedMesh, Object3D, QuadraticBezierCurve3, TubeGeometry, Vector3 } from "three";
import { createCanvasTexture, pageFont, wrapText } from "@/components/three/canvasText";
import { SceneSpeed, useSceneQuality } from "@/components/three/quality";
import type { Limb, TreeLayout3D, TreeNode3D } from "@/lib/tree3d/layout";
import type { Person } from "@/types";

interface FamilyTreeSceneProps {
  layout: TreeLayout3D;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Bumped to look at the whole tree again. */
  resetKey: number;
  spinning: boolean;
  /** The tree as it was in this year; all of it when left out. */
  year?: number;
  night: boolean;
  reducedMotion: boolean;
  generationLabel: (depth: number) => string;
  /** A picture on a page: it turns, but leaves scrolling and taps to the page. */
  decorative?: boolean;
}

const FOV = 45;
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
  onSelect: (id: string) => void;
}

/** Kept as it is while the years pass. */
const Card = memo(function Card({ person, generation, night, scale, selected, onSelect }: CardProps) {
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
      scale={selected ? 1.25 : hovered ? 1.12 : 1}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        if (event.delta < 6) onSelect(person.id);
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

const SEGMENTS = 14;
const SIDES = 8;

/** A tube along the limb that gets thinner from one end to the other. */
function limbGeometry({ start, bend, end, startRadius, endRadius }: Limb) {
  const curve = new QuadraticBezierCurve3(new Vector3(...start), new Vector3(...bend), new Vector3(...end));
  const geometry = new TubeGeometry(curve, SEGMENTS, 1, SIDES);
  const position = geometry.attributes.position;
  const center = new Vector3();
  const point = new Vector3();
  for (let ring = 0; ring <= SEGMENTS; ring++) {
    const along = ring / SEGMENTS;
    curve.getPointAt(along, center);
    const radius = startRadius + (endRadius - startRadius) * along;
    for (let side = 0; side <= SIDES; side++) {
      const index = ring * (SIDES + 1) + side;
      point.fromBufferAttribute(position, index).sub(center).multiplyScalar(radius).add(center);
      position.setXYZ(index, point.x, point.y, point.z);
    }
  }
  geometry.computeBoundingSphere();
  return geometry;
}

/** The trunk and branches, grown as far as they were in the year shown. */
function Wood({ limbs, year, night }: { limbs: Limb[]; year: number; night: boolean }) {
  const tubes = useMemo(() => limbs.map((limb) => ({ limb, geometry: limbGeometry(limb) })), [limbs]);
  useEffect(() => () => tubes.forEach(({ geometry }) => geometry.dispose()), [tubes]);
  const invalidate = useThree((state) => state.invalidate);

  useLayoutEffect(() => {
    for (const { limb, geometry } of tubes) {
      const grown = limb.toYear > limb.fromYear ? (year - limb.fromYear) / (limb.toYear - limb.fromYear) : Number(year >= limb.toYear);
      const rings = Math.round(Math.min(1, Math.max(0, grown)) * SEGMENTS);
      geometry.setDrawRange(0, rings * SIDES * 6);
    }
    invalidate();
  }, [tubes, year, invalidate]);

  return tubes.map(({ limb, geometry }) => (
    <group key={limb.id} visible={year > limb.fromYear || year >= limb.toYear}>
      <mesh geometry={geometry} raycast={() => null}>
        <meshStandardMaterial color={night ? "#8a6a4c" : "#7a5637"} roughness={0.9} />
      </mesh>
      {/* Knots close the open ends where wood divides. */}
      <mesh position={limb.start} raycast={() => null}>
        <sphereGeometry args={[limb.startRadius, 10, 8]} />
        <meshStandardMaterial color={night ? "#8a6a4c" : "#7a5637"} roughness={0.9} />
      </mesh>
      <mesh position={limb.end} visible={year >= limb.toYear} raycast={() => null}>
        <sphereGeometry args={[limb.endRadius, 10, 8]} />
        <meshStandardMaterial color={night ? "#8a6a4c" : "#7a5637"} roughness={0.9} />
      </mesh>
    </group>
  ));
}

const LEAF_COLORS = ["#4d7c4a", "#6c9d58", "#8fb768"];
const MAX_LEAVES = 4000;

/** Leaves along the twigs, thickest around everyone who has no children yet. */
function Leaves({ nodes, year, night }: { nodes: TreeNode3D[]; year: number; night: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  // Oldest first, so that an earlier year is a shorter list.
  const leaves = useMemo(() => {
    const twigs = nodes.filter(({ depth, weight }) => depth > 1 || (depth > 0 && weight === 1)).sort((a, b) => a.year - b.year);
    const each = Math.min(26, Math.floor(MAX_LEAVES / Math.max(1, twigs.length)));
    return twigs.flatMap(({ position: [x, y, z], weight, year: born }, tip) =>
      Array.from({ length: weight === 1 ? each : Math.ceil(each / 2) }, (_, index) => {
        const angle = index * 2.4 + tip;
        const reach = 0.5 + ((index * 37 + tip * 17) % 23) / 16;
        return {
          year: born,
          position: [x + Math.cos(angle) * reach, y + 0.45 + ((index * 53 + tip * 7) % 19) / 14, z + Math.sin(angle) * reach] as const,
          rotation: [angle, angle * 1.7, angle * 0.6] as const,
          color: LEAF_COLORS[(index + tip) % LEAF_COLORS.length],
        };
      }),
    );
  }, [nodes]);

  useLayoutEffect(() => {
    if (!mesh.current) return;
    const leaf = new Object3D();
    const color = new Color();
    leaves.forEach(({ position, rotation, color: name }, index) => {
      leaf.position.set(...position);
      leaf.rotation.set(...rotation);
      leaf.scale.set(0.85, 1.6, 1);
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
    <instancedMesh key={leaves.length} ref={mesh} args={[undefined, undefined, leaves.length]} frustumCulled={false} raycast={() => null}>
      <circleGeometry args={[0.2, 5]} />
      <meshStandardMaterial side={DoubleSide} roughness={0.9} emissive={night ? "#1c3a22" : "#000000"} />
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
      <mesh raycast={() => null}>
        <sphereGeometry args={[0.14, 12, 8]} />
        <meshBasicMaterial color="#14b8a6" transparent opacity={reached ? 1 : 0.3} />
      </mesh>
      <Billboard>
        <mesh position={[-1.3, 0, 0]} raycast={() => null}>
          <planeGeometry args={[2.1, 0.7]} />
          <meshBasicMaterial map={texture} transparent opacity={reached ? 1 : 0.35} toneMapped={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

const inFront = (weight: number) => 0.7 + Math.sqrt(weight) * 0.1;

function SceneContent({ layout, selectedId, onSelect, resetKey, spinning, year = layout.lastYear, night, reducedMotion, generationLabel, decorative }: FamilyTreeSceneProps) {
  const { nodes, limbs, marks, height, radius } = layout;
  const controls = useRef<CameraControls>(null);
  const turning = useRef<Group>(null);
  const aspect = useThree(({ size }) => size.width / size.height);
  const widest = Math.max(4, radius);
  const scaleX = -(widest + 1.8);
  const foot = Math.max(0.3, (limbs[0]?.startRadius ?? 0.2) * 1.05);
  const spin = spinning && !selectedId && !reducedMotion;

  useFrame((_, delta) => {
    if (spin && turning.current) turning.current.rotation.y += Math.min(delta, 0.1) * 0.08;
  });

  // Fit the tree, also on a narrow phone.
  useEffect(() => {
    const half = Math.atan(Math.tan(((FOV / 2) * Math.PI) / 180) * Math.max(0.85, aspect));
    const distance = Math.max((widest + 3.5) / Math.sin(half), height * 1.2 + widest);
    void controls.current?.setLookAt(0, height * 0.5 + distance * 0.12, distance, 0, height * 0.42, 0, !reducedMotion);
  }, [height, widest, aspect, resetKey, reducedMotion]);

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
      {!decorative && <color attach="background" args={[night ? "#1a1714" : "#f3f6f0"]} />}
      <hemisphereLight args={["#ffffff", night ? "#3b2f25" : "#a3b18a", night ? 1.2 : 2]} />
      <directionalLight position={[10, 18, 12]} intensity={night ? 1 : 1.8} color="#fff1da" />

      <group ref={turning}>
        <mesh position={[0, -1.25, 0]}>
          <cylinderGeometry args={[foot, foot * 1.9, 2.5, 18]} />
          <meshStandardMaterial color={night ? "#8a6a4c" : "#7a5637"} roughness={0.9} />
        </mesh>
        <mesh position={[0, -2.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[Math.max(4, widest * 0.6), 64]} />
          <meshStandardMaterial color={night ? "#2f3d2b" : "#b7cf92"} roughness={1} />
        </mesh>
        <Wood limbs={limbs} year={year} night={night} />
        <Leaves nodes={nodes} year={year} night={night} />
        {nodes.map(({ person, spouses, position, depth, weight, year: born, spouseYear }) => (
          <Billboard key={person.id} position={position} visible={born <= year}>
            {/* Hangs under its place on the branch, in front of the wood. */}
            <group position={[0, -0.6, inFront(weight)]}>
              <Card person={person} generation={generationLabel(depth)} night={night} scale={scale} selected={person.id === selectedId} onSelect={onSelect} />
            </group>
            {spouses.map((spouse, index) => (
              <group key={spouse.id} visible={spouseYear <= year} position={[0, -0.6 - (CARD.height * 0.92 + index * CARD.height * 0.8), inFront(weight) - 0.02]} scale={0.8}>
                <Card person={spouse} generation="" night={night} scale={scale * 0.75} selected={spouse.id === selectedId} onSelect={onSelect} />
              </group>
            ))}
          </Billboard>
        ))}
      </group>

      {/* The scale stands still while the tree turns. */}
      {!decorative && marks.length > 0 && (
        <mesh position={[scaleX, height / 2, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.03, 0.03, height, 6]} />
          <meshBasicMaterial color="#14b8a6" transparent opacity={0.4} />
        </mesh>
      )}
      {!decorative && marks.map((mark) => (
        <YearMark key={mark.year} year={mark.year} height={mark.height} x={scaleX} reached={mark.year <= year} night={night} />
      ))}

      <CameraControls ref={controls} makeDefault minDistance={3} maxDistance={Math.max(60, widest * 4)} maxPolarAngle={Math.PI * 0.62} enabled={!decorative} smoothTime={0.4} />
    </>
  );
}

export default function FamilyTreeScene(props: FamilyTreeSceneProps) {
  const quality = useSceneQuality(2);
  const moving = props.spinning && !props.reducedMotion;
  return (
    <Canvas dpr={quality.dpr} frameloop={moving ? "always" : "demand"} camera={{ fov: FOV, position: [0, 14, 40], far: 600 }} style={props.decorative ? { pointerEvents: "none", touchAction: "auto" } : undefined} aria-hidden="true">
      <SceneSpeed active={moving} onSlow={quality.lower} />
      <SceneContent {...props} />
    </Canvas>
  );
}
