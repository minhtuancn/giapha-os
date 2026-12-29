"use client";

import { OrbitControls, useTexture } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect } from "react";
import { RepeatWrapping } from "three";
import type { Light } from "@/components/three/light";
import { SceneSpeed, useSceneQuality } from "@/components/three/quality";
import { tombHeight, tombWidth, type TombData, type TombStyle } from "@/lib/graves/tomb";
import Tomb from "./Tomb";

/** From a corner, straight on, along the grave, or from above. */
export type TombView = "corner" | "front" | "side" | "above";

const SKY: Record<Light, { air: string; from: string; glow: number; sun: string; strength: number; at: [number, number, number] }> = {
  day: { air: "#dfeae6", from: "#ffffff", glow: 1.5, sun: "#fff0d6", strength: 2.4, at: [4, 7, 5] },
  dusk: { air: "#efc3a0", from: "#ffd9bd", glow: 1, sun: "#ff9d5c", strength: 2.8, at: [-7, 3.5, 5] },
  night: { air: "#141c2e", from: "#7d8fc0", glow: 0.8, sun: "#a9bdf0", strength: 0.7, at: [4, 7, 5] },
};

interface TombSceneProps {
  tomb: TombData;
  /** A new object goes there again after the viewer turned the grave. */
  view: { id: TombView };
  light: Light;
  /** Closer and further; in the middle of a page that is left to scrolling. */
  zoom: boolean;
  reducedMotion: boolean;
}

function Lawn() {
  const grass = useTexture("/textures/grass.webp", (texture) => {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(22, 22);
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[40, 64]} />
      <meshStandardMaterial map={grass} color="#dcf5b0" roughness={1} />
    </mesh>
  );
}

/** Where to stand and what to look at, so that all of the tomb is in the picture. */
function viewOf(style: TombStyle, roof: boolean, view: TombView) {
  const height = roof ? 3.7 : tombHeight(style);
  const away = Math.max(5.2, height * 1.85, tombWidth(style) * 1.45);
  const eyes = Math.max(2.3, height * 0.75);
  const from = {
    corner: [away * 0.36, eyes, away],
    front: [0, eyes * 0.8, away * 1.04],
    side: [away * 0.98, eyes, away * 0.42],
    above: [0, away * 1.05, away * 0.6],
  } satisfies Record<TombView, [number, number, number]>;
  return { from: from[view], look: Math.max(0.85, height * 0.46) } as const;
}

/** Steps back for a bigger tomb, and further on a narrow screen. */
function Viewpoint({ from: [x, y, z], view }: { from: readonly [number, number, number]; view: { id: TombView } }) {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const far = useThree(({ size }) => Math.max(1, 1.05 / (size.width / size.height)));
  useEffect(() => {
    camera.position.set(x * far, y * far, z * far);
    invalidate();
  }, [camera, invalidate, x, y, z, far, view]);
  return null;
}

/** One grave that can be turned around. */
export default function TombScene({ tomb, view, light, zoom, reducedMotion }: TombSceneProps) {
  const quality = useSceneQuality(2);
  const { from, look } = viewOf(tomb.style, Boolean(tomb.roof), view.id);
  const night = light === "night";
  const sky = SKY[light];
  return (
    <Canvas shadows dpr={quality.dpr} frameloop={reducedMotion ? "demand" : "always"} camera={{ fov: 38, position: [2.6, 2.5, 6.2] }} aria-hidden="true">
      <Viewpoint from={from} view={view} />
      <SceneSpeed active={!reducedMotion} onSlow={quality.lower} />
      <color attach="background" args={[sky.air]} />
      <fog attach="fog" args={[sky.air, 22, 39]} />
      <hemisphereLight args={[sky.from, "#7b8a60", sky.glow]} />
      <directionalLight
        position={sky.at}
        intensity={sky.strength}
        color={sky.sun}
        castShadow={quality.shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0006}
      />
      <Suspense fallback={null}>
        <Lawn />
        <Tomb tomb={tomb} night={night} />
      </Suspense>
      <OrbitControls
        target={[0, look, -0.3]}
        enablePan={false}
        enableZoom={zoom}
        minDistance={2.5}
        maxDistance={18}
        minPolarAngle={0.4}
        maxPolarAngle={Math.PI / 2 - 0.08}
        autoRotate={!reducedMotion && view.id === "corner"}
        autoRotateSpeed={0.5}
        minAzimuthAngle={-1.2}
        maxAzimuthAngle={1.2}
      />
    </Canvas>
  );
}
