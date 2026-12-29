"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { MapContainer, Marker, Polyline, useMap, useMapEvents } from "react-leaflet";
import { bearing, type Drawing, type Placed, placeAt, seenFrom, type Shape } from "@/lib/graves/drawing";
import type { Corner } from "@/lib/graves/plan";
import DrawnShapes, { BOUNDARY, DrawnBox, useScale } from "./DrawnShapes";
import MapLayers from "./MapLayers";

const HANOI: Corner = [21.0285, 105.8542];
const TOMB = "#0d9488";
/** Pixels a finger may slip during a tap. */
const TAP = 12;

/** Big enough for a finger, with a smaller mark in the middle. */
const handle = (mark: string) => L.divIcon({ className: "", html: `<span style="display:flex;width:44px;height:44px;align-items:center;justify-content:center">${mark}</span>`, iconSize: [44, 44], iconAnchor: [22, 22] });
const dot = (size: number, color: string, more = "") => `<span style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.6);${more}"></span>`;
const MOVE = handle(dot(22, "#0f766e"));
const TURN = handle(dot(20, "#f59e0b"));
const SIZE = handle(dot(18, "#1c1917", "border-radius:3px"));
const POINT = handle(dot(18, "#d97706"));
const BETWEEN = handle(dot(12, "#a8a29e", "opacity:.85"));
const DRAFT = L.divIcon({ className: "", html: dot(16, "#d97706"), iconSize: [16, 16], iconAnchor: [8, 8] });

export interface EditorTomb {
  id: string;
  name: string;
  at: Corner | null;
  facing: number | null;
  width: number;
  length: number;
}

interface MapEditorViewProps {
  center: Corner | null;
  drawing: Drawing;
  tombs: EditorTomb[];
  /** What others drew around it, only to look at. */
  backdrop: Drawing | null;
  nameOf: (shape: Shape) => string;
  /** Points of the line being drawn. */
  draft: Corner[] | null;
  /** The box, or the corners, that can be moved now. */
  box: (Placed & { fixed: boolean }) | null;
  line: { points: Corner[]; closed: boolean } | null;
  chosenId: string | null;
  onTap: ((at: Corner) => void) | null;
  onPick: (id: string | null) => void;
  onBox: (box: Partial<Placed>, end: boolean) => void;
  onLine: (points: Corner[], end: boolean) => void;
  labels: { move: string; turn: string; size: string; point: string; between: string };
  full: boolean;
}

function Taps({ onTap, onPick }: Pick<MapEditorViewProps, "onTap" | "onPick">) {
  const pressedRef = useRef<L.Point | null>(null);
  const map = useMapEvents({
    // Letting go of a handle beside it is a click on the map to the browser, but nobody tapped there.
    click: ({ latlng, containerPoint }) => {
      if (pressedRef.current && pressedRef.current.distanceTo(containerPoint) > TAP) return;
      if (onTap) onTap([latlng.lat, latlng.lng]);
      else onPick(null);
    },
  });
  useEffect(() => {
    const container = map.getContainer();
    const press = (event: PointerEvent) => {
      pressedRef.current = map.mouseEventToContainerPoint(event);
    };
    container.addEventListener("pointerdown", press, true);
    return () => container.removeEventListener("pointerdown", press, true);
  }, [map]);
  const active = onTap !== null;
  useEffect(() => {
    map.getContainer().style.cursor = active ? "crosshair" : "";
  }, [map, active]);
  return null;
}

/** The map does not notice by itself that it was given another size. */
function Resize({ full }: { full: boolean }) {
  const map = useMap();
  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize({ animate: false }), 50);
    return () => clearTimeout(timer);
  }, [map, full]);
  return null;
}

/** Goes near enough to take hold of what was chosen. */
function Approach({ chosenId, box }: Pick<MapEditorViewProps, "chosenId" | "box">) {
  const map = useMap();
  const side = box ? Math.max(box.width, box.length) : null;
  const [lat, lng] = box?.at ?? [null, null];
  useEffect(() => {
    if (!chosenId || !side || lat === null || lng === null) return;
    const metres = (156_543.03 * Math.cos((lat * Math.PI) / 180)) / 2 ** map.getZoom();
    const closer = Math.ceil(Math.log2(70 / (side / metres)));
    if (side / metres < 40 && closer > 0) map.setView([lat, lng], Math.min(map.getMaxZoom(), map.getZoom() + closer), { animate: false });
    else if (!map.getBounds().contains([lat, lng])) map.panTo([lat, lng], { animate: false });
    // Only when something else is chosen, not while it is being moved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, chosenId]);
  return null;
}

const positionOf = (event: L.LeafletEvent): Corner => {
  const { lat, lng } = (event.target as L.Marker).getLatLng();
  return [lat, lng];
};

function Handle({ at, icon, title, onMove }: { at: Corner; icon: L.DivIcon; title: string; onMove: (at: Corner, end: boolean) => void }) {
  return (
    <Marker position={at} icon={icon} draggable title={title} alt={title} zIndexOffset={1000} eventHandlers={{ drag: (event) => onMove(positionOf(event), false), dragend: (event) => onMove(positionOf(event), true) }} />
  );
}

function BoxHandles({ box, onBox, labels }: { box: Placed & { fixed: boolean } } & Pick<MapEditorViewProps, "onBox" | "labels">) {
  const { metres } = useScale();
  const front = placeAt(box, 0, box.length / 2);
  const reach = placeAt(box, 0, box.length / 2 + 40 * metres);
  return (
    <>
      <Polyline positions={[front, reach]} interactive={false} pathOptions={{ color: BOUNDARY, weight: 2, dashArray: "4 4" }} />
      <Handle at={box.at} icon={MOVE} title={labels.move} onMove={(at, end) => onBox({ at }, end)} />
      <Handle at={reach} icon={TURN} title={labels.turn} onMove={(at, end) => onBox({ facing: bearing(box.at, at) }, end)} />
      {!box.fixed && (
        <Handle
          at={placeAt(box, box.width / 2, box.length / 2)}
          icon={SIZE}
          title={labels.size}
          onMove={(at, end) => {
            const [x, z] = seenFrom(box, at);
            onBox({ width: 2 * Math.abs(x), length: 2 * Math.abs(z) }, end);
          }}
        />
      )}
    </>
  );
}

function LineHandles({ points, closed, onLine, labels }: { points: Corner[]; closed: boolean } & Pick<MapEditorViewProps, "onLine" | "labels">) {
  const halves = points.flatMap((point, index): Array<{ after: number; at: Corner }> => {
    const next = points[index + 1] ?? (closed ? points[0] : null);
    return next ? [{ after: index, at: [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2] }] : [];
  });
  return (
    <>
      {halves.map(({ after, at }) => (
        <Marker key={`half-${after}-${points.length}`} position={at} icon={BETWEEN} title={labels.between} alt={labels.between} eventHandlers={{ click: () => onLine([...points.slice(0, after + 1), at, ...points.slice(after + 1)], true) }} />
      ))}
      {points.map((point, index) => (
        <Handle key={`${index}-${points.length}`} at={point} icon={POINT} title={labels.point} onMove={(at, end) => onLine(points.map((other, place) => (place === index ? at : other)), end)} />
      ))}
    </>
  );
}

export default function MapEditorView({ center, drawing, tombs, backdrop, nameOf, draft, box, line, chosenId, onTap, onPick, onBox, onLine, labels, full }: MapEditorViewProps) {
  const placed = tombs.filter((tomb): tomb is EditorTomb & { at: Corner } => tomb.at !== null);
  // Only where the map opens; it must not move while someone draws.
  const seen = [...drawing.boundary, ...drawing.shapes.flatMap((shape) => (shape.kind === "path" ? shape.points : [shape.at])), ...placed.map(({ at }) => at)];
  const around = seen.length > 1 ? seen : [...seen, ...(backdrop?.boundary ?? [])];
  const view =
    around.length > 1 ? { bounds: L.latLngBounds(around), boundsOptions: { padding: [40, 40] as [number, number], maxZoom: 19 } } : { center: around[0] ?? center ?? HANOI, zoom: around.length || center ? 18 : 11 };
  const silent = onTap !== null;
  return (
    <MapContainer {...view} maxZoom={21} className="z-0 h-full w-full">
      <MapLayers satellite />
      <Taps onTap={onTap} onPick={onPick} />
      <Resize full={full} />
      <Approach chosenId={chosenId} box={box} />
      {backdrop && <DrawnShapes drawing={backdrop} nameOf={nameOf} silent boundaryColor="#a8a29e" />}
      <DrawnShapes drawing={drawing} nameOf={nameOf} chosenId={chosenId} onPick={onPick} silent={silent} />
      {placed.map((tomb) => (
        <DrawnBox key={tomb.id} box={{ ...tomb, facing: tomb.facing ?? 180 }} color={TOMB} fill={0.6} chosen={tomb.id === chosenId} name={silent ? undefined : tomb.name} onPick={silent ? undefined : () => onPick(tomb.id)} />
      ))}
      {draft && (
        <>
          <Polyline positions={draft} interactive={false} pathOptions={{ color: BOUNDARY, weight: 3 }} />
          {draft.map((point, index) => (
            <Marker key={index} position={point} icon={DRAFT} interactive={false} />
          ))}
        </>
      )}
      {box && !silent && <BoxHandles box={box} onBox={onBox} labels={labels} />}
      {line && !silent && <LineHandles {...line} onLine={onLine} labels={labels} />}
    </MapContainer>
  );
}
