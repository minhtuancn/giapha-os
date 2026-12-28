"use client";

import { OrbitControls, useTexture } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { RepeatWrapping } from "three";
import { SceneSpeed, useSceneQuality } from "@/components/three/quality";
import Tomb, { type TombData } from "./Tomb";

interface TombSceneProps {
  tomb: TombData;
  night: boolean;
  reducedMotion: boolean;
}

function Lawn() {
  const grass = useTexture("/textures/grass.webp", (texture) => {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(5, 5);
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[9, 64]} />
      <meshStandardMaterial map={grass} color="#dcf5b0" roughness={1} />
    </mesh>
  );
}

/** One grave that can be turned around. */
export default function TombScene({ tomb, night, reducedMotion }: TombSceneProps) {
  const quality = useSceneQuality(2);
  return (
    <Canvas shadows dpr={quality.dpr} frameloop={reducedMotion ? "demand" : "always"} camera={{ fov: 38, position: [2.6, 2.5, 6.2] }} aria-hidden="true">
      <SceneSpeed active={!reducedMotion} onSlow={quality.lower} />
      <color attach="background" args={[night ? "#141c2e" : "#dfeae6"]} />
      <fog attach="fog" args={[night ? "#141c2e" : "#dfeae6", 9, 17]} />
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
        target={[0, 0.85, -0.3]}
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
