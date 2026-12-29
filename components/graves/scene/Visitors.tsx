"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useRef, useState } from "react";
import { type Group, MathUtils } from "three";
import type { Pose } from "@/hooks/useVisitors";
import type { CemeteryLayout } from "@/lib/graves/cemetery";
import type { Visitor } from "@/lib/graves/visitors";

/** Áo dài in quiet colours, as worn to a grave. */
const ROBES = ["#1f5f6b", "#7a2e35", "#3d4a7a", "#6a5a2c", "#4b6b45", "#5e3f6e", "#8a5a3a", "#40566b"];
const robeOf = (id: string) => ROBES[parseInt(id.slice(0, 6), 16) % ROBES.length];

function Figure({ visitor, name, still }: { visitor: Visitor; name: string; still: boolean }) {
  const group = useRef<Group>(null);
  const body = useRef<Group>(null);
  // Where it first stood; afterwards it is moved frame by frame.
  const [start] = useState(visitor);
  const invalidate = useThree((state) => state.invalidate);
  const robe = robeOf(visitor.id);

  useEffect(() => {
    if (still) group.current?.position.set(visitor.x, 0, visitor.z);
    invalidate();
  }, [visitor, still, invalidate]);

  // News comes every two seconds: walk there instead of jumping.
  useFrame(({ clock }, delta) => {
    const { current: at } = group;
    if (!at || still) return;
    const far = Math.hypot(visitor.x - at.position.x, visitor.z - at.position.z);
    const near = 1 - Math.exp(-Math.min(delta, 0.1) * 1.8);
    at.position.x += (visitor.x - at.position.x) * near;
    at.position.z += (visitor.z - at.position.z) * near;
    const turn = MathUtils.euclideanModulo(visitor.yaw - at.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
    at.rotation.y += turn * near;
    if (body.current) body.current.position.y = far > 0.15 ? Math.abs(Math.sin(clock.elapsedTime * 7)) * 0.05 : 0;
  });

  return (
    <group ref={group} position={[start.x, 0, start.z]} rotation={[0, start.yaw, 0]}>
      <group ref={body}>
        <mesh position={[0, 0.3, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.15, 0.6, 12]} />
          <meshStandardMaterial color="#efe9dc" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.8, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.27, 1.02, 16]} />
          <meshStandardMaterial color={robe} roughness={0.75} />
        </mesh>
        {/* Hands joined in front, as in prayer. */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.13, 1.06, -0.15]} rotation={[-0.95, 0, side * 0.42]} castShadow>
            <capsuleGeometry args={[0.055, 0.32, 4, 10]} />
            <meshStandardMaterial color={robe} roughness={0.75} />
          </mesh>
        ))}
        <mesh position={[0, 1.1, -0.31]}>
          <sphereGeometry args={[0.06, 12, 10]} />
          <meshStandardMaterial color="#e3b38c" roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.48, 0]} castShadow>
          <sphereGeometry args={[0.15, 20, 16]} />
          <meshStandardMaterial color="#e3b38c" roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.52, 0.025]} castShadow>
          <sphereGeometry args={[0.158, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#241c1a" roughness={0.9} />
        </mesh>
      </group>
      <Html position={[0, 1.95, 0]} center zIndexRange={[4, 0]} style={{ pointerEvents: "none" }}>
        <span className="whitespace-nowrap rounded-full bg-teal-800/90 px-2.5 py-0.5 text-xs font-semibold text-white">{name}</span>
      </Html>
    </group>
  );
}

interface VisitorsProps {
  visitors: Array<Visitor & { label: string }>;
  layout: CemeteryLayout;
  selected: CemeteryLayout["spots"][number] | undefined;
  walking: boolean;
  /** Filled here: where I stand, for the others. */
  poseRef: RefObject<(() => Pose) | null>;
  still: boolean;
}

/** The family members who are here at the same time. On foot I do not see myself. */
export default function Visitors({ visitors, layout, selected, walking, poseRef, still }: VisitorsProps) {
  const camera = useThree((state) => state.camera);
  // Not everybody on the same spot.
  const aside = useRef<number | null>(null);
  useEffect(() => {
    aside.current ??= Math.random() * 2 - 1;
    const step = aside.current;
    poseRef.current = () => {
      if (walking) return { x: camera.position.x, z: camera.position.z, yaw: camera.rotation.y };
      if (selected) return { x: selected.x + step * 1.1, z: selected.z + 2.5, yaw: 0 };
      return { x: step * 1.6, z: layout.depth / 2 + 1.5, yaw: 0 };
    };
    return () => {
      poseRef.current = null;
    };
  }, [camera, layout, selected, walking, poseRef]);

  return visitors.filter(({ me }) => !me || !walking).map(({ label, ...visitor }) => <Figure key={visitor.id} visitor={visitor} name={label} still={still} />);
}
