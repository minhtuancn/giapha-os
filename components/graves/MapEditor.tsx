"use client";

import { ArrowCounterClockwise, Buildings, CopySimple, CornersIn, CornersOut, Crosshair, DoorOpen, type Icon, MapTrifold, Path, Polygon, Rectangle, SquaresFour, SquareSplitHorizontal, Trash } from "@phosphor-icons/react";
import SearchSelect from "@/components/SearchSelect";
import dynamic from "next/dynamic";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { useFullView } from "@/hooks/useFullView";
import { BOXES, type BoxKind, type BoxShape, boxCorners, carried, changeBetween, type Drawing, type DrawingChange, isInside, isNothing, MAX_SHAPES, newId, PATH_WIDTH, pathLength, type Placed, placeAt, roundCorner, type Shape, turn } from "@/lib/graves/drawing";
import { boundaryArea, boundaryCenter, type Corner, MAX_CORNERS } from "@/lib/graves/plan";
import { findHere, TOO_VAGUE } from "@/lib/places/here";
import type { MapFind } from "@/lib/places/open-map";
import { customFetch } from "@/utils/api/fetch";
import type { EditorTomb } from "./MapEditorView";
import MetreInput from "./MetreInput";
import { useShapeName } from "./useShapeName";

const MapEditorView = dynamic(() => import("./MapEditorView"), { ssr: false });

/** No shape has such an id. */
const BOUNDARY_ID = "#boundary";
const MOST_STEPS = 60;
const NO_TOMBS: EditorTomb[] = [];

type Tool = "boundary" | "path" | BoxKind;
const TOOLS: Array<{ tool: Tool; icon: Icon }> = [
  { tool: "boundary", icon: Polygon },
  { tool: "path", icon: Path },
  { tool: "gate", icon: DoorOpen },
  { tool: "area", icon: SquaresFour },
  { tool: "single", icon: Rectangle },
  { tool: "double", icon: SquareSplitHorizontal },
  { tool: "building", icon: Buildings },
];
const isLine = (tool: Tool | null) => tool === "boundary" || tool === "path";

interface Page extends Drawing {
  tombs: EditorTomb[];
}

/** Where the plan of the area wants its tombs, seen from the middle of the area. */
export interface PlannedSpots {
  width: number;
  length: number;
  facing: number | null;
  spots: Array<{ id: string; x: number; z: number }>;
}

export interface MapEditorProps {
  start: Drawing;
  center: Corner | null;
  /** Graves of the family, to put where they are. */
  tombs?: EditorTomb[];
  backdrop?: Drawing | null;
  planned?: PlannedSpots | null;
  /** Usual sides of a tomb area here. */
  area?: Partial<Placed>;
  /** Gives back what went wrong. */
  onSave: (change: DrawingChange, tombs: EditorTomb[]) => Promise<string | null>;
  onClose: () => void;
}

/** Draws a cemetery on the map in metres: taps put things down, handles move, turn and size them. */
export default function MapEditor({ start, center, tombs = NO_TOMBS, backdrop = null, planned = null, area, onSave, onClose }: MapEditorProps) {
  const t = useTranslations("mapDrawing");
  const tFull = useTranslations("scene3d");
  const format = useFormatter();
  const nameOf = useShapeName();
  const id = useId();
  const { full, toggle, fullClass } = useFullView();
  const [first] = useState<Page>(() => ({ ...start, tombs }));
  // `step` names what is being changed: dragging or typing on counts as one step back.
  const [{ page, past }, setHistory] = useState<{ page: Page; past: Page[]; step: string | null }>({ page: first, past: [], step: null });
  const [tool, setTool] = useState<Tool | null>(null);
  const [draft, setDraft] = useState<Corner[]>([]);
  const [chosenId, setChosenId] = useState<string | null>(null);
  /** A grave of the family that waits for a tap. */
  const [puttingId, setPuttingId] = useState<string | null>(null);
  const [facing, setFacing] = useState(area?.facing ?? 180);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);
  /** What came from the open map. */
  const [taken, setTaken] = useState<string | null>(null);

  const change = (to: (before: Page) => Page, name: string | null = null) =>
    setHistory((before) => ({
      page: to(before.page),
      past: name !== null && name === before.step ? before.past : [...before.past, before.page].slice(-MOST_STEPS),
      step: name,
    }));
  const settle = () => setHistory((before) => ({ ...before, step: null }));

  const shape = page.shapes.find((one) => one.id === chosenId) ?? null;
  const tomb = page.tombs.find((one) => one.id === chosenId && one.at) ?? null;
  const boundaryChosen = chosenId === BOUNDARY_ID && page.boundary.length >= 3;
  const tombFacing = (one: EditorTomb) => one.facing ?? facing;

  const editShape = (values: Partial<Shape>, name: string | null) =>
    change((before) => ({ ...before, shapes: before.shapes.map((one) => (one.id === chosenId ? ({ ...one, ...values } as Shape) : one)) }), name && `${chosenId}:${name}`);
  const editTomb = (values: Partial<EditorTomb>, name: string) =>
    change((before) => ({ ...before, tombs: before.tombs.map((one) => (one.id === chosenId ? { ...one, ...values } : one)) }), `${chosenId}:${name}`);

  /** The tombs inside an area go where it goes. */
  const moveArea = (area: BoxShape, values: Partial<Placed>) => {
    const to = { ...area, ...values };
    const corners = boxCorners(area);
    change(
      (before) => ({
        ...before,
        shapes: before.shapes.map((one) => (one.id === area.id ? to : (one.kind === "single" || one.kind === "double") && isInside(one.at, corners) ? { ...one, ...carried(one, area, to) } : one)),
        tombs: before.tombs.map((one) => (one.at && isInside(one.at, corners) ? { ...one, ...carried({ at: one.at, facing: tombFacing(one) }, area, to) } : one)),
      }),
      `${area.id}:${Object.keys(values).join()}`,
    );
  };

  const editBox = (values: Partial<Placed>, end: boolean) => {
    const clean: Partial<Placed> = { ...values, ...(values.at && { at: roundCorner(values.at) }) };
    if (shape && shape.kind !== "path") {
      for (const side of ["width", "length"] as const) {
        const [least, most] = BOXES[shape.kind][side];
        if (clean[side] !== undefined) clean[side] = Math.round(Math.min(most, Math.max(least, clean[side])) * 10) / 10;
      }
      if (shape.kind === "area" && (clean.at || clean.facing !== undefined)) moveArea(shape, clean);
      else editShape(clean, Object.keys(values).join());
    } else if (tomb) editTomb(clean, Object.keys(values).join());
    if (values.facing !== undefined) setFacing(values.facing);
    if (end) settle();
  };

  const editLine = (points: Corner[], end: boolean) => {
    if (points.length > MAX_CORNERS) return;
    const clean = points.map(roundCorner);
    if (boundaryChosen) change((before) => ({ ...before, boundary: clean }), "boundary:points");
    else editShape({ points: clean }, "points");
    if (end) settle();
  };

  const add = (one: Shape) => {
    change((before) => ({ ...before, shapes: [...before.shapes, one] }));
    setChosenId(one.id);
  };

  const tap = (place: Corner) => {
    const at = roundCorner(place);
    if (puttingId) {
      change((before) => ({ ...before, tombs: before.tombs.map((one) => (one.id === puttingId ? { ...one, at, facing: one.facing ?? facing } : one)) }));
      setChosenId(puttingId);
      setPuttingId(null);
    } else if (isLine(tool)) {
      setDraft((before) => (before.length < MAX_CORNERS ? [...before, at] : before));
    } else if (tool && page.shapes.length < MAX_SHAPES) {
      const kind = tool as BoxKind;
      const own = kind === "area" ? area : null;
      add({ id: newId(), kind, label: "", at, facing, width: own?.width ?? BOXES[kind].width[2], length: own?.length ?? BOXES[kind].length[2] });
      setTool(null);
    }
  };

  const locate = () =>
    findHere()
      .then((here) => (here.accuracy <= TOO_VAGUE ? tap([here.lat, here.lng]) : setError(t("noPosition"))))
      .catch(() => setError(t("noPosition")));

  const middle = boundaryCenter(page.boundary) ?? center;
  /** Puts what the open map shows into the drawing, to be looked at and saved like anything drawn by hand. */
  const askMap = async () => {
    if (!middle) return;
    setAsking(true);
    setError(null);
    setTaken(null);
    const response = await customFetch(`/api/v1/places/open-map?at=${middle.map((part) => part.toFixed(6)).join(",")}`).catch(() => null);
    const found: MapFind | null = response?.ok ? await response.json().catch(() => null) : null;
    setAsking(false);
    if (!found) return setError(t(response?.status === 404 ? "openMapNothing" : "openMapBusy"));
    const known = new Set(page.shapes.map((one) => one.id));
    const added = found.shapes.filter((one) => !known.has(one.id)).slice(0, MAX_SHAPES - page.shapes.length);
    const outline = page.boundary.length < 3;
    if (outline || added.length) change((before) => ({ ...before, boundary: outline ? found.boundary : before.boundary, shapes: [...before.shapes, ...added] }));
    setTaken(t("openMapTaken", { name: found.name || t("kinds.boundary"), area: format.number(Math.round(boundaryArea(found.boundary))), outline: String(outline), count: added.length }));
  };

  const take = (next: Tool) => {
    setChosenId(null);
    setPuttingId(null);
    setDraft([]);
    setTool(tool === next ? null : next);
  };

  const finish = () => {
    if (tool === "boundary") {
      change((before) => ({ ...before, boundary: draft }));
      setChosenId(BOUNDARY_ID);
    } else add({ id: newId(), kind: "path", label: "", points: draft, width: PATH_WIDTH[2] });
    setDraft([]);
    setTool(null);
  };

  const remove = () => {
    if (boundaryChosen) change((before) => ({ ...before, boundary: [] }));
    else change((before) => ({ ...before, shapes: before.shapes.filter((one) => one.id !== chosenId) }));
    setChosenId(null);
  };

  /** The next tomb of a row stands to the right of the last. */
  const beside = (box: BoxShape) => add({ ...box, id: newId(), label: "", at: roundCorner(placeAt(box, box.width + 0.6, 0)) });

  const followPlan = (box: BoxShape) => {
    if (!planned) return;
    const faces = planned.facing ?? box.facing;
    const spots = new Map(planned.spots.map((spot) => [spot.id, spot]));
    change((before) => ({
      ...before,
      shapes: before.shapes.map((one) => (one.id === box.id ? { ...box, facing: faces, width: planned.width, length: planned.length } : one)),
      tombs: before.tombs.map((one) => {
        const spot = spots.get(one.id);
        return spot ? { ...one, at: roundCorner(placeAt({ at: box.at, facing: faces }, spot.x, spot.z)), facing: faces } : one;
      }),
    }));
  };

  const drawingChange = changeBetween(first, page);
  const moved = page.tombs.filter((one, index) => one.at && one !== first.tombs[index]);
  const changed = !isNothing(drawingChange) || moved.length > 0;
  const save = () =>
    startTransition(async () => {
      setError(null);
      setError(await onSave(drawingChange, moved).catch(() => t("failed")));
    });
  const close = () => {
    if (!changed || confirm(t("leave"))) onClose();
  };

  const metres = (value: number) => t("metres", { value: format.number(value, { maximumFractionDigits: 1 }) });
  const squares = (value: number) => t("squareMetres", { value: format.number(Math.round(value)) });
  const measures = boundaryChosen
    ? squares(boundaryArea(page.boundary))
    : shape?.kind === "path"
      ? metres(pathLength(shape.points))
      : shape
        ? squares(shape.width * shape.length)
        : null;
  const hint = puttingId
    ? t("hints.tomb", { name: page.tombs.find((one) => one.id === puttingId)?.name ?? "" })
    : tool && isLine(tool)
      ? draft.length > 1
        ? tool === "boundary" && draft.length > 2
          ? squares(boundaryArea(draft))
          : metres(pathLength(draft))
        : t(`hints.${tool as "boundary" | "path"}`)
      : tool
        ? t("hints.box", { name: t(`kinds.${tool}`) })
        : chosenId
          ? t("hints.chosen")
          : t("hints.start");
  const box = shape && shape.kind !== "path" ? { ...shape, fixed: false } : tomb?.at ? { at: tomb.at, facing: tombFacing(tomb), width: tomb.width, length: tomb.length, fixed: true } : null;
  const line = boundaryChosen ? { points: page.boundary, closed: true } : shape?.kind === "path" ? { points: shape.points, closed: false } : null;
  const busy = tool !== null || puttingId !== null;
  const button = "btn min-h-11 gap-2 disabled:opacity-60";
  const iconSize = "size-5 shrink-0";

  return (
    <section aria-label={t("title")} className={`flex flex-col gap-3 ${full ? "bg-stone-50 p-2 dark:bg-stone-900" : ""} ${fullClass}`}>
      <div role="toolbar" aria-label={t("tools")} className="flex shrink-0 gap-2 overflow-x-auto p-0.5 sm:flex-wrap">
        {TOOLS.map(({ tool: one, icon: Symbol }) => (
          <button key={one} type="button" aria-pressed={tool === one} onClick={() => take(one)} className={`${tool === one ? "btn-primary" : "btn"} min-h-11 shrink-0 gap-2`}>
            <Symbol weight="duotone" className={iconSize} aria-hidden="true" />
            {t(`kinds.${one}`)}
          </button>
        ))}
      </div>
      <div className={`relative overflow-hidden rounded-3xl border border-stone-200 dark:border-stone-700 ${full ? "min-h-40 flex-1" : "h-[60dvh] min-h-80"}`}>
        <MapEditorView
          center={center}
          drawing={page}
          tombs={page.tombs}
          backdrop={backdrop}
          nameOf={nameOf}
          draft={isLine(tool) ? draft : null}
          box={busy ? null : box}
          line={busy ? null : line}
          chosenId={chosenId}
          onTap={busy ? tap : null}
          onPick={setChosenId}
          onBox={editBox}
          onLine={editLine}
          labels={{ move: t("move"), turn: t("turn"), size: t("size"), point: t("point"), between: t("between") }}
          full={full}
        />
        <button type="button" onClick={toggle} aria-pressed={full} className="btn absolute bottom-6 left-2 z-10 min-h-11 gap-2 bg-white dark:bg-stone-800">
          {full ? <CornersIn weight="bold" className={iconSize} aria-hidden="true" /> : <CornersOut weight="bold" className={iconSize} aria-hidden="true" />}
          <span className="max-sm:sr-only">{tFull(full ? "leaveFull" : "full")}</span>
        </button>
      </div>
      <div className={`space-y-3 ${full ? "max-h-[42dvh] shrink-0 overflow-y-auto" : ""}`}>
        <p role="status" className="text-base text-stone-700 dark:text-stone-200">
          {hint}
          {taken && !busy && <span className="mt-1 block">{taken}</span>}
        </p>
        {error && (
          <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {isLine(tool) && (
            <>
              <button type="button" disabled={draft.length < (tool === "boundary" ? 3 : 2)} onClick={finish} className="btn-primary min-h-11 disabled:opacity-60">
                {t("finish")}
              </button>
              <button type="button" disabled={!draft.length} onClick={() => setDraft((before) => before.slice(0, -1))} className={button}>
                <ArrowCounterClockwise className={iconSize} aria-hidden="true" />
                {t("undoPoint")}
              </button>
            </>
          )}
          {busy ? (
            <>
              <button type="button" onClick={locate} className={button}>
                <Crosshair weight="duotone" className={iconSize} aria-hidden="true" />
                {t("here")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTool(null);
                  setPuttingId(null);
                  setDraft([]);
                }}
                className={button}
              >
                {t("cancel")}
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={!changed || pending} onClick={save} className="btn-primary min-h-11 disabled:opacity-60">
                {t(pending ? "saving" : "save")}
              </button>
              <button
                type="button"
                disabled={!past.length || pending}
                onClick={() => {
                  setHistory({ page: past[past.length - 1], past: past.slice(0, -1), step: null });
                  setChosenId(null);
                }}
                className={button}
              >
                <ArrowCounterClockwise className={iconSize} aria-hidden="true" />
                {t("undo")}
              </button>
              {middle && (
                <button type="button" disabled={pending || asking} onClick={askMap} className={button}>
                  <MapTrifold weight="duotone" className={iconSize} aria-hidden="true" />
                  {t(asking ? "openMapAsking" : "openMap")}
                </button>
              )}
              <button type="button" disabled={pending} onClick={close} className={button}>
                {t("close")}
              </button>
            </>
          )}
        </div>

        {!busy && (shape || tomb || boundaryChosen) && (
          <div className="grid gap-3 rounded-2xl border border-amber-400 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 dark:bg-stone-900">
            <p className="text-base font-bold text-stone-900 sm:col-span-2 lg:col-span-4 dark:text-stone-100">
              {boundaryChosen ? t("kinds.boundary") : shape ? nameOf(shape) : tomb?.name}
              {measures && <span className="font-normal"> · {measures}</span>}
            </p>
            {shape && (
              <div className="sm:col-span-2">
                <label htmlFor={`${id}-label`} className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
                  {t("label")}
                </label>
                <input id={`${id}-label`} maxLength={80} value={shape.label} onChange={(event) => editShape({ label: event.target.value }, "label")} className="input-base min-h-11 w-full text-base" />
              </div>
            )}
            {shape?.kind === "path" && <MetreInput key={shape.id} label={t("width")} value={shape.width} usual={PATH_WIDTH[2]} min={PATH_WIDTH[0]} max={PATH_WIDTH[1]} step={0.1} onChange={(width) => editShape({ width: width ?? PATH_WIDTH[2] }, "width")} />}
            {shape && shape.kind !== "path" && (
              <>
                {(["width", "length"] as const).map((side) => {
                  const [least, most, usual] = BOXES[shape.kind][side];
                  return <MetreInput key={`${shape.id}-${side}`} label={t(side)} value={shape[side]} usual={usual} min={least} max={most} step={0.1} onChange={(value) => editShape({ [side]: value ?? usual }, side)} />;
                })}
              </>
            )}
            {box && (
              <div className="sm:col-span-2">
                <label htmlFor={`${id}-facing`} className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
                  {t("facing", { degrees: box.facing, direction: t(`directions.${Math.round(box.facing / 45) % 8}`) })}
                </label>
                <input id={`${id}-facing`} type="range" min={0} max={359} value={box.facing} onChange={(event) => editBox({ facing: turn(Number(event.target.value)) }, false)} className="h-11 w-full accent-teal-700" />
              </div>
            )}
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
              {(shape?.kind === "single" || shape?.kind === "double") && page.shapes.length < MAX_SHAPES && (
                <button type="button" onClick={() => beside(shape)} className={button}>
                  <CopySimple weight="duotone" className={iconSize} aria-hidden="true" />
                  {t("beside")}
                </button>
              )}
              {shape?.kind === "area" && planned && planned.spots.length > 0 && (
                <button type="button" onClick={() => followPlan(shape)} className={button}>
                  <SquaresFour weight="duotone" className={iconSize} aria-hidden="true" />
                  {t("followPlan")}
                </button>
              )}
              {(shape || boundaryChosen) && (
                <button type="button" onClick={remove} className={`${button} text-rose-700 dark:text-rose-300`}>
                  <Trash weight="duotone" className={iconSize} aria-hidden="true" />
                  {t("remove")}
                </button>
              )}
            </div>
          </div>
        )}

        {!busy && page.tombs.length > 0 && (
          <div className="max-w-md">
            <label htmlFor={`${id}-tomb`} className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
              {t("familyTombs")}
            </label>
            <SearchSelect
              id={`${id}-tomb`}
              value=""
              placeholder={t("chooseTomb")}
              options={page.tombs.map((one) => ({ value: one.id, label: one.at ? one.name : t("withoutPlace", { name: one.name }) }))}
              onChange={(next) => {
                const wanted = page.tombs.find((one) => one.id === next);
                if (!wanted) return;
                setChosenId(wanted.at ? wanted.id : null);
                setPuttingId(wanted.at ? null : wanted.id);
              }}
            />
          </div>
        )}
        {!busy && (page.shapes.length > 0 || page.boundary.length >= 3) && (
          <ul aria-label={t("drawn")} className="flex flex-wrap gap-2">
            {[...(page.boundary.length >= 3 ? [{ id: BOUNDARY_ID, name: t("kinds.boundary") }] : []), ...page.shapes.map((one) => ({ id: one.id, name: nameOf(one) }))].map((one) => (
              <li key={one.id}>
                <button type="button" aria-pressed={one.id === chosenId} onClick={() => setChosenId(one.id === chosenId ? null : one.id)} className={`btn min-h-11 ${one.id === chosenId ? "border-amber-500 ring-2 ring-amber-500/40" : ""}`}>
                  {one.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
