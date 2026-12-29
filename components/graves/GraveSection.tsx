"use client";

import { mapUrl, streetViewUrl } from "@/lib/graves/format";
import SearchSelect, { peopleChoices } from "@/components/SearchSelect";
import { useLoad } from "@/hooks/useLoad";
import {
  upsertGraveRecord,
  getGraveRecord,
  deleteGraveRecord,
  getGraveEvents,
  deleteGraveEvent,
} from "@/app/dashboard/members/[id]/grave/actions";
import GraveEventForm from "@/components/graves/GraveEventForm";
import GraveOcrDialog from "@/components/graves/GraveOcrDialog";
import type { GraveOcrDraft } from "@/lib/ocr/types";
import GravePhotoGallery from "@/components/graves/GravePhotoGallery";
import GraveTimeline from "@/components/graves/GraveTimeline";
import {
  GraveStatusBadge,
  BurialTypeBadge,
  RemainsStatusBadge,
} from "@/components/graves/GraveStatusBadge";
import type {
  GraveRecord,
  GraveEvent,
  BurialType,
  GraveStatus,
  RemainsStatus,
} from "@/types";
import { Crosshair, CubeTransparent, MapPin, Pencil, Trash, Plus, Scan, GlobeHemisphereEast } from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import CoordinateInput from "@/components/CoordinateInput";
import PlaceInput from "@/components/PlaceInput";
import Link from "next/link";
import { useCallback, useState } from "react";
import { customFetch } from "@/utils/api/fetch";
import { readableError } from "@/utils/readableError";

const BURIAL_OPTIONS: BurialType[] = ["burial", "cremation", "cremation_urn", "sea_burial", "other"];
/** The messages of the status have their keys in camel case. */
type Camel<T extends string> = T extends `${infer Head}_${infer Tail}` ? `${Head}${Capitalize<Camel<Tail>>}` : T;
const camel = <T extends string>(value: T) => value.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase()) as Camel<T>;

const STATUS_OPTIONS: GraveStatus[] = ["unknown", "no_grave", "has_grave", "grave_moved", "cremated_urn"];
const REMAINS_OPTIONS: RemainsStatus[] = ["unknown", "in_ground", "exhumed", "cremated_ashes", "urn_home"];

interface GraveSectionProps {
  personId: string;
  initialRecord: GraveRecord | null;
  role: "admin" | "editor" | "member";
  persons: Array<{ id: string; full_name: string }>;
  cemeteryNames?: string[];
  /** False for someone alive: a new grave is then one built in advance. */
  isDeceased?: boolean;
  /** Link to the page of the grave, for use outside of it. */
  linkToRecord?: boolean;
}

type FormData = {
  burial_type: BurialType | "";
  grave_status: GraveStatus;
  remains_status: RemainsStatus;
  grave_type: string;
  cemetery_name: string;
  cemetery_address: string;
  gps_lat: string;
  gps_lng: string;
  cause_of_death: string;
  epitaph: string;
  caretaker_person_id: string;
  branch_head_person_id: string;
  public_memorial: boolean;
  is_prepared: boolean;
};

function recordToForm(r: GraveRecord | null): FormData {
  return {
    burial_type: r?.burial_type ?? "",
    grave_status: r?.grave_status ?? "unknown",
    remains_status: r?.remains_status ?? "unknown",
    grave_type: r?.grave_type ?? "",
    cemetery_name: r?.cemetery_name ?? "",
    cemetery_address: r?.cemetery_address ?? "",
    gps_lat: r?.gps_lat != null ? String(r.gps_lat) : "",
    gps_lng: r?.gps_lng != null ? String(r.gps_lng) : "",
    cause_of_death: r?.cause_of_death ?? "",
    epitaph: r?.epitaph ?? "",
    caretaker_person_id: r?.caretaker_person_id ?? "",
    branch_head_person_id: r?.branch_head_person_id ?? "",
    public_memorial: r?.public_memorial ?? false,
    is_prepared: r?.is_prepared ?? false,
  };
}

export default function GraveSection({
  personId,
  initialRecord,
  role,
  persons,
  cemeteryNames = [],
  isDeceased = true,
  linkToRecord = false,
}: GraveSectionProps) {
  const t = useTranslations("graves");
  const tActions = useTranslations("actions");
  const tPhoto = useTranslations("sitePhotos");
  const tOcr = useTranslations("graveOcr");
  const canEdit = role === "admin" || role === "editor";
  const [record, setRecord] = useState<GraveRecord | null>(initialRecord);
  const [events, setEvents] = useState<GraveEvent[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [showEventForm, setShowEventForm] = useState(false);
  const [form, setForm] = useState<FormData>(() =>
    initialRecord ? recordToForm(initialRecord) : { ...recordToForm(null), is_prepared: !isDeceased },
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isOcrOpen, setIsOcrOpen] = useState(false);
  const [stagedPersonDraft, setStagedPersonDraft] = useState<Pick<GraveOcrDraft, "fullName" | "birthDate" | "deathDate"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    if (!record?.id) return;
    try {
      const data = await getGraveEvents(record.id);
      setEvents(data as GraveEvent[]);
    } catch {
      // non-critical
    }
  }, [record?.id]);

  useLoad(loadEvents);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await upsertGraveRecord(personId, {
        burial_type: form.burial_type || null,
        grave_status: form.grave_status,
        remains_status: form.remains_status,
        grave_type: form.grave_type || null,
        cemetery_name: form.cemetery_name || null,
        cemetery_address: form.cemetery_address || null,
        gps_lat: form.gps_lat ? parseFloat(form.gps_lat) : null,
        gps_lng: form.gps_lng ? parseFloat(form.gps_lng) : null,
        cause_of_death: form.cause_of_death || null,
        epitaph: form.epitaph || null,
        caretaker_person_id: form.caretaker_person_id || null,
        branch_head_person_id: form.branch_head_person_id || null,
        public_memorial: form.public_memorial,
        is_prepared: form.is_prepared,
      });
      setRecord((await getGraveRecord(personId)) as GraveRecord | null);
      setIsEditing(false);
    } catch (err) {
      setError(readableError(err, t("unknownError")));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm(t("confirmDeleteRecord"))) return;
    await deleteGraveRecord(personId);
    setRecord(null);
    setEvents([]);
    setIsEditing(false);
  }

  async function handleDeleteEvent(eventId: string) {
    if (!confirm(t("confirmDeleteEvent"))) return;
    await deleteGraveEvent(eventId, personId);
    setEvents((prev) => prev.filter((e) => e.id !== eventId));
  }

  function set(field: keyof FormData, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function fillCurrentLocation() {
    if (!navigator.geolocation) return setError(t("locationFailed"));
    setIsLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((prev) => ({ ...prev, gps_lat: coords.latitude.toFixed(6), gps_lng: coords.longitude.toFixed(6) }));
        setIsLocating(false);
      },
      () => {
        setError(t("locationFailed"));
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  async function handleOcrApply(draft: GraveOcrDraft) {
    setForm((prev) => ({
      ...prev,
      cemetery_name: draft.cemetery ?? prev.cemetery_name,
      cemetery_address: [draft.section, draft.plot].filter(Boolean).join(", ") || prev.cemetery_address,
    }));
    const personDraft = Object.fromEntries(
      (["fullName", "birthDate", "deathDate"] as const)
        .filter((field) => draft[field]?.trim())
        .map((field) => [field, draft[field]]),
    ) as Pick<GraveOcrDraft, "fullName" | "birthDate" | "deathDate">;
    setStagedPersonDraft(Object.keys(personDraft).length > 0 ? personDraft : null);
    setIsEditing(true);
  }

  async function applyStagedPersonDraft() {
    if (!stagedPersonDraft) return;
    const update: Record<string, string | number> = {};
    if (stagedPersonDraft.fullName) update.full_name = stagedPersonDraft.fullName;
    for (const [date, prefix] of [[stagedPersonDraft.birthDate, "birth"], [stagedPersonDraft.deathDate, "death"]] as const) {
      const parts = date?.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (parts) {
        update[`${prefix}_day`] = Number(parts[1]);
        update[`${prefix}_month`] = Number(parts[2]);
        update[`${prefix}_year`] = Number(parts[3]);
      } else {
        const year = date?.match(/\d{4}$/)?.[0];
        if (year) update[`${prefix}_year`] = Number(year);
      }
    }
    if (Object.keys(update).length === 0) return;

    setError(null);
    try {
      const response = await customFetch(`/api/v1/persons/${personId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(update),
      });
      if (!response.ok) throw new Error(t("updateMemberFailed"));
      setStagedPersonDraft(null);
    } catch (err) {
      setError(readableError(err, t("updateMemberFailed")));
    }
  }

  const inputCls = "w-full px-3 py-2 text-sm border border-stone-200 dark:border-stone-700 rounded-lg bg-white dark:bg-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-400/50 focus:border-teal-400 transition-colors";
  const labelCls = "block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1";

  // ─── NO RECORD + cannot edit ────────────────────────────────────────────────
  if (!record && !canEdit) {
    return (
      <p className="text-sm text-stone-500 dark:text-stone-400 italic">
        {t("noRecord")}
      </p>
    );
  }

  // ─── NO RECORD + can edit ────────────────────────────────────────────────────
  if (!record && !isEditing) {
    return (
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setIsEditing(true)} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg hover:bg-teal-100 transition-colors dark:text-amber-300 dark:bg-amber-900/30 dark:border-amber-800 dark:hover:bg-teal-900/40">
          <Plus className="size-4" />
          {t("addGrave")}
        </button>
        <button type="button" onClick={() => setIsOcrOpen(true)} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-stone-700 bg-stone-50 border border-stone-200 rounded-lg hover:bg-stone-100 transition-colors dark:text-stone-200 dark:bg-stone-800/60 dark:border-stone-700 dark:hover:bg-stone-700">
          <Scan weight="duotone" className="size-4" />
          {tOcr("scanAction")}
        </button>
        {isOcrOpen && <GraveOcrDialog onClose={() => setIsOcrOpen(false)} onApply={handleOcrApply} />}
      </div>
    );
  }

  // ─── FORM (create or edit) ────────────────────────────────────────────────
  if (isEditing) {
    return (
      <form onSubmit={handleSave} className="space-y-4">
        <label className="flex items-center gap-2 cursor-pointer p-3 rounded-lg border border-teal-200 bg-teal-50 dark:bg-teal-950/30 dark:border-teal-800">
          <input type="checkbox" checked={form.is_prepared} onChange={(e) => set("is_prepared", e.target.checked)} className="rounded border-stone-300 text-teal-500 focus:ring-teal-400 dark:border-stone-600" />
          <span className="text-sm font-medium text-teal-700 dark:text-teal-300">{t("preparedDescription")}</span>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{t("burialTypeLabel")}</label>
            <select value={form.burial_type} onChange={(e) => set("burial_type", e.target.value)} className={inputCls}>
              <option value="">{t("selectPlaceholder")}</option>
              {BURIAL_OPTIONS.map((option) => <option key={option} value={option}>{t(`burialType.${option}`)}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t("graveStatus")}</label>
            <select value={form.grave_status} onChange={(e) => set("grave_status", e.target.value as GraveStatus)} className={inputCls}>
              {STATUS_OPTIONS.map((option) => <option key={option} value={option}>{t(`status.${camel(option)}`)}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t("remainsStatusLabel")}</label>
            <select value={form.remains_status} onChange={(e) => set("remains_status", e.target.value as RemainsStatus)} className={inputCls}>
              {REMAINS_OPTIONS.map((option) => <option key={option} value={option}>{t(`remainsStatus.${option}`)}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t("graveTypeLabel")}</label>
            <input type="text" value={form.grave_type} onChange={(e) => set("grave_type", e.target.value)} placeholder={t("graveTypePlaceholder")} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t("cemeteryName")}</label>
            <input list="cemetery-names" type="text" value={form.cemetery_name} onChange={(e) => set("cemetery_name", e.target.value)} placeholder={t("cemeteryNamePlaceholder")} className={inputCls} />
            <datalist id="cemetery-names">
              {cemeteryNames.map((name) => <option key={name} value={name} />)}
            </datalist>
          </div>
          <div>
            <label className={labelCls}>{t("cemeteryAddressLabel")}</label>
            <PlaceInput label={t("cemeteryAddressLabel")} value={form.cemetery_address} onChange={(address) => set("cemetery_address", address)} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <CoordinateInput onFound={({ lat, lng }) => setForm((prev) => ({ ...prev, gps_lat: String(lat), gps_lng: String(lng) }))} />
          </div>
          <div>
            <label className={labelCls}>{t("latitudeLabel")}</label>
            <input type="number" step="any" value={form.gps_lat} onChange={(e) => set("gps_lat", e.target.value)} placeholder="21.0285" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t("longitudeLabel")}</label>
            <input type="number" step="any" value={form.gps_lng} onChange={(e) => set("gps_lng", e.target.value)} placeholder="105.8542" className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <button type="button" onClick={fillCurrentLocation} disabled={isLocating} className="btn min-h-11 disabled:opacity-60">
              <Crosshair weight="duotone" className="size-4" aria-hidden="true" />
              {isLocating ? t("locating") : t("useCurrentLocation")}
            </button>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t("useCurrentLocationHint")}</p>
          </div>
          <div>
            <label className={labelCls}>{t("caretakerLabel")}</label>
            <SearchSelect label={t("caretakerLabel")} value={form.caretaker_person_id} onChange={(id) => set("caretaker_person_id", id)} options={peopleChoices(persons)} empty={t("selectPlaceholder")} className={`${inputCls} min-h-11`} />
          </div>
          <div>
            <label className={labelCls}>{t("branchHeadLabel")}</label>
            <SearchSelect label={t("branchHeadLabel")} value={form.branch_head_person_id} onChange={(id) => set("branch_head_person_id", id)} options={peopleChoices(persons)} empty={t("selectPlaceholder")} className={`${inputCls} min-h-11`} />
          </div>
        </div>

        <div>
          <label className={labelCls}>{t("causeOfDeathLabel")}</label>
          <input type="text" value={form.cause_of_death} onChange={(e) => set("cause_of_death", e.target.value)} placeholder={t("causeOfDeathPlaceholder")} className={inputCls} />
        </div>

        {stagedPersonDraft && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
            <p className="font-medium">{tOcr("personFieldsStaged")}</p>
            {Object.entries(stagedPersonDraft).map(([field, value]) => <p key={field}>{tOcr(field)}: {value}</p>)}
            <button type="button" onClick={applyStagedPersonDraft} className="mt-2 rounded-lg bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700">
              {tOcr("applyPersonDraft")}
            </button>
          </div>
        )}

        <div>
          <label className={labelCls}>{t("epitaphLabel")}</label>
          <textarea value={form.epitaph} onChange={(e) => set("epitaph", e.target.value)} rows={3} placeholder={t("epitaphPlaceholder")} className={`${inputCls} resize-none`} />
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={form.public_memorial} onChange={(e) => set("public_memorial", e.target.checked)} className="rounded border-stone-300 text-amber-500 focus:ring-teal-400 dark:border-stone-600" />
          <span className="text-sm text-stone-700 dark:text-stone-200">{t("publicMemorialDescription")} (<code className="text-xs">/memorial/{personId.slice(0, 8)}...</code>)</span>
        </label>

        {error && (
          <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-lg dark:text-rose-400 dark:bg-rose-900/30">{error}</p>
        )}

        <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => setIsOcrOpen(true)} className="px-4 py-2 text-sm font-medium text-stone-600 bg-stone-100 rounded-lg hover:bg-stone-200 transition-colors dark:text-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600">
              {tOcr("scanAction")}
            </button>
            <button type="button" onClick={() => { setIsEditing(false); setForm(recordToForm(record)); }} className="px-4 py-2 text-sm font-medium text-stone-600 bg-stone-100 rounded-lg hover:bg-stone-200 transition-colors dark:text-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600">
              {tActions("cancel")}
            </button>

          <button type="submit" disabled={isSaving} className="px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors">
            {isSaving ? tActions("saving") : t("saveInfo")}
          </button>
        </div>
        {isOcrOpen && <GraveOcrDialog graveId={record?.id} onClose={() => setIsOcrOpen(false)} onApply={handleOcrApply} />}
      </form>
    );
  }

  // ─── VIEW MODE ──────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">
      {/* Status badges + actions */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex flex-wrap gap-1.5">
          {record!.grave_status && <GraveStatusBadge status={record!.grave_status} />}
          {record!.burial_type && <BurialTypeBadge type={record!.burial_type} />}
          {record!.remains_status && <RemainsStatusBadge status={record!.remains_status} />}
          {record!.is_prepared && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-900/40 dark:text-teal-300 dark:border-teal-700">
              {t("prepared")}
            </span>
          )}
          {record!.public_memorial && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-900/40 dark:text-teal-300 dark:border-teal-800">
              <GlobeHemisphereEast weight="duotone" className="size-3.5" /> {t("public")}
            </span>
          )}
        </div>
        {canEdit && (
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setIsOcrOpen(true)} aria-label={tOcr("scanAction")} title={tOcr("scanAction")} className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-teal-600 hover:bg-teal-50 transition-colors dark:hover:text-teal-400 dark:hover:bg-teal-900/30">
              <Scan weight="duotone" aria-hidden="true" className="size-3.5" />
            </button>
            <button onClick={() => { setForm(recordToForm(record)); setIsEditing(true); }} className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-teal-600 hover:bg-teal-50 transition-colors dark:hover:text-teal-400 dark:hover:bg-teal-900/30" aria-label={t("edit")} title={t("edit")}>
              <Pencil weight="duotone" className="size-3.5" />
            </button>
            <button onClick={handleDelete} className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-rose-500 hover:bg-rose-50 transition-colors dark:hover:bg-rose-900/30" aria-label={t("delete")} title={t("delete")}>
              <Trash weight="duotone" className="size-3.5" />
            </button>
          </div>
        )}
      </div>

      {linkToRecord && record && (
        <Link href={`/dashboard/graves/${record.id}`} className="btn min-h-11">
          <CubeTransparent weight="duotone" className="size-4 text-teal-700 dark:text-teal-300" aria-hidden="true" />
          {t("openRecord")}
        </Link>
      )}

      {/* Details grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        {record!.grave_type && (
          <div>
            <span className="text-xs text-stone-500 dark:text-stone-400">{t("graveTypeLabel")}</span>
            <p className="font-medium text-stone-700 dark:text-stone-200">{record!.grave_type}</p>
          </div>
        )}
        {record!.cemetery_name && (
          <div>
            <span className="text-xs text-stone-500 dark:text-stone-400">{t("cemeteryLabel")}</span>
            <p className="font-medium text-stone-700 dark:text-stone-200">{record!.cemetery_name}</p>
          </div>
        )}
        {record!.cemetery_address && (
          <div className="sm:col-span-2">
            <span className="text-xs text-stone-500 dark:text-stone-400">{t("addressLabel")}</span>
            <p className="font-medium text-stone-700 dark:text-stone-200">{record!.cemetery_address}</p>
          </div>
        )}
        {(record!.gps_lat != null && record!.gps_lng != null) && (
          <div className="sm:col-span-2">
            <span className="text-xs text-stone-500 dark:text-stone-400">{t("gpsCoords")}</span>
            <a
              href={mapUrl(record!.gps_lat, record!.gps_lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 font-medium text-amber-600 hover:text-teal-800 transition-colors dark:text-amber-400 dark:hover:text-teal-300"
            >
              <MapPin weight="duotone" className="size-3.5" />
              {t("viewOnMap", { coordinates: `${record!.gps_lat}, ${record!.gps_lng}` })}
            </a>
            <a href={streetViewUrl(record!.gps_lat, record!.gps_lng)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-2 font-medium text-teal-800 underline dark:text-teal-300">
              {tPhoto("google360")}
            </a>
          </div>
        )}
        {record!.cause_of_death && (
          <div className="sm:col-span-2">
            <span className="text-xs text-stone-500 dark:text-stone-400">{t("causeOfDeathLabel")}</span>
            <p className="font-medium text-stone-700 dark:text-stone-200">{record!.cause_of_death}</p>
          </div>
        )}
      </div>

      {/* Epitaph */}
      {record!.epitaph && (
        <blockquote className="border-l-2 border-amber-300 pl-4 italic text-stone-600 text-sm dark:border-amber-800 dark:text-stone-300">
          {record!.epitaph}
        </blockquote>
      )}

      {/* Timeline */}
      <div>
        <h4 className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-3">{t("burialHistory")}</h4>
        <GraveTimeline
          events={events}
          canEdit={canEdit}
          onAddEvent={() => setShowEventForm(true)}
          onDeleteEvent={handleDeleteEvent}
        />
      </div>

      {showEventForm && record && (
        <GraveEventForm
          graveId={record.id}
          personId={personId}
          onClose={() => setShowEventForm(false)}
          onSaved={() => {
            setShowEventForm(false);
            loadEvents();
          }}
        />
      )}

      {/* Photos & 360° Panorama */}
      {record && (
        <div>
          <hr className="border-stone-100 mb-4 dark:border-stone-700" />
          <h4 className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-4">{t("photoSectionTitle")}</h4>
          <GravePhotoGallery
            graveId={record.id}
            canEdit={canEdit}
            panoramaUrl={record.panorama_url}
            position={record.gps_lat != null && record.gps_lng != null ? [record.gps_lat, record.gps_lng] : null}
            onPosition={async ([gps_lat, gps_lng]) => {
              await upsertGraveRecord(personId, { gps_lat, gps_lng, grave_type: record.grave_type });
              setRecord((before) => before && { ...before, gps_lat, gps_lng });
              setForm((before) => ({ ...before, gps_lat: String(gps_lat), gps_lng: String(gps_lng) }));
            }}
            onPanoramaChange={(url) => {
              setRecord((prev) => prev ? { ...prev, panorama_url: url } : prev);
            }}
          />
        </div>
      )}
      {isOcrOpen && <GraveOcrDialog graveId={record?.id} onClose={() => setIsOcrOpen(false)} onApply={handleOcrApply} />}
    </div>
  );
}
