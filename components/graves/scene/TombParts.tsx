"use client";

import { RoundedBox, useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useContext, useEffect, useMemo, useState } from "react";
import { ExtrudeGeometry, LatheGeometry, RepeatWrapping, Shape, Vector2 } from "three";
import { createCanvasTexture, pageFont, wrapText } from "@/components/three/canvasText";
import { paleStone } from "./Architecture";
import { Tint, useTint } from "./tint";
import { type Faith, isChristian, MARTYR, type Resident } from "@/lib/graves/tomb";
import type { Laid } from "@/lib/graves/visit";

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

/** The sign of a belief, about 110 high and centred on (256, 85). */
function drawSign(context: CanvasRenderingContext2D, faith: Faith | null | undefined) {
  context.save();
  context.translate(256, 85);
  context.lineWidth = 5;
  if (faith === "catholic" || faith === "protestant") {
    context.fillRect(-8, -55, 16, 110);
    context.fillRect(-36, -26, 72, 16);
    if (faith === "catholic") {
      // The rays around a crucifix.
      for (const angle of [0.785, 2.356, 3.927, 5.498]) {
        context.beginPath();
        context.moveTo(Math.cos(angle) * 16, -18 + Math.sin(angle) * 16);
        context.lineTo(Math.cos(angle) * 34, -18 + Math.sin(angle) * 34);
        context.stroke();
      }
    }
  } else if (faith === "islam") {
    context.beginPath();
    context.arc(-6, 0, 44, 0.5, Math.PI * 2 - 0.5);
    context.arc(12, 0, 34, Math.PI * 2 - 0.75, 0.75, true);
    context.closePath();
    context.fill();
    context.beginPath();
    for (let point = 0; point < 10; point++) {
      const radius = point % 2 ? 7 : 17;
      const angle = (point * Math.PI) / 5;
      context.lineTo(34 + Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    context.fill();
  } else if (faith === "cao_dai") {
    // The left eye, in a triangle.
    context.beginPath();
    context.moveTo(0, -56);
    context.lineTo(62, 48);
    context.lineTo(-62, 48);
    context.closePath();
    context.stroke();
    context.beginPath();
    context.moveTo(-30, 14);
    context.quadraticCurveTo(0, -14, 30, 14);
    context.quadraticCurveTo(0, 38, -30, 14);
    context.stroke();
    context.beginPath();
    context.arc(0, 13, 9, 0, Math.PI * 2);
    context.fill();
  } else if (faith === "buddhist") {
    // The wheel of the teaching on a lotus.
    context.beginPath();
    context.arc(0, -16, 34, 0, Math.PI * 2);
    context.stroke();
    for (let spoke = 0; spoke < 8; spoke++) {
      const angle = (spoke * Math.PI) / 4;
      context.beginPath();
      context.moveTo(0, -16);
      context.lineTo(Math.cos(angle) * 40, -16 + Math.sin(angle) * 40);
      context.stroke();
    }
    context.beginPath();
    context.arc(0, -16, 8, 0, Math.PI * 2);
    context.fill();
    context.translate(0, 58);
    context.scale(0.75, 0.55);
    drawLotus(context);
  } else if (faith !== "none") {
    context.translate(0, 36);
    drawLotus(context);
  }
  context.restore();
}

function drawLotus(context: CanvasRenderingContext2D) {
  for (const angle of [-0.9, -0.45, 0, 0.45, 0.9]) {
    context.save();
    context.rotate(angle);
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(-22, -34, 0, -66);
    context.quadraticCurveTo(22, -34, 0, 0);
    context.stroke();
    context.restore();
  }
}

export function starPoints(radius: number): Array<[number, number]> {
  return Array.from({ length: 10 }, (_, point) => {
    const reach = point % 2 ? radius * 0.382 : radius;
    const angle = (point * Math.PI) / 5 - Math.PI / 2;
    return [Math.cos(angle) * reach, Math.sin(angle) * reach];
  });
}

/** The photo as a drawable picture; null while loading, and when it cannot be read. */
function usePortrait(address: string | null | undefined): HTMLImageElement | null {
  const [loaded, setLoaded] = useState<HTMLImageElement | null>(null);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (!address) return;
    let current = true;
    const image = new Image();
    // Without this a photo from elsewhere would make the canvas unreadable.
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (!current) return;
      setLoaded(image);
      invalidate();
    };
    image.src = address;
    return () => {
      current = false;
      setLoaded(null);
    };
  }, [address, invalidate]);
  return address ? loaded : null;
}

/** An oval porcelain photo with a gold rim, as is usual on a Vietnamese stone. */
function drawPortrait(context: CanvasRenderingContext2D, image: HTMLImageElement) {
  const [x, y, halfWidth, halfHeight] = [256, 258, 82, 106];
  context.save();
  context.beginPath();
  context.ellipse(x, y, halfWidth, halfHeight, 0, 0, Math.PI * 2);
  context.fillStyle = "#f4efe6";
  context.fill();
  context.clip();
  const scale = Math.max((halfWidth * 2) / image.width, (halfHeight * 2) / image.height);
  // Faces are in the upper part of a picture that is too tall.
  const spare = image.height * scale - halfHeight * 2;
  context.drawImage(image, x - (image.width * scale) / 2, y - halfHeight - spare * 0.25, image.width * scale, image.height * scale);
  context.restore();
  context.save();
  context.beginPath();
  context.ellipse(x, y, halfWidth + 3, halfHeight + 3, 0, 0, Math.PI * 2);
  context.lineWidth = 9;
  context.strokeStyle = "#d9a441";
  context.stroke();
  context.restore();
}

/** Text cut into the stone: a sign, the photo, the name and what is known about the person. */
function useInscription({ name, lines, prepared, faith, portrait: photo, martyr }: Resident, dark: boolean) {
  const portrait = martyr ? null : photo;
  const joined = lines.join("\n");
  const image = usePortrait(portrait);
  const texture = useMemo(
    () =>
      createCanvasTexture(512, 600, (context) => {
        const serif = pageFont("--font-playfair", "Georgia, serif");
        const ink = prepared ? (dark ? "#ff7a66" : "#b3261e") : "#ecd08a";
        context.strokeStyle = ink;
        context.fillStyle = ink;
        context.textAlign = "center";
        context.lineWidth = 4;
        context.globalAlpha = 0.85;
        if (martyr) {
          context.save();
          context.translate(256, 80);
          context.globalAlpha = 1;
          context.fillStyle = "#ffcd2e";
          context.beginPath();
          for (const [x, y] of starPoints(66)) context.lineTo(x, y);
          context.fill();
          context.restore();
          context.font = `700 54px ${serif}`;
          context.fillText(MARTYR, 256, 205, 430);
        } else if (image) {
          context.strokeRect(12, 12, 488, 576);
          context.save();
          context.translate(256, 74);
          context.scale(0.8, 0.8);
          context.translate(-256, -85);
          drawSign(context, faith);
          context.restore();
        } else {
          drawSign(context, faith);
          context.strokeRect(26, 150, 460, 424);
        }
        context.globalAlpha = 1;
        if (image) drawPortrait(context, image);

        context.font = `700 ${image ? 58 : 72}px ${serif}`;
        const step = image ? 60 : 78;
        let y = image ? 428 : martyr ? 290 : 245;
        for (const line of wrapText(context, name, image ? 460 : 420, image ? 2 : 3)) {
          context.fillText(line, 256, y, image ? 460 : 430);
          y += step;
        }
        const details = joined.split("\n").filter(Boolean);
        context.font = `600 ${image ? 36 : 42}px ${serif}`;
        y = image ? y - 8 : Math.max(y + 8, 410);
        for (const line of details) {
          if (y > 582) break;
          context.fillText(line, 256, y, 430);
          y += image ? 40 : 52;
        }
      }),
    [name, joined, prepared, dark, faith, image, martyr],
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
  // Granite is dark by itself: a chosen colour needs a pale grain to be seen.
  return { granite: useContext(Tint) ? paleStone() : granite, graniteNormal, marble, wood };
}

export function Pavilion() {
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

/** A vase of flowers; those a visitor brought are fuller. */
export function Flowers({ x, color }: { x: number; color?: string }) {
  return (
    <group position={[x, 0.16, 1.12]}>
      <mesh position={[0, 0.13, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.05, 0.26, 16]} />
        <meshStandardMaterial color="#f4f1ea" roughness={0.3} />
      </mesh>
      {(color ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 2, 3, 4]).map((index) => (
        <mesh key={index} position={[Math.cos(index * 1.26) * (color ? 0.11 : 0.08), 0.36 + (index % 2) * 0.07 + (index > 4 ? 0.09 : 0), Math.sin(index * 1.26) * (color ? 0.11 : 0.08)]}>
          <sphereGeometry args={[color ? 0.068 : 0.055, 10, 10]} />
          <meshStandardMaterial color={color ?? (index % 2 ? "#f2c14e" : "#f7f3e8")} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

/** Fruit, a cup of tea and a candle before the bowl of incense. */
export function Gifts({ laid }: { laid: Laid }) {
  return (
    <group position={[0, 0.16, 1.48]}>
      {laid.fruit && (
        <group position={[-0.32, 0, 0]}>
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.1, 0.06, 20]} />
            <meshStandardMaterial color="#e9e4d8" roughness={0.35} />
          </mesh>
          {["#e08a1e", "#c9402f", "#d9b33a", "#7fa23c"].map((color, index) => (
            <mesh key={color} position={[index < 3 ? Math.cos(index * 2.1) * 0.07 : 0, index < 3 ? 0.11 : 0.2, index < 3 ? Math.sin(index * 2.1) * 0.07 : 0]} castShadow>
              <sphereGeometry args={[0.062, 14, 12]} />
              <meshStandardMaterial color={color} roughness={0.55} />
            </mesh>
          ))}
        </group>
      )}
      {laid.tea && (
        <mesh position={[0, 0.045, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.035, 0.09, 16]} />
          <meshStandardMaterial color="#dfe9ea" roughness={0.25} />
        </mesh>
      )}
      {laid.candle && (
        <group position={[0.32, 0, 0]}>
          <mesh position={[0, 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 0.2, 14]} />
            <meshStandardMaterial color="#b3202c" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.235, 0]} scale={[1, 1.9, 1]}>
            <sphereGeometry args={[0.02, 10, 10]} />
            <meshBasicMaterial color="#ffc04d" toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export const PLINTH = 0.34;
const DARK_STONE = "#3d3a39";
/** Lighter for the living, whose letters are red. */
export const PALE_STONE = "#e4dccd";

/** The carved face of a stone, just in front of `z`. */
export function Inscription({ resident, dark, night, position, scale = 1 }: { resident: Resident; dark: boolean; night: boolean; position: [number, number, number]; scale?: number }) {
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
export function Headstone({ residents, night, dark: darkColor = DARK_STONE, z = -1.5, topped = true }: { residents: Resident[]; night: boolean; dark?: string; z?: number; topped?: boolean }) {
  const { granite } = useStone();
  const foot = useTint("#cfc7ba");
  const dark = residents.some(({ prepared, name }) => name && !prepared);
  const wide = residents.length > 1 ? 2.05 : 1;
  return (
    <group position={[0, 0.16, z]}>
      {/* High enough to read over the grave. */}
      <mesh position={[0, PLINTH / 2, 0.09]} castShadow receiveShadow>
        <boxGeometry args={[STONE.width * wide + 0.14, PLINTH, 0.32]} />
        <meshStandardMaterial map={granite} color={foot} roughness={0.6} />
      </mesh>
      <group position={[0, PLINTH, 0]}>
      <mesh geometry={HEADSTONE} scale={[wide, wide > 1 ? 1.12 : 1, 1]} castShadow receiveShadow>
        <meshStandardMaterial color={dark ? darkColor : PALE_STONE} roughnessMap={granite} roughness={0.45} />
      </mesh>
      {residents.map((resident, index) =>
        resident.name ? (
          <Inscription key={index} resident={resident} dark={dark} night={night} position={[(index - (residents.length - 1) / 2) * 1.16, 0.68, STONE.depth + 0.024]} />
        ) : null,
      )}
        {topped && residents.some(({ faith }) => isChristian(faith)) && (
          <group position={[0, STONE.height * (wide > 1 ? 1.12 : 1) - 0.06, STONE.depth / 2]}>
            <Cross height={0.55} color={dark ? "#d9b45f" : "#b08a3c"} />
          </group>
        )}
      </group>
    </group>
  );
}

export function StoneBody() {
  const { granite, graniteNormal } = useStone();
  const [lower, upper] = [useTint("#ffffff"), useTint("#c9c4bd")];
  return (
    <>
      <RoundedBox args={[1.55, 0.3, 2.15]} radius={0.04} position={[0, 0.31, -0.25]} castShadow receiveShadow>
        <meshStandardMaterial map={granite} normalMap={graniteNormal} color={lower} roughness={0.45} />
      </RoundedBox>
      <RoundedBox args={[1.25, 0.24, 1.85]} radius={0.08} position={[0, 0.56, -0.25]} castShadow>
        <meshStandardMaterial map={granite} color={upper} roughness={0.3} />
      </RoundedBox>
    </>
  );
}

/** Earth and grass in a ring of stone. */
export function RoundBody() {
  const { granite } = useStone();
  const [ring, rim] = [useTint("#d6d0c6"), useTint("#b9b1a4")];
  return (
    <group position={[0, 0.16, -0.15]}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1, 1.06, 0.4, 48]} />
        <meshStandardMaterial map={granite} color={ring} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.41, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.98, 0.05, 12, 48]} />
        <meshStandardMaterial color={rim} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.38, 0]} scale={[0.93, 0.5, 0.93]} castShadow receiveShadow>
        <sphereGeometry args={[1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#6f8a45" roughness={1} />
      </mesh>
    </group>
  );
}

export function MoundBody() {
  return (
    <mesh position={[0, 0.12, -0.2]} scale={[0.75, 0.55, 1.15]} castShadow receiveShadow>
      <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color="#6f8a45" roughness={1} />
    </mesh>
  );
}

export function UrnBody() {
  const { granite } = useStone();
  const stone = useTint("#ffffff");
  return (
    <>
      <RoundedBox args={[0.95, 0.55, 0.95]} radius={0.04} position={[0, 0.43, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={granite} color={stone} roughness={0.45} />
      </RoundedBox>
      <mesh geometry={URN} position={[0, 0.7, 0]} castShadow>
        <meshStandardMaterial color="#2f6f73" roughness={0.18} metalness={0.15} />
      </mesh>
    </>
  );
}

/** A plain Latin cross standing at its foot. */
export function Cross({ height, color }: { height: number; color: string }) {
  const bar = height * 0.13;
  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow>
        <boxGeometry args={[bar, height, bar]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.15} />
      </mesh>
      <mesh position={[0, height * 0.68, 0]} castShadow>
        <boxGeometry args={[height * 0.6, bar, bar]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.15} />
      </mesh>
    </group>
  );
}

/** Storeys of the tower for ashes, from the ground up: width, height, bottom. */
const STOREYS = [[1.4, 1.5, 0.36], [0.98, 0.62, 2.08], [0.66, 0.46, 2.88]] as const;

/** A small tower that keeps the ashes; the name is on its lowest storey. */
export function Stupa({ resident, night }: { resident: Resident; night: boolean }) {
  const { granite, marble } = useStone();
  const upper = useTint("#cfc7ba");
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
            <meshStandardMaterial map={granite} color={index === 0 ? (dark ? "#57524f" : PALE_STONE) : upper} roughness={0.5} />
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
