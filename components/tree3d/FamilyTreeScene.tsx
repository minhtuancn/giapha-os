"use client";

import { Billboard, CameraControls, Instance, Instances } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { DoubleSide, type Group, QuadraticBezierCurve3, TubeGeometry, Vector3 } from "three";
import { createCanvasTexture, pageFont, wrapText } from "@/components/three/canvasText";
import { SceneSpeed, useSceneQuality } from "@/components/three/quality";
import { LEVEL_HEIGHT, type TreeLayout3D, type TreeNode3D } from "@/lib/tree3d/layout";
import type { Person } from "@/types";

interface FamilyTreeSceneProps {
  layout: TreeLayout3D;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Bumped to look at the whole tree again. */
  resetKey: number;
  spinning: boolean;
  night: boolean;
  reducedMotion: boolean;
  generationLabel: (depth: number) => string;
  /** A picture on a page: it turns, but leaves scrolling and taps to the page. */
  decorative?: boolean;
}

const CARD = { width: 2.8, height: 1.05 };

const GENDER_COLORS: Record<string, { fill: string; text: string }> = {
  male: { fill: "#059669", text: "#ecfdf5" },
  female: { fill: "#e11d48", text: "#fff1f2" },
};
const OTHER_COLOR = { fill: "#78716c", text: "#fafaf9" };

/** Name plate: initial in the colour of the gender, name and years. */
function drawCard(person: Person, night: boolean, scale: number) {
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
    const top = 96 - (lines.length * 48 + (years ? 40 : 0)) / 2 + 22;
    lines.forEach((line, index) => context.fillText(line, 162, top + index * 48, 334));
    if (years) {
      context.fillStyle = night ? "#a8a29e" : "#78716c";
      context.font = `500 34px ${sans}`;
      context.fillText(years, 162, top + lines.length * 48 - 2);
    }
  });
}

interface CardProps {
  person: Person;
  night: boolean;
  scale: number;
  selected: boolean;
  onSelect: (id: string) => void;
}

function Card({ person, night, scale, selected, onSelect }: CardProps) {
  const texture = useMemo(() => drawCard(person, night, scale), [person, night, scale]);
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
}

/** Wood from each parent to each child, thinner with every generation. */
function Branches({ nodes, night }: { nodes: TreeNode3D[]; night: boolean }) {
  const tubes = useMemo(() => {
    const byId = new Map(nodes.map((node) => [node.person.id, node]));
    return nodes.flatMap((node) => {
      const parent = node.parentId ? byId.get(node.parentId) : undefined;
      if (!parent) return [];
      const start = new Vector3(...parent.position);
      const end = new Vector3(...node.position);
      const bend = new Vector3(start.x * 0.6 + end.x * 0.4, start.y + LEVEL_HEIGHT * 0.75, start.z * 0.6 + end.z * 0.4);
      const radius = Math.max(0.035, 0.2 / node.depth);
      return [{ id: node.person.id, geometry: new TubeGeometry(new QuadraticBezierCurve3(start, bend, end), 14, radius, 7) }];
    });
  }, [nodes]);
  useEffect(() => () => tubes.forEach(({ geometry }) => geometry.dispose()), [tubes]);

  return tubes.map(({ id, geometry }) => (
    <mesh key={id} geometry={geometry}>
      <meshStandardMaterial color={night ? "#8a6a4c" : "#7a5637"} roughness={0.9} />
    </mesh>
  ));
}

/** Leaves around everyone who has no children yet. */
function Leaves({ nodes, night }: { nodes: TreeNode3D[]; night: boolean }) {
  const leaves = useMemo(() => {
    const parents = new Set(nodes.map(({ parentId }) => parentId));
    return nodes
      .filter(({ person, depth }) => depth > 0 && !parents.has(person.id))
      .slice(0, 160)
      .flatMap(({ person, position: [x, y, z] }, tip) =>
        Array.from({ length: 9 }, (_, index) => {
          const angle = index * 2.4 + tip;
          const reach = 0.4 + ((index * 37 + tip * 17) % 10) / 12;
          return {
            key: `${person.id}${index}`,
            position: [x + Math.cos(angle) * reach, y + 0.55 + ((index * 53) % 9) / 9, z + Math.sin(angle) * reach] as const,
            rotation: [angle, angle * 1.7, angle * 0.6] as const,
            color: ["#4d7c4a", "#6c9d58", "#8fb768"][(index + tip) % 3],
          };
        }),
      );
  }, [nodes]);

  if (leaves.length === 0) return null;
  return (
    <Instances key={leaves.length} limit={leaves.length} raycast={() => null}>
      <circleGeometry args={[0.2, 5]} />
      <meshStandardMaterial side={DoubleSide} roughness={0.9} emissive={night ? "#1c3a22" : "#000000"} />
      {leaves.map(({ key, position, rotation, color }) => (
        <Instance key={key} position={[...position]} rotation={[...rotation]} scale={[0.75, 1.5, 1]} color={color} />
      ))}
    </Instances>
  );
}

function GenerationRing({ radius, height, label, night }: { radius: number; height: number; label: string; night: boolean }) {
  const texture = useMemo(
    () =>
      createCanvasTexture(256, 64, (context) => {
        context.fillStyle = night ? "#5eead4" : "#0f766e";
        context.font = `600 34px ${pageFont("--font-inter", "system-ui, sans-serif")}`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(label, 128, 34, 250);
      }),
    [label, night],
  );
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group position={[0, height, 0]}>
      {radius > 0 && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <ringGeometry args={[radius - 0.03, radius + 0.03, 96]} />
          <meshBasicMaterial color="#14b8a6" transparent opacity={0.35} side={DoubleSide} />
        </mesh>
      )}
      <Billboard position={[radius + 2.6, 0.5, 0]}>
        <mesh raycast={() => null}>
          <planeGeometry args={[2.4, 0.6]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

function SceneContent({ layout, selectedId, onSelect, resetKey, spinning, night, reducedMotion, generationLabel, decorative }: FamilyTreeSceneProps) {
  const { nodes, rings } = layout;
  const controls = useRef<CameraControls>(null);
  const turning = useRef<Group>(null);
  const aspect = useThree(({ size }) => size.width / size.height);
  const height = (rings.length - 1) * LEVEL_HEIGHT;
  const widest = Math.max(4, ...rings);
  const spin = spinning && !selectedId && !reducedMotion;

  useFrame((_, delta) => {
    if (spin && turning.current) turning.current.rotation.y += Math.min(delta, 0.1) * 0.08;
  });

  // Fit the tree, also on a narrow phone.
  useEffect(() => {
    const distance = Math.max(height * 1.25, ((widest + 2) * 1.6) / Math.min(1.2, aspect)) + 5;
    void controls.current?.setLookAt(0, height * 0.5 + distance * 0.18, distance, 0, height * 0.46, 0, !reducedMotion);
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
          <cylinderGeometry args={[0.24, 0.62, 2.5, 14]} />
          <meshStandardMaterial color={night ? "#8a6a4c" : "#7a5637"} roughness={0.9} />
        </mesh>
        <mesh position={[0, -2.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[Math.max(4, widest * 0.6), 64]} />
          <meshStandardMaterial color={night ? "#2f3d2b" : "#b7cf92"} roughness={1} />
        </mesh>
        <Branches nodes={nodes} night={night} />
        <Leaves nodes={nodes} night={night} />
        {rings.map((radius, depth) => (
          <GenerationRing key={depth} radius={radius} height={depth * LEVEL_HEIGHT} label={generationLabel(depth)} night={night} />
        ))}
        {nodes.map(({ person, spouses, position }) => (
          <Billboard key={person.id} position={position}>
            {/* In front of the branch it hangs on. */}
            <group position={[0, 0, 0.6]}>
              <Card person={person} night={night} scale={scale} selected={person.id === selectedId} onSelect={onSelect} />
            </group>
            {spouses.map((spouse, index) => (
              <group key={spouse.id} position={[0, -(CARD.height * 0.92 + index * CARD.height * 0.8), 0.58]} scale={0.8}>
                <Card person={spouse} night={night} scale={scale * 0.75} selected={spouse.id === selectedId} onSelect={onSelect} />
              </group>
            ))}
          </Billboard>
        ))}
      </group>

      <CameraControls ref={controls} makeDefault minDistance={3} maxDistance={Math.max(60, widest * 4)} maxPolarAngle={Math.PI * 0.62} enabled={!decorative} smoothTime={0.4} />
    </>
  );
}

export default function FamilyTreeScene(props: FamilyTreeSceneProps) {
  const quality = useSceneQuality(2);
  const moving = props.spinning && !props.reducedMotion;
  return (
    <Canvas dpr={quality.dpr} frameloop={moving ? "always" : "demand"} camera={{ fov: 45, position: [0, 14, 40], far: 600 }} style={props.decorative ? { pointerEvents: "none", touchAction: "auto" } : undefined} aria-hidden="true">
      <SceneSpeed active={moving} onSlow={quality.lower} />
      <SceneContent {...props} />
    </Canvas>
  );
}
