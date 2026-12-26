"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial, NormalBlending } from "three";
import { createCanvasTexture } from "@/components/three/canvasText";

const PUFFS = 7;

function smokeTexture() {
  return createCanvasTexture(64, 64, (context) => {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,0.9)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  });
}

/** Bronze bowl with three joss sticks; they glow and smoke while burning. */
export default function Incense({ burning, night }: { burning: boolean; night: boolean }) {
  const smoke = useRef<Group>(null);
  const texture = useMemo(() => smokeTexture(), []);

  useFrame(({ clock, camera }) => {
    smoke.current?.children.forEach((child, index) => {
      const puff = child as Mesh;
      const age = (clock.elapsedTime * 0.22 + index / PUFFS) % 1;
      puff.position.set(
        Math.sin(clock.elapsedTime * 0.8 + index * 1.7) * 0.12 * age,
        0.62 + age * 1.5,
        Math.cos(clock.elapsedTime * 0.6 + index) * 0.08 * age,
      );
      puff.scale.setScalar(0.08 + age * 0.38);
      puff.quaternion.copy(camera.quaternion);
      (puff.material as MeshBasicMaterial).opacity = 0.32 * Math.sin(Math.PI * age);
    });
  });

  return (
    <group>
      <mesh position={[0, 0.11, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.13, 0.22, 24]} />
        <meshStandardMaterial color="#8a6a2f" metalness={0.75} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.215, 0]}>
        <cylinderGeometry args={[0.17, 0.17, 0.02, 24]} />
        <meshStandardMaterial color="#b8ad98" roughness={1} />
      </mesh>
      {[-0.05, 0, 0.05].map((x) => (
        <group key={x} position={[x, 0.22, x === 0 ? 0.03 : 0]} rotation={[0, 0, -x * 2]}>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.36, 6]} />
            <meshStandardMaterial color="#a8322a" roughness={0.9} />
          </mesh>
          {burning && (
            <mesh position={[0, 0.37, 0]}>
              <sphereGeometry args={[0.016, 8, 8]} />
              <meshBasicMaterial color="#ff8a3c" toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
      {burning && (
        <>
          <group ref={smoke}>
            {Array.from({ length: PUFFS }, (_, index) => (
              <mesh key={index}>
                <planeGeometry />
                <meshBasicMaterial
                  map={texture}
                  transparent
                  depthWrite={false}
                  opacity={0}
                  color={night ? "#8d97ad" : "#ffffff"}
                  blending={night ? AdditiveBlending : NormalBlending}
                />
              </mesh>
            ))}
          </group>
          {night && <pointLight position={[0, 0.7, 0.2]} color="#ffb066" intensity={3} distance={5} />}
        </>
      )}
    </group>
  );
}
