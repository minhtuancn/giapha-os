"use client";

import { RoundedBox, useTexture } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { ExtrudeGeometry, LatheGeometry, RepeatWrapping, Shape, Vector2 } from "three";
import { createCanvasTexture, pageFont, wrapText } from "@/components/three/canvasText";
import { isForTwo, tombWidth, type Resident, type TombData } from "@/lib/graves/tomb";
import Incense from "./Incense";

const STONE = { width: 1.2, height: 1.55, depth: 0.16 };

/** A slab with a gently pointed, curled top. */
function headstoneGeometry() {
  const half = STONE.width / 2;
  const shoulder = STONE.height * 0.78;
  const shape = new Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, shoulder);
  shape.quadraticCurveTo(-half * 0.92, shoulder + 0.14, -half * 0.55, shoulder + 0.13);
  shape.quadraticCurveTo(-half * 0.3, shoulder + 0.15, 0, STONE.height);
  shape.quadraticCurveTo(half * 0.3, shoulder + 0.15, half * 0.55, shoulder + 0.13);
  shape.quadraticCurveTo(half * 0.92, shoulder + 0.14, half, shoulder);
  shape.lineTo(half, 0);
  shape.closePath();
  return new ExtrudeGeometry(shape, {
    depth: STONE.depth,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 2,
    curveSegments: 16,
  });
}

function urnGeometry() {
  const profile: Array<[number, number]> = [
    [0, 0], [0.2, 0], [0.22, 0.04], [0.16, 0.1], [0.34, 0.4], [0.36, 0.55], [0.24, 0.74], [0.17, 0.78], [0.2, 0.84], [0.2, 0.88], [0.05, 0.96], [0, 1.02],
  ];
  return new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 32);
}

// Shared by every tomb.
const HEADSTONE = headstoneGeometry();
const URN = urnGeometry();

/** Text cut into the stone: a lotus, the name and what is known about the person. */
function useInscription({ name, lines, prepared }: Resident, dark: boolean) {
  const joined = lines.join("\n");
  const texture = useMemo(
    () =>
      createCanvasTexture(512, 600, (context) => {
        const serif = pageFont("--font-playfair", "Georgia, serif");
        const ink = prepared ? (dark ? "#ff7a66" : "#b3261e") : "#ecd08a";
        context.strokeStyle = ink;
        context.fillStyle = ink;
        context.textAlign = "center";
        context.lineWidth = 4;
        context.globalAlpha = 0.75;
        for (const angle of [-0.9, -0.45, 0, 0.45, 0.9]) {
          context.save();
          context.translate(256, 118);
          context.rotate(angle);
          context.beginPath();
          context.moveTo(0, 0);
          context.quadraticCurveTo(-22, -34, 0, -66);
          context.quadraticCurveTo(22, -34, 0, 0);
          context.stroke();
          context.restore();
        }
        context.strokeRect(26, 150, 460, 424);
        context.globalAlpha = 1;

        context.font = `700 72px ${serif}`;
        const nameLines = wrapText(context, name, 420, 3);
        let y = 245;
        for (const line of nameLines) {
          context.fillText(line, 256, y, 430);
          y += 78;
        }
        context.font = `600 42px ${serif}`;
        y = Math.max(y + 8, 410);
        for (const line of joined.split("\n").filter(Boolean)) {
          context.fillText(line, 256, y, 430);
          y += 52;
        }
      }),
    [name, joined, prepared, dark],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

export function useStone() {
  const [granite, graniteNormal, marble, wood] = useTexture(
    ["/textures/granite.webp", "/textures/granite-normal.webp", "/textures/marble.webp", "/textures/wood.webp"],
    (textures) => {
      for (const texture of Array.isArray(textures) ? textures : [textures]) {
        texture.wrapS = texture.wrapT = RepeatWrapping;
      }
    },
  );
  return { granite, graniteNormal, marble, wood };
}

function Pavilion() {
  const { wood } = useStone();
  return (
    <group position={[0, 0, -0.1]}>
      {[-1.15, 1.15].flatMap((x) =>
        [-1.55, 1.55].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 1.4, z]} castShadow>
            <cylinderGeometry args={[0.09, 0.11, 2.6, 16]} />
            <meshStandardMaterial color="#8f2f22" roughness={0.55} />
          </mesh>
        )),
      )}
      <mesh position={[0, 2.72, 0]} castShadow>
        <boxGeometry args={[2.7, 0.12, 3.5]} />
        <meshStandardMaterial map={wood} roughness={0.7} />
      </mesh>
      <group position={[0, 3.12, 0]} scale={[1, 1, 1.28]}>
        <mesh rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.2, 0.75, 4]} />
          <meshStandardMaterial color="#9c4a31" roughness={0.85} flatShading />
        </mesh>
      </group>
      <mesh position={[0, 3.56, 0]} castShadow>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshStandardMaterial color="#d9a441" metalness={0.6} roughness={0.35} />
      </mesh>
    </group>
  );
}

function Flowers({ x }: { x: number }) {
  return (
    <group position={[x, 0.16, 1.12]}>
      <mesh position={[0, 0.13, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.05, 0.26, 16]} />
        <meshStandardMaterial color="#f4f1ea" roughness={0.3} />
      </mesh>
      {[0, 1, 2, 3, 4].map((index) => (
        <mesh key={index} position={[Math.cos(index * 1.26) * 0.08, 0.36 + (index % 2) * 0.07, Math.sin(index * 1.26) * 0.08]}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshStandardMaterial color={index % 2 ? "#f2c14e" : "#f7f3e8"} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

const PLINTH = 0.34;
const DARK_STONE = "#3d3a39";
/** Lighter for the living, whose letters are red. */
const PALE_STONE = "#e4dccd";

/** The carved face of a stone, just in front of `z`. */
function Inscription({ resident, dark, night, position, scale = 1 }: { resident: Resident; dark: boolean; night: boolean; position: [number, number, number]; scale?: number }) {
  const inscription = useInscription(resident, dark);
  return (
    <mesh position={position} scale={scale}>
      <planeGeometry args={[1.08, 1.266]} />
      <meshStandardMaterial
        map={inscription}
        transparent
        roughness={0.35}
        metalness={0.25}
        emissive="#ffffff"
        emissiveMap={inscription}
        emissiveIntensity={night ? 0.55 : 0.3}
      />
    </mesh>
  );
}

/** One stone for one person, or a wide one for two: `residents` from left to right. */
function Headstone({ residents, night }: { residents: Resident[]; night: boolean }) {
  const { granite } = useStone();
  const dark = residents.some(({ prepared, name }) => name && !prepared);
  const wide = residents.length > 1 ? 2.05 : 1;
  return (
    <group position={[0, 0.16, -1.5]}>
      {/* High enough to read over the grave. */}
      <mesh position={[0, PLINTH / 2, 0.09]} castShadow receiveShadow>
        <boxGeometry args={[STONE.width * wide + 0.14, PLINTH, 0.32]} />
        <meshStandardMaterial map={granite} color="#cfc7ba" roughness={0.6} />
      </mesh>
      <group position={[0, PLINTH, 0]}>
      <mesh geometry={HEADSTONE} scale={[wide, wide > 1 ? 1.12 : 1, 1]} castShadow receiveShadow>
        <meshStandardMaterial color={dark ? DARK_STONE : PALE_STONE} roughnessMap={granite} roughness={0.45} />
      </mesh>
      {residents.map((resident, index) =>
        resident.name ? (
          <Inscription key={index} resident={resident} dark={dark} night={night} position={[(index - (residents.length - 1) / 2) * 1.16, 0.68, STONE.depth + 0.024]} />
        ) : null,
      )}
      </group>
    </group>
  );
}

function StoneBody() {
  const { granite, graniteNormal } = useStone();
  return (
    <>
      <RoundedBox args={[1.55, 0.3, 2.15]} radius={0.04} position={[0, 0.31, -0.25]} castShadow receiveShadow>
        <meshStandardMaterial map={granite} normalMap={graniteNormal} color="#ffffff" roughness={0.45} />
      </RoundedBox>
      <RoundedBox args={[1.25, 0.24, 1.85]} radius={0.08} position={[0, 0.56, -0.25]} castShadow>
        <meshStandardMaterial map={granite} color="#c9c4bd" roughness={0.3} />
      </RoundedBox>
    </>
  );
}

/** Earth and grass in a ring of stone. */
function RoundBody() {
  const { granite } = useStone();
  return (
    <group position={[0, 0.16, -0.15]}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1, 1.06, 0.4, 48]} />
        <meshStandardMaterial map={granite} color="#d6d0c6" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.41, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.98, 0.05, 12, 48]} />
        <meshStandardMaterial color="#b9b1a4" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.38, 0]} scale={[0.93, 0.5, 0.93]} castShadow receiveShadow>
        <sphereGeometry args={[1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#6f8a45" roughness={1} />
      </mesh>
    </group>
  );
}

function MoundBody() {
  return (
    <mesh position={[0, 0.12, -0.2]} scale={[0.75, 0.55, 1.15]} castShadow receiveShadow>
      <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color="#6f8a45" roughness={1} />
    </mesh>
  );
}

function UrnBody() {
  const { granite } = useStone();
  return (
    <>
      <RoundedBox args={[0.95, 0.55, 0.95]} radius={0.04} position={[0, 0.43, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={granite} roughness={0.45} />
      </RoundedBox>
      <mesh geometry={URN} position={[0, 0.7, 0]} castShadow>
        <meshStandardMaterial color="#2f6f73" roughness={0.18} metalness={0.15} />
      </mesh>
    </>
  );
}

/** Storeys of the tower for ashes, from the ground up: width, height, bottom. */
const STOREYS = [[1.4, 1.5, 0.36], [0.98, 0.62, 2.08], [0.66, 0.46, 2.88]] as const;

/** A small tower that keeps the ashes; the name is on its lowest storey. */
function Stupa({ resident, night }: { resident: Resident; night: boolean }) {
  const { granite, marble } = useStone();
  const dark = !resident.prepared;
  return (
    <group position={[0, 0, -0.45]}>
      <RoundedBox args={[1.8, 0.22, 1.8]} radius={0.04} position={[0, 0.27, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={marble} roughness={0.7} />
      </RoundedBox>
      {STOREYS.map(([width, height, bottom], index) => (
        <group key={bottom} position={[0, bottom, 0]}>
          <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[width, height, width]} />
            <meshStandardMaterial map={granite} color={index === 0 ? (dark ? "#57524f" : PALE_STONE) : "#cfc7ba"} roughness={0.5} />
          </mesh>
          <mesh position={[0, height + 0.12, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <cylinderGeometry args={[width * 0.5, width * 0.95, 0.24, 4]} />
            <meshStandardMaterial color="#9c4a31" roughness={0.85} flatShading />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.72, 0]} castShadow>
        <coneGeometry args={[0.13, 0.5, 16]} />
        <meshStandardMaterial color="#d9a441" metalness={0.6} roughness={0.35} />
      </mesh>
      <Inscription resident={resident} dark={dark} night={night} position={[0, STOREYS[0][2] + 0.74, STOREYS[0][0] / 2 + 0.012]} />
    </group>
  );
}

const NOBODY: Resident = { name: "", lines: [] };

/** One tomb, facing +z, 3.4 long and as wide as `tombWidth` says. */
export default function Tomb({ tomb, night, highlighted = false }: { tomb: TombData; night: boolean; highlighted?: boolean }) {
  const { marble } = useStone();
  const { style } = tomb;
  const forTwo = isForTwo(style);
  const width = tombWidth(style);
  const partner = tomb.partner ?? NOBODY;
  const couple = tomb.partnerOnLeft ? [partner, tomb] : [tomb, partner];

  return (
    <group>
      <RoundedBox args={[width, 0.16, 3.3]} radius={0.04} position={[0, 0.08, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          map={marble}
          roughness={0.75}
          emissive={highlighted ? "#0d9488" : "#000000"}
          emissiveIntensity={highlighted ? 0.45 : 0}
        />
      </RoundedBox>

      {(style === "slab" || style === "pavilion") && <StoneBody />}
      {style === "round" && <RoundBody />}
      {style === "mound" && <MoundBody />}
      {style === "urn" && <UrnBody />}
      {style === "stupa" && <Stupa resident={tomb} night={night} />}
      {!forTwo && style !== "stupa" && <Headstone residents={[tomb]} night={night} />}

      {forTwo &&
        couple.map((resident, index) => (
          <group key={index} position={[index === 0 ? -1.05 : 1.05, 0, 0]}>
            <StoneBody />
            {style === "double" && <Headstone residents={[resident]} night={night} />}
          </group>
        ))}
      {style === "double_shared" && <Headstone residents={couple} night={night} />}

      <group position={[0, 0.16, 1.15]}>
        <Incense burning={Boolean(tomb.burning)} night={night} />
      </group>
      <Flowers x={-width / 2 + 0.55} />
      <Flowers x={width / 2 - 0.55} />
      {(style === "pavilion" || (tomb.roof && style === "slab")) && <Pavilion />}
    </group>
  );
}
