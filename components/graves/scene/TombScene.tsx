"use client";

import { OrbitControls, useTexture } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect } from "react";
import { RepeatWrapping } from "three";
import { SceneSpeed, useSceneQuality } from "@/components/three/quality";
import { tombHeight, tombWidth, type TombData, type TombStyle } from "@/lib/graves/tomb";
import Tomb from "./Tomb";

interface TombSceneProps {
  tomb: TombData;
  night: boolean;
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
function viewOf(style: TombStyle, roof: boolean) {
  const height = roof ? 3.7 : tombHeight(style);
  const away = Math.max(5.2, height * 1.85, tombWidth(style) * 1.45);
  return { from: [away * 0.36, Math.max(2.3, height * 0.75), away], look: Math.max(0.85, height * 0.46) } as const;
}

/** Steps back for a bigger tomb, and further on a narrow screen. */
function Viewpoint({ from: [x, y, z] }: { from: readonly [number, number, number] }) {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const far = useThree(({ size }) => Math.max(1, 1.05 / (size.width / size.height)));
  useEffect(() => {
    camera.position.set(x * far, y * far, z * far);
    invalidate();
  }, [camera, invalidate, x, y, z, far]);
  return null;
}

/** One grave that can be turned around. */
export default function TombScene({ tomb, night, reducedMotion }: TombSceneProps) {
  const quality = useSceneQuality(2);
  const view = viewOf(tomb.style, Boolean(tomb.roof));
  return (
    <Canvas shadows dpr={quality.dpr} frameloop={reducedMotion ? "demand" : "always"} camera={{ fov: 38, position: [2.6, 2.5, 6.2] }} aria-hidden="true">
      <Viewpoint from={view.from} />
      <SceneSpeed active={!reducedMotion} onSlow={quality.lower} />
      <color attach="background" args={[night ? "#141c2e" : "#dfeae6"]} />
      <fog attach="fog" args={[night ? "#141c2e" : "#dfeae6", 22, 39]} />
      <hemisphereLight args={[night ? "#7d8fc0" : "#ffffff", "#7b8a60", night ? 0.8 : 1.5]} />
      <directionalLight
        position={[4, 7, 5]}
        intensity={night ? 0.7 : 2.4}
        color={night ? "#a9bdf0" : "#fff0d6"}
        castShadow={quality.shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0006}
      />
      <Suspense fallback={null}>
        <Lawn />
        <Tomb tomb={tomb} night={night} />
      </Suspense>
      <OrbitControls
        target={[0, view.look, -0.3]}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.5}
        maxPolarAngle={Math.PI / 2 - 0.08}
        autoRotate={!reducedMotion}
        autoRotateSpeed={0.5}
        minAzimuthAngle={-1.2}
        maxAzimuthAngle={1.2}
      />
    </Canvas>
  );
}
