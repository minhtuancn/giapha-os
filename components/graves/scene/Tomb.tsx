"use client";

import { RoundedBox, useTexture } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { ExtrudeGeometry, LatheGeometry, RepeatWrapping, Shape, Vector2 } from "three";
import { createCanvasTexture, pageFont, wrapText } from "@/components/three/canvasText";
import Incense from "./Incense";

export interface TombData {
  id: string;
  name: string;
  /** Lines under the name: years, generation, anniversary. */
  lines: string[];
  kind: "stone" | "mound" | "urn";
  /** Built for someone still alive: the letters are red by custom. */
  prepared?: boolean;
  /** The founders rest under a roof. */
  pavilion?: boolean;
  burning?: boolean;
}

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
function useInscription({ name, lines, prepared }: Pick<TombData, "name" | "lines" | "prepared">) {
  const joined = lines.join("\n");
  const texture = useMemo(
    () =>
      createCanvasTexture(512, 600, (context) => {
        const serif = pageFont("--font-playfair", "Georgia, serif");
        const ink = prepared ? "#b3261e" : "#ecd08a";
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
    [name, joined, prepared],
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

/** One grave, facing +z, about 2.4 wide and 3.4 long. */
export default function Tomb({ tomb, night, highlighted = false }: { tomb: TombData; night: boolean; highlighted?: boolean }) {
  const { granite, graniteNormal, marble } = useStone();
  const inscription = useInscription(tomb);
  const stoneColor = tomb.prepared ? "#e4dccd" : "#3d3a39";

  return (
    <group>
      <RoundedBox args={[2.3, 0.16, 3.3]} radius={0.04} position={[0, 0.08, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          map={marble}
          roughness={0.75}
          emissive={highlighted ? "#0d9488" : "#000000"}
          emissiveIntensity={highlighted ? 0.45 : 0}
        />
      </RoundedBox>

      {tomb.kind === "stone" && (
        <>
          <RoundedBox args={[1.55, 0.3, 2.15]} radius={0.04} position={[0, 0.31, -0.25]} castShadow receiveShadow>
            <meshStandardMaterial map={granite} normalMap={graniteNormal} color="#ffffff" roughness={0.45} />
          </RoundedBox>
          <RoundedBox args={[1.25, 0.24, 1.85]} radius={0.08} position={[0, 0.56, -0.25]} castShadow>
            <meshStandardMaterial map={granite} color="#c9c4bd" roughness={0.3} />
          </RoundedBox>
        </>
      )}
      {tomb.kind === "mound" && (
        <mesh position={[0, 0.12, -0.2]} scale={[0.75, 0.55, 1.15]} castShadow receiveShadow>
          <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#6f8a45" roughness={1} />
        </mesh>
      )}
      {tomb.kind === "urn" && (
        <>
          <RoundedBox args={[0.95, 0.55, 0.95]} radius={0.04} position={[0, 0.43, 0]} castShadow receiveShadow>
            <meshStandardMaterial map={granite} roughness={0.45} />
          </RoundedBox>
          <mesh geometry={URN} position={[0, 0.7, 0]} castShadow>
            <meshStandardMaterial color="#2f6f73" roughness={0.18} metalness={0.15} />
          </mesh>
        </>
      )}

      <group position={[0, 0.16, -1.42]}>
        <mesh geometry={HEADSTONE} castShadow receiveShadow>
          <meshStandardMaterial color={stoneColor} roughnessMap={granite} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.68, STONE.depth + 0.024]}>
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
      </group>

      <group position={[0, 0.16, 1.15]}>
        <Incense burning={Boolean(tomb.burning)} night={night} />
      </group>
      <Flowers x={-0.6} />
      <Flowers x={0.6} />
      {tomb.pavilion && <Pavilion />}
    </group>
  );
}
