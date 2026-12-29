"use client";

import { Crosshair } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, useId, useMemo, useState, useTransition } from "react";
import { proposeDetails, proposeGrave, proposeSite } from "@/app/actions/sites";
import CoordinateInput from "@/components/CoordinateInput";
import PlaceInput from "@/components/PlaceInput";
import MetreInput from "@/components/graves/MetreInput";
import { BOXES, type Drawing, type Placed } from "@/lib/graves/drawing";
import { CEMETERY_KINDS, type CemeteryKind } from "@/lib/graves/overview";
import type { Corner } from "@/lib/graves/plan";
import type { Site, SiteGraveValues, SiteValues } from "@/lib/sites/values";

const CemeteryPlaceView = dynamic(() => import("@/components/graves/CemeteryPlaceView"), { ssr: false });

const NO_GRAVES: never[] = [];
const NEW_SITE: SiteValues = { name: "", address: "", kind: "village", description: "", lat: null, lng: null, boundary: [], drawing: [] };
const NEW_GRAVE: SiteGraveValues = { name: "", birthYear: null, deathYear: null, lat: null, lng: null, note: "", tomb: { double: false, width: BOXES.single.width[2], length: BOXES.single.length[2], facing: null } };
/** Eighths of a turn from north. */
const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7] as const;
export const style = "input-base min-h-11 w-full text-base";

export function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

/** A place on the map: tapped, typed, or from a link of a map app. */
export function Spot({ at, near, tomb = null, onChange }: { at: Corner | null; near?: Site; tomb?: Omit<Placed, "at"> | null; onChange: (at: Corner) => void }) {
  const t = useTranslations("sites");
  const [locating, setLocating] = useState<"no" | "yes" | "failed">("no");
  const locate = () => {
    if (!navigator.geolocation) return setLocating("failed");
    setLocating("yes");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating("no");
        onChange([round(coords.latitude), round(coords.longitude)]);
      },
      () => setLocating("failed"),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };
  const round = (value: number) => Number(value.toFixed(7));
  const around = useMemo<Corner | null>(() => (near?.lat != null && near.lng != null ? [near.lat, near.lng] : null), [near]);
  const drawing = useMemo<Drawing>(() => ({ boundary: near?.boundary ?? [], shapes: near?.drawing ?? [] }), [near]);
  return (
    <div className="space-y-3 sm:col-span-2">
      <p className="text-sm font-semibold text-stone-700 dark:text-stone-200">{t("tapMap")}</p>
      <div className="h-72 overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-700">
        <CemeteryPlaceView pin={at} center={around} drawing={drawing} graves={at && tomb ? [{ id: "new", name: "", at, tomb }] : NO_GRAVES} onTap={([lat, lng]) => onChange([round(lat), round(lng)])} />
      </div>
      <button type="button" disabled={locating === "yes"} onClick={locate} className="btn min-h-11 gap-2 disabled:opacity-60">
        <Crosshair weight="duotone" className="size-5" aria-hidden="true" />
        {t(locating === "yes" ? "locating" : "standingHere")}
      </button>
      {locating === "failed" && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          {t("notLocated")}
        </p>
      )}
      <CoordinateInput onFound={({ lat, lng }) => onChange([round(lat), round(lng)])} />
    </div>
  );
}

interface FormProps {
  onClose: () => void;
  /** To change this cemetery; without it a new one is added. */
  site?: Site;
}

function Shell({ title, onClose, send, children }: { title: string; onClose: () => void; send: () => ReturnType<typeof proposeSite>; children: ReactNode }) {
  const t = useTranslations("sites");
  const router = useRouter();
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const sent = message !== null && !message.failed;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await send().catch(() => ({ ok: false, error: "failed" }) as const);
      setMessage(result.ok ? { text: t(result.applied ? "saved" : "sent"), failed: false } : { text: t(`errors.${result.error}`), failed: true });
      if (result.ok) router.refresh();
    });
  };

  return (
    <form onSubmit={submit} aria-label={title} className="grid gap-4 rounded-3xl border border-stone-200 bg-white p-5 sm:grid-cols-2 sm:p-6 dark:border-stone-700 dark:bg-stone-900">
      <h3 className="text-lg font-bold text-stone-900 sm:col-span-2 dark:text-stone-100">{title}</h3>
      {!sent && children}
      {message && (
        <p role={message.failed ? "alert" : "status"} className={`text-base sm:col-span-2 ${message.failed ? "text-rose-700 dark:text-rose-300" : "text-teal-800 dark:text-teal-300"}`}>
          {message.text}
        </p>
      )}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        {!sent && (
          <button type="submit" disabled={pending} className="btn-primary min-h-11 disabled:opacity-60">
            {t(pending ? "sending" : "send")}
          </button>
        )}
        <button type="button" onClick={onClose} className="btn min-h-11">
          {t("close")}
        </button>
      </div>
    </form>
  );
}

export default function SiteForm({ site, onClose }: FormProps) {
  const t = useTranslations("sites");
  const tCemetery = useTranslations("cemeteries");
  const [values, setValues] = useState<SiteValues>(site ?? NEW_SITE);
  const set = (change: Partial<SiteValues>) => setValues((before) => ({ ...before, ...change }));
  const pin = useMemo<Corner | null>(() => (values.lat !== null && values.lng !== null ? [values.lat, values.lng] : null), [values.lat, values.lng]);
  return (
    <Shell title={t(site ? "editSite" : "addSite")} onClose={onClose} send={() => (site ? proposeDetails(site.id, values) : proposeSite(values))}>
      <Field label={tCemetery("name")} wide>
        {(id) => <input id={id} required maxLength={200} value={values.name} onChange={(event) => set({ name: event.target.value })} className={style} />}
      </Field>
      <Field label={tCemetery("address")} wide>
        {(id) => <PlaceInput id={id} value={values.address} onChange={(address) => set({ address })} className={style} />}
      </Field>
      <Field label={tCemetery("kind")}>
        {(id) => (
          <select id={id} value={values.kind} onChange={(event) => set({ kind: event.target.value as CemeteryKind })} className={style}>
            {CEMETERY_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {tCemetery(`kinds.${kind}`)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label={t("about")} wide>
        {(id) => <textarea id={id} rows={4} maxLength={2000} value={values.description} onChange={(event) => set({ description: event.target.value })} className={style} />}
      </Field>
      <Spot at={pin} near={site} onChange={([lat, lng]) => set({ lat, lng })} />
    </Shell>
  );
}

function Year({ id, value, onChange }: { id: string; value: number | null; onChange: (value: number | null) => void }) {
  return <input id={id} type="number" inputMode="numeric" min={1} max={new Date().getFullYear()} value={value ?? ""} onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)} className={style} />;
}

/** The grave of someone who is in no family tree here. */
export function SiteGraveForm({ site, onClose }: { site: Site; onClose: () => void }) {
  const t = useTranslations("sites");
  const tDrawing = useTranslations("mapDrawing");
  const [values, setValues] = useState(NEW_GRAVE);
  const { tomb } = values;
  const set = (change: Partial<SiteGraveValues>) => setValues((before) => ({ ...before, ...change }));
  const pin = useMemo<Corner | null>(() => (values.lat !== null && values.lng !== null ? [values.lat, values.lng] : null), [values.lat, values.lng]);
  return (
    <Shell title={t("addGrave")} onClose={onClose} send={() => proposeGrave(site.id, values)}>
      <p className="text-base text-stone-600 sm:col-span-2 dark:text-stone-300">{t("addGraveHint")}</p>
      <Field label={t("personName")} wide>
        {(id) => <input id={id} required maxLength={200} value={values.name} onChange={(event) => set({ name: event.target.value })} className={style} />}
      </Field>
      <Field label={t("birthYear")}>{(id) => <Year id={id} value={values.birthYear} onChange={(birthYear) => set({ birthYear })} />}</Field>
      <Field label={t("deathYear")}>{(id) => <Year id={id} value={values.deathYear} onChange={(deathYear) => set({ deathYear })} />}</Field>
      <Field label={t("graveNote")} wide>
        {(id) => <textarea id={id} rows={2} maxLength={500} value={values.note} onChange={(event) => set({ note: event.target.value })} className={style} />}
      </Field>
      <Field label={tDrawing("tombKind")}>
        {(id) => (
          <select
            id={id}
            value={tomb.double ? "double" : "single"}
            onChange={(event) => {
              const kind = event.target.value === "double" ? "double" : "single";
              set({ tomb: { ...tomb, double: kind === "double", width: BOXES[kind].width[2], length: BOXES[kind].length[2] } });
            }}
            className={style}
          >
            <option value="single">{tDrawing("kinds.single")}</option>
            <option value="double">{tDrawing("kinds.double")}</option>
          </select>
        )}
      </Field>
      <Field label={tDrawing("tombFacing")}>
        {(id) => (
          <select id={id} value={tomb.facing ?? ""} onChange={(event) => set({ tomb: { ...tomb, facing: event.target.value ? Number(event.target.value) : null } })} className={style}>
            <option value="">{tDrawing("facingUnknown")}</option>
            {EIGHT.map((part) => (
              <option key={part} value={part * 45}>
                {tDrawing(`directions.${part}`)}
              </option>
            ))}
          </select>
        )}
      </Field>
      {(["width", "length"] as const).map((side) => {
        const [least, most, usual] = BOXES[tomb.double ? "double" : "single"][side];
        return <MetreInput key={`${side}-${tomb.double}`} label={tDrawing(side)} value={tomb[side]} usual={usual} min={least} max={most} step={0.1} onChange={(value) => set({ tomb: { ...tomb, [side]: value ?? usual } })} />;
      })}
      <Spot at={pin} near={site} tomb={tomb.facing === null ? null : { width: tomb.width, length: tomb.length, facing: tomb.facing }} onChange={([lat, lng]) => set({ lat, lng })} />
    </Shell>
  );
}
