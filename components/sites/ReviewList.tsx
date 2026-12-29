"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import { decideProposal } from "@/app/actions/sites";
import { useShapeName } from "@/components/graves/useShapeName";
import { type Drawing, withChange } from "@/lib/graves/drawing";
import { formatDay, mapUrl } from "@/lib/graves/format";
import type { Proposal, SiteDrawingValues, SiteGraveValues, SitePhotoValues, SiteValues } from "@/lib/sites/values";

const DrawingPreview = dynamic(() => import("./DrawingPreview"), { ssr: false });
const NOTHING: Drawing = { boundary: [], shapes: [] };
/** So many changes are told in words. */
const SHOWN = 12;

const card = "rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900";

/** What was written, field by field; for a change to a cemetery also what it said before. */
function Facts({ proposal: { kind, before, ...proposal } }: { proposal: Proposal }) {
  const values = proposal.values as SiteValues | SiteGraveValues;
  const t = useTranslations("sites");
  const tCemetery = useTranslations("cemeteries");
  const rows = (from: SiteValues | SiteGraveValues): Array<[string, string]> => {
    const place: [string, string] = [t("position"), from.lat !== null && from.lng !== null ? `${from.lat}, ${from.lng}` : ""];
    if (kind === "grave") {
      const grave = from as SiteGraveValues;
      return [[t("personName"), grave.name], [t("birthYear"), String(grave.birthYear ?? "")], [t("deathYear"), String(grave.deathYear ?? "")], [t("graveNote"), grave.note], place];
    }
    const site = from as SiteValues;
    return [[tCemetery("name"), site.name], [tCemetery("address"), site.address], [tCemetery("kind"), tCemetery(`kinds.${site.kind}`)], [t("about"), site.description], place];
  };
  const old = before && new Map(rows(before));
  return (
    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
      {rows(values)
        .filter(([label, value]) => (old ? old.get(label) !== value : value))
        .map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-stone-600 dark:text-stone-300">{label}</dt>
            {old?.get(label) && <dd className="text-base break-words text-stone-600 line-through dark:text-stone-300">{old.get(label)}</dd>}
            <dd className="text-base font-semibold break-words text-stone-900 dark:text-stone-100">
              {label === t("position") && values.lat !== null && values.lng !== null ? (
                <a href={mapUrl(values.lat, values.lng)} target="_blank" rel="noopener noreferrer" className="text-teal-800 underline dark:text-teal-300">
                  {value}
                </a>
              ) : (
                value || "—"
              )}
            </dd>
          </div>
        ))}
    </dl>
  );
}

/** A photo as it was sent in; the file of one that was turned down is gone. */
function Photo({ proposal: { values, status } }: { proposal: Proposal }) {
  const t = useTranslations("sitePhotos");
  const photo = values as SitePhotoValues;
  return (
    <div className="mt-3 space-y-2">
      {status !== "rejected" && (
        <a href={photo.url} target="_blank" rel="noopener noreferrer" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- from our own storage */}
          <img src={photo.url} alt={photo.caption || t("photo")} loading="lazy" className="max-h-80 w-full rounded-2xl bg-stone-100 object-contain dark:bg-stone-800" />
        </a>
      )}
      <p className="text-base break-words text-stone-800 dark:text-stone-100">{[photo.panorama && "360°", photo.caption, photo.takenOn && t("takenOn", { day: formatDay(photo.takenOn) })].filter(Boolean).join(" · ")}</p>
      {photo.lat !== null && photo.lng !== null && (
        <a href={mapUrl(photo.lat, photo.lng)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-base text-teal-800 underline dark:text-teal-300">
          {photo.lat}, {photo.lng}
        </a>
      )}
    </div>
  );
}

/** What someone changed on the map, over what is drawn there. */
function DrawnChange({ proposal: { values, drawn } }: { proposal: Proposal }) {
  const t = useTranslations("mapDrawing");
  const nameOf = useShapeName();
  const change = values as SiteDrawingValues;
  const before = drawn ?? NOTHING;
  const known = new Map(before.shapes.map((shape) => [shape.id, shape]));
  const facts = [
    change.boundary && t(change.boundary.length ? "change.boundary" : "change.noBoundary"),
    ...change.shapes.map((shape) => t(known.has(shape.id) ? "change.edited" : "change.added", { name: nameOf(shape) })),
    ...change.removed.flatMap((id) => (known.has(id) ? [t("change.removed", { name: nameOf(known.get(id)!) })] : [])),
  ].filter(Boolean);
  return (
    <>
      <div className="mt-3 h-72 overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-700">
        <DrawingPreview before={before} after={withChange(before, change)} changed={change.shapes.map(({ id }) => id)} />
      </div>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-base break-words text-stone-800 dark:text-stone-100">
        {facts.slice(0, SHOWN).map((fact, index) => (
          <li key={index}>{fact}</li>
        ))}
        {facts.length > SHOWN && <li>{t("change.more", { count: facts.length - SHOWN })}</li>}
      </ul>
    </>
  );
}

function Entry({ proposal, children }: { proposal: Proposal; children?: ReactNode }) {
  const t = useTranslations("sites");
  const format = useFormatter();
  return (
    <li className={card}>
      <p className="text-base font-bold text-stone-900 dark:text-stone-100">
        {t(`kinds.${proposal.kind}`)}
        {proposal.site && (
          <>
            {": "}
            <Link href={`/nghia-trang/${proposal.site.id}`} className="text-teal-800 hover:underline dark:text-teal-300">
              {proposal.site.name}
            </Link>
          </>
        )}
      </p>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
        {[proposal.by || t("someone"), format.dateTime(new Date(proposal.at), { dateStyle: "medium" }), t(`status.${proposal.status}`)].join(" · ")}
      </p>
      {proposal.kind === "drawing" ? <DrawnChange proposal={proposal} /> : proposal.kind === "photo" ? <Photo proposal={proposal} /> : <Facts proposal={proposal} />}
      {proposal.reason && <p className="mt-3 text-base break-words text-stone-700 dark:text-stone-200">{t("reasonGiven", { reason: proposal.reason })}</p>}
      {children}
    </li>
  );
}

function Decision({ proposal }: { proposal: Proposal }) {
  const t = useTranslations("sites");
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const decide = (approve: boolean) =>
    startTransition(async () => {
      const result = await decideProposal(proposal.id, approve, reason).catch(() => ({ ok: false, error: "failed" }) as const);
      if (result.ok) router.refresh();
      else setError(t(`errors.${result.error}`));
    });
  return (
    <div className="mt-4 space-y-3">
      <input type="text" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} aria-label={t("reason")} placeholder={t("reason")} className="input-base min-h-11 w-full text-base" />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => decide(true)} className="btn-primary min-h-11 disabled:opacity-60">
          {t("approve")}
        </button>
        <button type="button" disabled={pending} onClick={() => decide(false)} className="btn min-h-11 text-rose-700 disabled:opacity-60 dark:text-rose-300">
          {t("reject")}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

/** What people sent in about shared cemeteries, to decide on and to look back at. */
export default function ReviewList({ waiting, mine, decided }: { waiting: Proposal[]; mine: Proposal[]; decided: Proposal[] }) {
  const t = useTranslations("sites");
  return (
    <div className="space-y-10">
      <section aria-labelledby="review-waiting">
        <h2 id="review-waiting" className="text-lg font-bold text-stone-900 dark:text-stone-100">
          {t("waiting", { count: waiting.length })}
        </h2>
        {waiting.length === 0 && <p className="mt-2 text-base text-stone-600 dark:text-stone-300">{t("nothingWaiting")}</p>}
        <ul className="mt-3 grid gap-4 lg:grid-cols-2">
          {waiting.map((proposal) => (
            <Entry key={proposal.id} proposal={proposal}>
              <Decision proposal={proposal} />
            </Entry>
          ))}
        </ul>
      </section>
      {[
        { key: "mine", list: mine },
        { key: "decided", list: decided },
      ].map(
        ({ key, list }) =>
          list.length > 0 && (
            <section key={key} aria-labelledby={`review-${key}`}>
              <h2 id={`review-${key}`} className="text-lg font-bold text-stone-900 dark:text-stone-100">
                {t(key)}
              </h2>
              <ul className="mt-3 grid gap-4 lg:grid-cols-2">
                {list.map((proposal) => (
                  <Entry key={proposal.id} proposal={proposal} />
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}
