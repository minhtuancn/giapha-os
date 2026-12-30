"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useRef, useState } from "react";
import { DoubleSide, type Group, MathUtils } from "three";
import type { Pose } from "@/hooks/useVisitors";
import type { CemeteryLayout } from "@/lib/graves/cemetery";
import type { Visitor } from "@/lib/graves/visitors";

/** Áo dài in quiet colours, as worn to a grave. */
const ROBES = ["#1f5f6b", "#7a2e35", "#3d4a7a", "#6a5a2c", "#4b6b45", "#5e3f6e", "#8a5a3a", "#40566b"];
const robeOf = (id: string) => ROBES[parseInt(id.slice(0, 6), 16) % ROBES.length];

const SKIN = "#e3b38c";
const TROUSERS = "#efe9dc";
const HAIR = "#241c1a";
const STRAW = "#e4cf9b";

/** Someone in áo dài: a conical hat for women, a turban for men. */
function Figure({ visitor, name, still }: { visitor: Visitor; name: string; still: boolean }) {
  const group = useRef<Group>(null);
  const body = useRef<Group>(null);
  const legs = useRef<Array<Group | null>>([]);
  // Where it first stood; afterwards it is moved frame by frame.
  const [start] = useState(visitor);
  const invalidate = useThree((state) => state.invalidate);
  const robe = robeOf(visitor.id);
  // Nobody says who they are: the two kinds in turn.
  const woman = visitor.gender ? visitor.gender === "female" : parseInt(visitor.id.slice(-1), 16) % 2 === 0;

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
    const time = clock.elapsedTime;
    const walking = far > 0.15;
    legs.current.forEach((leg, index) => {
      if (leg) leg.rotation.x = MathUtils.damp(leg.rotation.x, walking ? Math.sin(time * 7 + index * Math.PI) * 0.5 : 0, 10, delta);
    });
    if (!body.current) return;
    body.current.position.y = walking ? Math.abs(Math.sin(time * 7)) * 0.04 : Math.sin(time * 1.4) * 0.006;
    // Whoever lit incense bows three times, rests, and bows again.
    const bow = visitor.lit && !walking && time % 14 < 6 ? Math.max(0, Math.sin(((time % 14) / 6) * Math.PI * 6 - Math.PI / 2)) : 0;
    body.current.rotation.x = MathUtils.damp(body.current.rotation.x, -bow * 0.6, 6, delta);
  });

  return (
    <group ref={group} position={[start.x, 0, start.z]} rotation={[0, start.yaw, 0]}>
      {[-1, 1].map((side, index) => (
        <group
          key={side}
          ref={(leg) => {
            legs.current[index] = leg;
          }}
          position={[side * 0.075, 0.72, 0]}
        >
          <mesh position={[0, -0.33, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.095, 0.66, 14]} />
            <meshStandardMaterial color={TROUSERS} roughness={0.9} />
          </mesh>
          <mesh position={[0, -0.69, -0.05]} scale={[1, 0.6, 1.9]} castShadow>
            <sphereGeometry args={[0.06, 14, 10]} />
            <meshStandardMaterial color="#3a2c25" roughness={0.7} />
          </mesh>
        </group>
      ))}
      <group ref={body}>
        {/* The two flaps of the robe, open at the sides from the waist. */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[0, 0.58, side * 0.115]} rotation={[side * -0.09, 0, 0]} castShadow>
            <boxGeometry args={[woman ? 0.29 : 0.32, 0.72, 0.022]} />
            <meshStandardMaterial color={robe} roughness={0.7} />
          </mesh>
        ))}
        <mesh position={[0, 1.13, 0]} scale={[1, 1, 0.72]} castShadow>
          <cylinderGeometry args={[woman ? 0.165 : 0.2, woman ? 0.145 : 0.175, 0.46, 24]} />
          <meshStandardMaterial color={robe} roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.36, 0]} scale={[1, 0.45, 0.72]} castShadow>
          <sphereGeometry args={[woman ? 0.165 : 0.2, 24, 14]} />
          <meshStandardMaterial color={robe} roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.45, 0]}>
          <cylinderGeometry args={[0.062, 0.07, 0.1, 16]} />
          <meshStandardMaterial color={robe} roughness={0.7} />
        </mesh>
        {/* Hands joined in front, as in prayer. */}
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * (woman ? 0.19 : 0.22), 1.18, -0.05]} rotation={[-0.35, 0, side * 0.12]} castShadow>
              <capsuleGeometry args={[0.045, 0.2, 6, 14]} />
              <meshStandardMaterial color={robe} roughness={0.7} />
            </mesh>
            <mesh position={[side * 0.12, 1.12, -0.2]} rotation={[-1.25, 0, side * 0.62]} castShadow>
              <capsuleGeometry args={[0.04, 0.2, 6, 14]} />
              <meshStandardMaterial color={robe} roughness={0.7} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 1.2, -0.31]} rotation={[-0.35, 0, 0]} scale={[0.75, 1.5, 0.75]} castShadow>
          <sphereGeometry args={[0.05, 14, 12]} />
          <meshStandardMaterial color={SKIN} roughness={0.6} />
        </mesh>
        {visitor.lit && (
          <group position={[0, 1.26, -0.33]} rotation={[-0.35, 0, 0]}>
            {[-0.018, 0, 0.018].map((x) => (
              <group key={x} position={[x, 0, 0]}>
                <mesh position={[0, 0.16, 0]}>
                  <cylinderGeometry args={[0.005, 0.005, 0.32, 6]} />
                  <meshStandardMaterial color="#a8322a" roughness={0.9} />
                </mesh>
                <mesh position={[0, 0.325, 0]}>
                  <sphereGeometry args={[0.011, 8, 8]} />
                  <meshBasicMaterial color="#ff8a3c" toneMapped={false} />
                </mesh>
              </group>
            ))}
          </group>
        )}
        <mesh position={[0, 1.6, 0]} scale={[0.88, 1.08, 0.95]} castShadow>
          <sphereGeometry args={[0.125, 28, 22]} />
          <meshStandardMaterial color={SKIN} roughness={0.6} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.042, 1.615, -0.112]}>
            <sphereGeometry args={[0.011, 8, 8]} />
            <meshStandardMaterial color={HAIR} />
          </mesh>
        ))}
        <mesh position={[0, 1.635, 0.022]} scale={[0.92, 1.05, 0.98]} rotation={[0.35, 0, 0]} castShadow>
          <sphereGeometry args={[0.132, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color={HAIR} roughness={0.85} />
        </mesh>
        {woman ? (
          <>
            <mesh position={[0, 1.4, 0.115]} scale={[0.9, 1.9, 0.4]} castShadow>
              <sphereGeometry args={[0.1, 18, 14]} />
              <meshStandardMaterial color={HAIR} roughness={0.85} />
            </mesh>
            <mesh position={[0, 1.79, 0.01]} castShadow>
              <coneGeometry args={[0.27, 0.22, 36, 1, true]} />
              <meshStandardMaterial color={STRAW} roughness={0.85} side={DoubleSide} />
            </mesh>
          </>
        ) : (
          <mesh position={[0, 1.69, 0.005]} rotation={[Math.PI / 2 - 0.12, 0, 0]} castShadow>
            <torusGeometry args={[0.105, 0.036, 12, 30]} />
            <meshStandardMaterial color={robe} roughness={0.6} />
          </mesh>
        )}
      </group>
      <Html position={[0, 2.1, 0]} center zIndexRange={[4, 0]} style={{ pointerEvents: "none" }}>
        <span className="whitespace-nowrap rounded-full bg-teal-800/90 px-2.5 py-0.5 text-sm font-semibold text-white">{name}</span>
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
