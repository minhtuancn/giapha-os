"use client";

import { RoundedBox } from "@react-three/drei";
import { type ReactNode, useMemo } from "react";
import { FLOWERS } from "@/lib/graves/visit";
import { isForTwo, isRoofed, type Resident, type TombData, tombSize, type TombStyle, tombWidth, withoutIncense } from "@/lib/graves/tomb";
import { Balustrade, Block, Columns, CurvedRoof, markerGeometry, mosaic, RingWall, Screen, turtleShell } from "./Architecture";
import Incense from "./Incense";
import { Tint } from "./tint";
import { Cross, Flowers, Gifts, Headstone, Inscription, MoundBody, PALE_STONE, Pavilion, RoundBody, StoneBody, Stupa, UrnBody, useStone } from "./TombParts";

interface PartProps {
  /** From left to right as a visitor sees them. */
  residents: Resident[];
  night: boolean;
}

/** The blue-grey limestone of the north. */
const LIMESTONE = "#a3b0b3";
const LIMESTONE_DARK = "#4c5659";
const LIME = "#e9e0cc";
const GRANITE_RED = "#7d3a33";
const GRANITE_BLACK = "#35322f";

/** A carved chest on a lotus foot. */
function Chest({ x = 0, color, length = 1.95 }: { x?: number; color: string; length?: number }) {
  return (
    <group position={[x, 0.16, -0.2]} scale={[1, 0.7, 1]}>
      <Block size={[1.4, 0.14, length + 0.2]} at={[0, 0.07, 0]} color={color} />
      <Block size={[1.22, 0.1, length + 0.02]} at={[0, 0.19, 0]} color={color} />
      {/* Lotus petals around the foot. */}
      {[-1, 1].flatMap((side) =>
        Array.from({ length: 8 }, (_, index) => (
          <mesh key={`${side}${index}`} position={[side * 0.61, 0.27, ((index + 0.5) / 8 - 0.5) * length]} scale={[0.5, 0.8, 1]}>
            <sphereGeometry args={[0.11, 10, 8]} />
            <meshStandardMaterial color={color} roughness={0.65} />
          </mesh>
        )),
      )}
      {Array.from({ length: 5 }, (_, index) => (
        <mesh key={index} position={[((index + 0.5) / 5 - 0.5) * 1.15, 0.27, length / 2]} scale={[1, 0.8, 0.5]}>
          <sphereGeometry args={[0.11, 10, 8]} />
          <meshStandardMaterial color={color} roughness={0.65} />
        </mesh>
      ))}
      <Block size={[1.08, 0.34, length - 0.08]} at={[0, 0.47, 0]} color={color} />
      <Block size={[1.24, 0.09, length + 0.06]} at={[0, 0.68, 0]} color={color} />
      <Block size={[0.94, 0.08, length - 0.25]} at={[0, 0.76, 0]} color={color} />
    </group>
  );
}

function NorthRoofed({ residents, night }: PartProps) {
  const forTwo = residents.length > 1;
  const span = forTwo ? 4.1 : 1.85;
  return (
    <>
      {forTwo ? [-1.05, 1.05].map((x) => <Chest key={x} x={x} color={LIMESTONE} />) : <Chest color={LIMESTONE} />}
      <Headstone residents={residents} night={night} dark={LIMESTONE_DARK} topped={false} />
      <group position={[0, 0, -0.35]}>
        <Columns width={span} depth={2.35} from={0.16} to={2.5} color={LIMESTONE} />
        <CurvedRoof width={span + 0.75} depth={3} y={2.52} rise={0.42} lift={0.24} color={LIMESTONE} />
        <Block size={[span * 0.62, 0.34, 1.3]} at={[0, 2.95, 0]} color={LIMESTONE} />
        <CurvedRoof width={span * 0.62 + 0.6} depth={1.9} y={3.12} rise={0.42} lift={0.2} color={LIMESTONE} />
      </group>
    </>
  );
}

function NorthBalustrade({ residents, night }: PartProps) {
  return (
    <>
      <Balustrade width={2.7} depth={3.1} color={LIMESTONE} />
      <Chest color={LIMESTONE} length={1.7} />
      <Screen width={2.25} height={2.45} z={-1.42} color={LIMESTONE} />
      <Headstone residents={residents} night={night} dark={LIMESTONE_DARK} z={-1.22} />
    </>
  );
}

/** A round grave inside its wall, the screen behind it. */
function CentralRing({ residents, night }: PartProps) {
  const trim = mosaic();
  const forTwo = residents.length > 1;
  const stretch = forTwo ? 1.68 : 1;
  return (
    <>
      <RingWall radius={1.42} height={0.62} stretch={stretch} opening={forTwo ? 1.3 : 1.1} color={LIME} trim={trim} />
      {(forTwo ? [-1.02, 1.02] : [0]).map((x) => (
        <group key={x} position={[x, 0.16, 0.02]}>
          <mesh position={[0, 0.13, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.8, 0.86, 0.26, 40]} />
            <meshStandardMaterial map={trim} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.25, 0]} scale={[0.74, 0.34, 0.74]} castShadow receiveShadow>
            <sphereGeometry args={[1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={LIME} roughness={0.9} />
          </mesh>
        </group>
      ))}
      <Screen width={forTwo ? 3.2 : 2.1} height={2.05} z={-1.5} color={LIME} map={trim} />
      <Headstone residents={residents} night={night} z={-1.16} />
    </>
  );
}

/** A small shrine set with porcelain, as families build them near Huế. */
function CentralMosaic({ residents, night }: PartProps) {
  const pattern = mosaic();
  return (
    <>
      <Block size={[2.5, 0.16, 2.9]} at={[0, 0.24, -0.1]} color={LIME} map={null} />
      <group position={[0, 0.12, 0]}>
        <StoneBody />
        <Headstone residents={residents} night={night} topped={false} />
      </group>
      <group position={[0, 0, -0.25]}>
        <Columns width={2.05} depth={2.4} from={0.32} to={2.62} thickness={0.2} color="#ffffff" map={pattern} />
        <Block size={[2.4, 0.2, 2.75]} at={[0, 2.68, 0]} color="#ffffff" map={pattern} />
        <CurvedRoof width={2.8} depth={3.1} y={2.8} rise={0.4} lift={0.34} color="#d59a2f" ridge="#2f7f86" tiled />
        <Block size={[1.3, 0.34, 1.35]} at={[0, 3.2, 0]} color="#ffffff" map={pattern} />
        <CurvedRoof width={1.75} depth={1.9} y={3.38} rise={0.42} lift={0.28} color="#d59a2f" ridge="#2f7f86" tiled />
      </group>
    </>
  );
}

/** Polished granite in steps; `x` is where it lies. */
function GraniteBody({ x = 0 }: { x?: number }) {
  return (
    <group position={[x, 0.16, -0.2]}>
      {[
        [1.7, 0.16, 2.35, GRANITE_BLACK],
        [1.45, 0.16, 2.1, GRANITE_RED],
        [1.2, 0.3, 1.85, GRANITE_BLACK],
        [1.3, 0.07, 1.95, GRANITE_RED],
      ].map(([width, height, depth, color], index, steps) => (
        <Block
          key={index}
          size={[width as number, height as number, depth as number]}
          at={[0, steps.slice(0, index).reduce((sum, step) => sum + (step[1] as number), 0) + (height as number) / 2, 0]}
          color={color as string}
          roughness={0.22}
        />
      ))}
    </group>
  );
}

function SouthCanopy({ residents, night }: PartProps) {
  const forTwo = residents.length > 1;
  const span = forTwo ? 4.3 : 2.1;
  return (
    <>
      {forTwo ? [-1.05, 1.05].map((x) => <GraniteBody key={x} x={x} />) : <GraniteBody />}
      <Headstone residents={residents} night={night} topped={false} />
      <group position={[0, 0, -0.2]}>
        {[-span / 2, span / 2].flatMap((x) =>
          [-1.25, 1.25].map((z) => (
            <mesh key={`${x}${z}`} position={[x, 1.35, z]} castShadow>
              <cylinderGeometry args={[0.1, 0.12, 2.4, 20]} />
              <meshStandardMaterial color="#f3efe6" roughness={0.35} />
            </mesh>
          )),
        )}
        <Block size={[span + 0.45, 0.16, 3]} at={[0, 2.6, 0]} color="#f3efe6" map={null} />
        {forTwo ? (
          <CurvedRoof width={span + 0.6} depth={3.2} y={2.7} rise={0.72} lift={0.06} color="#b4472f" ridge="#8f3524" tiled />
        ) : (
          <>
            <Block size={[span + 0.2, 0.12, 2.7]} at={[0, 2.74, 0]} color={GRANITE_RED} roughness={0.25} />
            <CurvedRoof width={1.7} depth={1.9} y={2.82} rise={0.38} lift={0.05} color="#2f6c8c" ridge="#f3efe6" tiled />
          </>
        )}
      </group>
    </>
  );
}

/** The old lime tombs of the south: a turtle's back behind a low wall. */
function SouthTurtle({ residents, night }: PartProps) {
  const shell = turtleShell();
  const lime = "#cdbb9c";
  return (
    <>
      {[-1.2, 1.2].map((x) => (
        <Block key={x} size={[0.18, 0.5, 2.9]} at={[x, 0.41, -0.1]} color={lime} map={null} roughness={0.95} />
      ))}
      <Block size={[2.4, 1.05, 0.2]} at={[0, 0.68, -1.5]} color={lime} map={null} roughness={0.95} />
      {[-1.2, 1.2].flatMap((x) =>
        [-1.5, 1.35].map((z) => (
          <group key={`${x}${z}`} position={[x, 0.16, z]}>
            <Block size={[0.28, z < 0 ? 1.3 : 0.8, 0.28]} at={[0, z < 0 ? 0.65 : 0.4, 0]} color={lime} map={null} roughness={0.95} />
            <mesh position={[0, (z < 0 ? 1.3 : 0.8) + 0.13, 0]} scale={[1, 1.4, 1]} castShadow>
              <sphereGeometry args={[0.12, 14, 10]} />
              <meshStandardMaterial color={lime} roughness={0.9} />
            </mesh>
          </group>
        )),
      )}
      <mesh position={[0, 0.16, -0.15]} scale={[0.88, 0.72, 1.15]} castShadow receiveShadow>
        <sphereGeometry args={[1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial map={shell} roughness={0.9} />
      </mesh>
      <Headstone residents={residents} night={night} z={-1.4} />
    </>
  );
}

/** White marble at the foot of a tall cross. */
function CrossTomb({ residents, night }: PartProps) {
  const { marble } = useStone();
  return (
    <>
      <RoundedBox args={[1.5, 0.36, 2.1]} radius={0.04} position={[0, 0.34, -0.2]} castShadow receiveShadow>
        <meshStandardMaterial map={marble} roughness={0.35} />
      </RoundedBox>
      <RoundedBox args={[1.2, 0.16, 1.8]} radius={0.05} position={[0, 0.58, -0.2]} castShadow>
        <meshStandardMaterial color="#f3f0ea" roughness={0.25} />
      </RoundedBox>
      <group position={[0, 0.67, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <Cross height={1} color="#c9a34a" />
      </group>
      <Headstone residents={residents} night={night} dark="#5b5553" z={-1.36} topped={false} />
      <group position={[0, 0.16, -1.5]}>
        <Cross height={2.85} color="#f1ede4" />
      </group>
    </>
  );
}

/** A low mound between two upright markers, as Muslims are buried. */
function NisanTomb({ residents: [resident], night }: PartProps) {
  const [head, foot] = useMemo(() => [markerGeometry(1.05, 1.5), markerGeometry(0.5, 0.75)], []);
  const color = resident.prepared ? PALE_STONE : "#46605a";
  return (
    <>
      <Block size={[1.3, 0.2, 2.5]} at={[0, 0.26, -0.15]} color="#d9d3c6" />
      <mesh position={[0, 0.34, -0.15]} scale={[0.52, 0.26, 1.1]} castShadow receiveShadow>
        <sphereGeometry args={[1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#6f8a45" roughness={1} />
      </mesh>
      <mesh geometry={head} position={[0, 0.16, -1.45]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <Inscription resident={resident} dark={!resident.prepared} night={night} position={[0, 0.85, -1.31]} scale={0.8} />
      <mesh geometry={foot} position={[0, 0.16, 0.98]} castShadow>
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
    </>
  );
}

/** Low and plain, the same for everyone, as the graves of martyrs have to be. */
function MartyrTomb({ residents: [resident], night }: PartProps) {
  return (
    <>
      <Block size={[1.4, 0.26, 2.2]} at={[0, 0.29, -0.2]} color="#d9d6cf" />
      <Block size={[1.16, 0.08, 1.95]} at={[0, 0.46, -0.2]} color="#8f2b23" map={null} roughness={0.4} />
      <Headstone residents={[{ ...resident, martyr: true }]} night={night} topped={false} />
    </>
  );
}

const plain =
  (Body: () => ReactNode) =>
  function PlainTomb(props: PartProps) {
    return (
      <>
        <Body />
        <Headstone {...props} />
      </>
    );
  };

function Couple({ residents, night, shared = false }: PartProps & { shared?: boolean }) {
  return (
    <>
      {residents.map((resident, index) => (
        <group key={index} position={[index === 0 ? -1.05 : 1.05, 0, 0]}>
          <StoneBody />
          {!shared && <Headstone residents={[resident]} night={night} />}
        </group>
      ))}
      {shared && <Headstone residents={residents} night={night} />}
    </>
  );
}

const DESIGNS: Record<TombStyle, (props: PartProps) => ReactNode> = {
  slab: plain(StoneBody),
  round: plain(RoundBody),
  pavilion: (props) => (
    <>
      <StoneBody />
      <Headstone {...props} topped={false} />
      <Pavilion />
    </>
  ),
  mound: plain(MoundBody),
  stupa: ({ residents: [resident], night }) => <Stupa resident={resident} night={night} />,
  urn: plain(UrnBody),
  cross: CrossTomb,
  nisan: NisanTomb,
  martyr: MartyrTomb,
  double: Couple,
  double_shared: (props) => <Couple {...props} shared />,
  north_roofed: NorthRoofed,
  north_balustrade: NorthBalustrade,
  north_double: NorthRoofed,
  central_ring: CentralRing,
  central_mosaic: CentralMosaic,
  central_double: CentralRing,
  south_canopy: SouthCanopy,
  south_turtle: SouthTurtle,
  south_double: SouthCanopy,
};

/** Shiny floors in the south, pale ones elsewhere. */
const FLOOR: Partial<Record<TombStyle, string>> = {
  north_roofed: "#b9c1c2",
  north_balustrade: "#b9c1c2",
  north_double: "#b9c1c2",
  south_canopy: "#d8c6bd",
  south_double: "#d8c6bd",
};

const NOBODY: Resident = { name: "", lines: [] };

/** A stone seat for those who stay a while, beside the way to the grave. */
function Bench({ x }: { x: number }) {
  return (
    <group position={[x, 0, 1.98]}>
      <Block size={[1.1, 0.09, 0.34]} at={[0, 0.42, 0]} color="#c4c2ba" />
      {[-0.38, 0.38].map((side) => (
        <Block key={side} size={[0.12, 0.38, 0.28]} at={[side, 0.19, 0]} color="#aba9a1" />
      ))}
    </group>
  );
}

/** One tomb, facing +z, 3.4 long and as wide as `tombWidth` says unless the family chose its size. */
export default function Tomb({ tomb, night, highlighted = false }: { tomb: TombData; night: boolean; highlighted?: boolean }) {
  const { marble } = useStone();
  const { style } = tomb;
  const width = tombWidth(style);
  const partner = tomb.partner ?? NOBODY;
  const residents = !isForTwo(style) ? [tomb] : tomb.partnerOnLeft ? [partner, tomb] : [tomb, partner];
  const Design = DESIGNS[style];

  return (
    <Tint.Provider value={tomb.options?.color ?? null}>
    <group scale={tombSize(tomb).scale}>
      <RoundedBox args={[width, 0.16, 3.4]} radius={0.04} position={[0, 0.08, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          map={marble}
          color={FLOOR[style] ?? "#ffffff"}
          roughness={0.75}
          emissive={highlighted ? "#0d9488" : "#000000"}
          emissiveIntensity={highlighted ? 0.45 : 0}
        />
      </RoundedBox>
      <Design residents={residents} night={night} />
      {(tomb.burning || !withoutIncense(tomb.faith)) && (
        <group position={[0, 0.16, 1.22]}>
          <Incense burning={Boolean(tomb.burning)} night={night} />
        </group>
      )}
      {[-1, 1].map((side) => (
        <Flowers key={side} x={side * (width / 2 - 0.55)} color={tomb.laid?.flower ? FLOWERS[tomb.laid.flower] : undefined} />
      ))}
      {tomb.laid && <Gifts laid={tomb.laid} />}
      {isRoofed(tomb) && (
        <group scale={[width / 2.3, 1, 1]}>
          <Pavilion />
        </group>
      )}
      {tomb.options?.bench && <Bench x={width / 2 - 0.3} />}
    </group>
    </Tint.Provider>
  );
}
