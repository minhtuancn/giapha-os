"use client";

import { useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, EquirectangularReflectionMapping, Euler, Float32BufferAttribute, type InstancedMesh, Matrix4,
  type MeshLambertMaterial, PlaneGeometry, Quaternion, RepeatWrapping, type Texture, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createCanvasTexture } from "@/components/three/canvasText";
import type { Light } from "@/components/three/light";
import { dice, type Plant } from "@/lib/graves/world";

/** Drawn once in a visit and kept. */
const kept = new Map<string, Texture>();
const once = (key: string, make: () => Texture) => {
  const known = kept.get(key);
  if (known) return known;
  const made = make();
  // Leaves and the sky are never seen at a flat angle: fine filtering only costs time.
  made.anisotropy = 1;
  kept.set(key, made);
  return made;
};

export const SKY: Record<Light, { air: string; from: string; ground: string; glow: number; sun: string; strength: number; at: [number, number, number]; mirror: number; dome: [string, string]; cloud: string }> = {
  day: { air: "#cfe3ea", from: "#ffffff", ground: "#8a9a6a", glow: 0.75, sun: "#fff0d6", strength: 2.5, at: [18, 26, 16], mirror: 0.55, dome: ["#4f94cf", "#a9d0e6"], cloud: "255,255,255" },
  dusk: { air: "#eebd97", from: "#ffd9bd", ground: "#6f6a58", glow: 0.6, sun: "#ff9d5c", strength: 2.8, at: [-26, 11, 18], mirror: 0.45, dome: ["#56698f", "#d99a86"], cloud: "255,196,160" },
  night: { air: "#141c2e", from: "#8fa2d6", ground: "#2b3a30", glow: 1.5, sun: "#b4c6f5", strength: 1.3, at: [18, 26, 16], mirror: 0.35, dome: ["#050914", "#0f1930"], cloud: "90,110,150" },
};

/** The whole sky as one picture. */
const skyPicture = (light: Light, fine: boolean) =>
  once(`sky-${light}-${fine}`, () => {
    const { air, dome, cloud, at, sun } = SKY[light];
    const [wide, high] = [2048, 1024];
    const scale = fine ? 1 : 0.5;
    const texture = createCanvasTexture(wide * scale, high * scale, (context) => {
      context.scale(scale, scale);
      const random = dice(23);
      const air2 = context.createLinearGradient(0, 0, 0, high);
      air2.addColorStop(0, dome[0]);
      air2.addColorStop(0.34, dome[1]);
      air2.addColorStop(0.5, air);
      air2.addColorStop(1, air);
      context.fillStyle = air2;
      context.fillRect(0, 0, wide, high);
      if (light === "night") {
        for (let star = 0; star < 900; star++) {
          context.fillStyle = `rgba(255,255,255,${0.25 + random() * 0.7})`;
          const size = random() < 0.06 ? 2.4 : 1.3;
          context.fillRect(random() * wide, random() ** 1.4 * high * 0.46, size, size);
        }
      }
      // Where the light comes from.
      const [x, y, z] = new Vector3(...at).normalize().toArray();
      const [u, v] = [(Math.atan2(z, x) / (2 * Math.PI) + 0.5) * wide, (0.5 - Math.asin(y) / Math.PI) * high];
      const shine = context.createRadialGradient(u, v, 0, u, v, light === "night" ? 60 : 260);
      shine.addColorStop(0, "rgba(255,255,255,1)");
      shine.addColorStop(light === "night" ? 0.28 : 0.07, light === "night" ? "rgba(238,242,255,1)" : "rgba(255,250,235,.95)");
      shine.addColorStop(light === "night" ? 0.33 : 0.13, `${sun}66`);
      shine.addColorStop(1, `${sun}00`);
      context.fillStyle = shine;
      context.fillRect(0, 0, wide, high * 0.52);
      // Clouds: heaps of soft puffs, flatter towards the horizon.
      for (let heap = 0; heap < 26; heap++) {
        const [cx, cy] = [random() * wide, high * (0.2 + random() * 0.25)];
        const spread = 60 + random() * 150;
        for (let puff = 0; puff < 26; puff++) {
          const size = (0.25 + random() * 0.75) * spread * 0.45;
          const px = cx + (random() - 0.5) * spread * 2.4;
          const py = cy + (random() - 0.6) * spread * 0.32;
          for (const turn of [-wide, 0, wide]) {
            if (px + turn < -size || px + turn > wide + size) continue;
            context.save();
            context.translate(px + turn, py);
            context.scale(1, 0.42);
            const soft = context.createRadialGradient(0, 0, 0, 0, 0, size);
            soft.addColorStop(0, `rgba(${cloud},${light === "night" ? 0.05 : 0.2})`);
            soft.addColorStop(1, `rgba(${cloud},0)`);
            context.fillStyle = soft;
            context.fillRect(-size, -size, size * 2, size * 2);
            context.restore();
          }
        }
      }
    });
    texture.mapping = EquirectangularReflectionMapping;
    return texture;
  });

/** The same sky, small: a mirror of stone is dull, and a large one takes a slow device seconds to prepare. */
const mirrorPicture = (light: Light) =>
  once(`mirror-${light}`, () => {
    const texture = createCanvasTexture(256, 128, (context) => context.drawImage(skyPicture(light, true).image as HTMLCanvasElement, 0, 0, 256, 128));
    texture.mapping = EquirectangularReflectionMapping;
    return texture;
  });

/** Behind everything, and in whatever shines. Without `fine` a slow device is spared the reflections. */
export function Sky({ light, fine }: { light: Light; fine: boolean }) {
  const get = useThree((state) => state.get);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const { scene } = get();
    const picture = skyPicture(light, fine);
    scene.background = picture;
    scene.environment = fine ? mirrorPicture(light) : null;
    scene.environmentIntensity = SKY[light].mirror;
    invalidate();
    return () => {
      scene.background = null;
      scene.environment = null;
    };
  }, [get, invalidate, light, fine]);
  return null;
}

/** The same picture again, larger and turned, so that nobody sees it repeat. */
function untiled(material: MeshLambertMaterial | null) {
  if (!material) return;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      "vec4 blades = texture2D( map, vMapUv ); vec4 wide = texture2D( map, vec2( vMapUv.y, -vMapUv.x ) * 0.137 + 0.31 ); vec4 wider = texture2D( map, vMapUv * 0.031 ); diffuseColor *= vec4( mix( blades.rgb, sqrt( wide.rgb * wider.rgb ), 0.55 ), 1.0 );",
    );
  };
  material.customProgramCacheKey = () => "untiled";
}

/** Grass as far as one sees, in patches of lighter and darker green. */
export function Meadow({ radius, fine }: { radius: number; fine: boolean }) {
  const grass = useTexture("/textures/grass.webp");
  const texture = useMemo(() => {
    const own = grass.clone();
    own.wrapS = own.wrapT = RepeatWrapping;
    own.repeat.set(radius / 3.2, radius / 3.2);
    own.anisotropy = 4;
    own.needsUpdate = true;
    return own;
  }, [grass, radius]);
  useEffect(() => () => texture.dispose(), [texture]);
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(radius * 2, radius * 2, 72, 72);
    const random = dice(41);
    const waves = Array.from({ length: 7 }, () => ({ x: (random() - 0.5) * 0.5, y: (random() - 0.5) * 0.5, at: random() * 6 }));
    const at = plane.attributes.position;
    const color = new Color();
    const colors: number[] = [];
    for (let index = 0; index < at.count; index++) {
      const [x, y] = [at.getX(index), at.getY(index)];
      const patch = waves.reduce((sum, wave) => sum + Math.sin(x * wave.x + y * wave.y + wave.at), 0) / waves.length;
      color.set("#bfe48c").lerp(new Color(patch > 0 ? "#dcf0a4" : "#8fbd66"), Math.min(1, Math.abs(patch) * 1.7));
      colors.push(color.r, color.g, color.b);
    }
    plane.setAttribute("color", new Float32BufferAttribute(colors, 3));
    return plane;
  }, [radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <meshLambertMaterial key={String(fine)} ref={fine ? untiled : undefined} map={texture} vertexColors />
    </mesh>
  );
}

const leaves = () =>
  once("leaves", () =>
    createCanvasTexture(256, 256, (context) => {
      const random = dice(5);
      const greens = ["#3f6b2f", "#4f7f39", "#5f9145", "#6fa04f", "#86b05c"];
      for (let leaf = 0; leaf < 105; leaf++) {
        const [angle, far] = [random() * Math.PI * 2, Math.sqrt(random()) * 100];
        context.save();
        context.translate(128 + Math.cos(angle) * far, 128 + Math.sin(angle) * far);
        context.rotate(random() * Math.PI * 2);
        context.fillStyle = greens[Math.floor((leaf / 105) * greens.length)];
        context.beginPath();
        context.ellipse(0, 0, 17 + random() * 7, 7 + random() * 3, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "rgba(30,50,20,.35)";
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(-16, 0);
        context.lineTo(16, 0);
        context.stroke();
        context.restore();
      }
    }),
  );

const frond = () =>
  once("frond", () =>
    createCanvasTexture(256, 128, (context) => {
      const random = dice(9);
      context.lineCap = "round";
      for (let blade = 0; blade < 64; blade++) {
        const along = blade / 63;
        const side = blade % 2 ? 1 : -1;
        const reach = 52 * Math.sin(Math.min(1, along * 1.25 + 0.16) * Math.PI * 0.86) + 8;
        context.strokeStyle = ["#4d7d35", "#5f9143", "#719f4c"][Math.floor(random() * 3)];
        context.lineWidth = 5.5;
        context.beginPath();
        context.moveTo(6 + along * 215, 64);
        context.lineTo(Math.min(250, 34 + along * 215), 64 + side * reach);
        context.stroke();
      }
      context.strokeStyle = "#8a9a52";
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(0, 64);
      context.lineTo(236, 64);
      context.stroke();
    }),
  );

const blades = () =>
  once("blades", () =>
    createCanvasTexture(128, 128, (context) => {
      const random = dice(13);
      for (let blade = 0; blade < 30; blade++) {
        const x = 14 + random() * 100;
        const lean = (random() - 0.5) * 46;
        const tall = 46 + random() * 74;
        context.fillStyle = ["#6f9a45", "#83ab52", "#5b8439", "#9dbd68"][Math.floor(random() * 4)];
        context.beginPath();
        context.moveTo(x - 3.5, 128);
        context.quadraticCurveTo(x + lean * 0.2, 128 - tall * 0.6, x + lean, 128 - tall);
        context.quadraticCurveTo(x + lean * 0.2 + 5, 128 - tall * 0.5, x + 3.5, 128);
        context.fill();
      }
    }),
  );

/** Lit as one round crown, not leaf by leaf; the back of a leaf is as bright as its front. */
function evenly(material: MeshLambertMaterial | null) {
  if (!material) return;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;");
  };
  material.customProgramCacheKey = () => "evenly";
}

/** Many small pictures of leaves around a middle; `place` gives where each hangs. */
function crown(count: number, seed: number, size: number, middle: Vector3, place: (random: () => number, index: number) => Vector3): BufferGeometry {
  const random = dice(seed);
  const parts = Array.from({ length: count }, (_, index) => {
    const at = place(random, index);
    const part = new PlaneGeometry(size * (0.75 + random() * 0.5), size * (0.75 + random() * 0.5));
    part.applyMatrix4(new Matrix4().compose(at, new Quaternion().setFromEuler(new Euler(random() * 6, random() * 6, random() * 6)), new Vector3(1, 1, 1)));
    const out = at.clone().sub(middle).normalize().add(new Vector3(0, 0.55, 0)).normalize();
    for (let corner = 0; corner < 4; corner++) part.attributes.normal.setXYZ(corner, out.x, out.y, out.z);
    return part;
  });
  return mergeGeometries(parts);
}

const limb = (from: [number, number, number], to: [number, number, number], thick: number, thin: number) => {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const way = end.clone().sub(start);
  const part = new CylinderGeometry(thin, thick, way.length(), 7, 1);
  part.applyMatrix4(new Matrix4().compose(start.clone().add(end).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.normalize()), new Vector3(1, 1, 1)));
  return part;
};

/** A palm leaf that bends down under its weight. */
function palmLeaf(turn: number, rise: number): BufferGeometry {
  const leaf = new PlaneGeometry(2.5, 1.05, 8, 2);
  const at = leaf.attributes.position;
  for (let index = 0; index < at.count; index++) {
    const along = at.getX(index) + 1.25;
    const aside = at.getY(index);
    at.setXYZ(index, along * 0.92, along * rise - along * along * 0.3 - Math.abs(aside) * 0.35, aside);
  }
  leaf.applyMatrix4(new Matrix4().makeRotationY(turn));
  for (let index = 0; index < at.count; index++) leaf.attributes.normal.setXYZ(index, 0, 1, 0);
  return leaf;
}

type Kind = "round" | "cypress" | "palm";
const trees = new Map<Kind, { wood: BufferGeometry; leaf: BufferGeometry }>();
function tree(kind: Kind) {
  const known = trees.get(kind);
  if (known) return known;
  let made: { wood: BufferGeometry; leaf: BufferGeometry };
  if (kind === "round") {
    const middle = new Vector3(0, 3.1, 0);
    made = {
      wood: mergeGeometries([limb([0, 0, 0], [0.06, 1.9, 0], 0.2, 0.13), limb([0.06, 1.7, 0], [0.85, 3, 0.3], 0.1, 0.04), limb([0.06, 1.8, 0], [-0.75, 3.1, -0.4], 0.1, 0.04), limb([0.06, 1.85, 0], [0.05, 3.6, 0.35], 0.09, 0.03)]),
      leaf: crown(72, 17, 1.2, middle, (random) => {
        const [turn, up, far] = [random() * Math.PI * 2, random() * 2 - 1, 0.62 + random() * 0.42];
        const flat = Math.sqrt(1 - up * up);
        return new Vector3(Math.cos(turn) * flat * 1.55 * far, middle.y + up * 1.2 * far, Math.sin(turn) * flat * 1.55 * far);
      }),
    };
  } else if (kind === "cypress") {
    made = {
      wood: limb([0, 0, 0], [0, 1.2, 0], 0.13, 0.1),
      leaf: crown(72, 29, 0.76, new Vector3(0, 1.6, 0), (random, index) => {
        const up = index / 72;
        const [turn, far] = [random() * Math.PI * 2, 0.62 * (1 - up) ** 0.75 * (0.75 + random() * 0.35) + 0.04];
        return new Vector3(Math.cos(turn) * far, 0.5 + up * 4.2, Math.sin(turn) * far);
      }),
    };
  } else {
    made = {
      wood: limb([0, 0, 0], [0.12, 4.9, 0], 0.13, 0.085),
      leaf: mergeGeometries(Array.from({ length: 11 }, (_, index) => palmLeaf((index / 11) * Math.PI * 2 + (index % 2) * 0.2, index % 2 ? 0.95 : 0.5).applyMatrix4(new Matrix4().makeTranslation(0.12, 4.85, 0)))),
    };
  }
  trees.set(kind, made);
  return made;
}

const TINTS = ["#ffffff", "#e8f0d8", "#d9e6c2", "#fdf6d8"];

/** The same thing in many places, each a little different. */
function Many({ geometry, places, tinted, shadow = true, children }: { geometry: BufferGeometry; places: Plant[]; tinted?: boolean; shadow?: boolean; children: React.ReactNode }) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const own = mesh.current;
    if (!own) return;
    const random = dice(31);
    const [matrix, turn, up] = [new Matrix4(), new Quaternion(), new Vector3(0, 1, 0)];
    places.forEach(({ x, z, size }, index) => {
      matrix.compose(new Vector3(x, 0, z), turn.setFromAxisAngle(up, random() * Math.PI * 2), new Vector3(size, size * (0.9 + random() * 0.25), size));
      own.setMatrixAt(index, matrix);
      if (tinted) own.setColorAt(index, new Color(TINTS[Math.floor(random() * TINTS.length)]));
    });
    own.instanceMatrix.needsUpdate = true;
    if (own.instanceColor) own.instanceColor.needsUpdate = true;
    own.computeBoundingSphere();
    invalidate();
  }, [places, tinted, invalidate]);
  if (!places.length) return null;
  return (
    // The geometries are shared by every scene and stay.
    <instancedMesh key={places.length} ref={mesh} args={[geometry, undefined, places.length]} castShadow={shadow} receiveShadow dispose={null}>
      {children}
    </instancedMesh>
  );
}

/** Broad trees, cypresses and areca palms, each where a plant is. */
export function Trees({ plants, fine }: { plants: Plant[]; fine: boolean }) {
  const kinds = useMemo(() => {
    const sorted: Record<Kind, Plant[]> = { round: [], cypress: [], palm: [] };
    plants.forEach((plant, index) => (fine || index % 2 === 0) && sorted[index % 5 === 2 ? "cypress" : index % 7 === 3 ? "palm" : "round"].push(plant));
    return Object.entries(sorted) as Array<[Kind, Plant[]]>;
  }, [plants, fine]);
  return (
    <>
      {kinds.map(([kind, places]) => (
        <group key={kind}>
          <Many geometry={tree(kind).wood} places={places}>
            <meshLambertMaterial color={kind === "palm" ? "#8d8573" : "#6d5340"} />
          </Many>
          <Many geometry={tree(kind).leaf} places={places} tinted>
            <meshLambertMaterial ref={evenly} map={kind === "palm" ? frond() : leaves()} color={kind === "cypress" ? "#8fae86" : "#ffffff"} alphaTest={0.45} side={DoubleSide} />
          </Many>
        </group>
      ))}
    </>
  );
}

let tuft: BufferGeometry | undefined;
/** Two crossed pictures of blades, standing on the ground. */
function tuftGeometry() {
  tuft ??= mergeGeometries(
    [0, Math.PI / 2.6, Math.PI / 1.4].map((turn) => {
      const part = new PlaneGeometry(0.5, 0.26).applyMatrix4(new Matrix4().makeTranslation(0, 0.12, 0)).applyMatrix4(new Matrix4().makeRotationY(turn));
      for (let corner = 0; corner < 4; corner++) part.attributes.normal.setXYZ(corner, 0, 1, 0);
      return part;
    }),
  );
  return tuft;
}

/** Tall grass here and there. */
export function Tufts({ places }: { places: Plant[] }) {
  return (
    <Many geometry={tuftGeometry()} places={places} tinted shadow={false}>
      <meshLambertMaterial ref={evenly} map={blades()} color="#b3b489" alphaTest={0.4} side={DoubleSide} />
    </Many>
  );
}
