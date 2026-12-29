"use client";

import { Camera, PencilRuler, PencilSimple, Plus } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useId, useState, useTransition } from "react";
import { proposeDrawing, setSiteManager } from "@/app/actions/sites";
import MapEditor from "@/components/graves/MapEditor";
import type { PublicGrave, Site } from "@/lib/sites/values";
import SitePhotoForm from "./SitePhotoForm";
import SiteForm, { SiteGraveForm } from "./SiteForm";

/** What someone with an account can add here; the platform also names who looks after the place. */
export default function SiteTools({ site, graves, platform, managed }: { site: Site; graves: PublicGrave[]; platform: boolean; managed: boolean }) {
  const t = useTranslations("sites");
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState<"grave" | "photo" | "details" | "drawing" | null>(null);
  const [email, setEmail] = useState("");
  const tDrawing = useTranslations("mapDrawing");
  const tPhoto = useTranslations("sitePhotos");
  const [drawn, setDrawn] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const appoint = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await setSiteManager(site.id, email).catch(() => ({ ok: false, error: "failed" }) as const);
      setMessage(result.ok ? t("saved") : t(result.error === "gone" ? "noAccount" : `errors.${result.error}`));
      if (result.ok) router.refresh();
    });
  };

  if (open === "grave") return <SiteGraveForm site={site} onClose={() => setOpen(null)} />;
  if (open === "photo") return <SitePhotoForm site={site} graves={graves} onClose={() => setOpen(null)} />;
  if (open === "details") return <SiteForm site={site} onClose={() => setOpen(null)} />;
  if (open === "drawing")
    return (
      <MapEditor
        start={{ boundary: site.boundary, shapes: site.drawing }}
        center={site.lat !== null && site.lng !== null ? [site.lat, site.lng] : null}
        onSave={async (change) => {
          const result = await proposeDrawing(site.id, change);
          if (!result.ok) return t(`errors.${result.error}`);
          setDrawn(t(result.applied ? "saved" : "sent"));
          setOpen(null);
          router.refresh();
          return null;
        }}
        onClose={() => setOpen(null)}
      />
    );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen("grave")} className="btn-primary min-h-11 gap-2">
          <Plus weight="bold" className="size-4" aria-hidden="true" />
          {t("addGrave")}
        </button>
        <button type="button" onClick={() => setOpen("photo")} className="btn min-h-11 gap-2">
          <Camera weight="duotone" className="size-5" aria-hidden="true" />
          {tPhoto("add")}
        </button>
        <button
          type="button"
          onClick={() => {
            setDrawn(null);
            setOpen("drawing");
          }}
          className="btn min-h-11 gap-2"
        >
          <PencilRuler weight="duotone" className="size-5" aria-hidden="true" />
          {tDrawing("open")}
        </button>
        <button type="button" onClick={() => setOpen("details")} className="btn min-h-11 gap-2">
          <PencilSimple weight="duotone" className="size-5" aria-hidden="true" />
          {t("editSite")}
        </button>
      </div>
      {drawn && (
        <p role="status" className="text-base text-teal-800 dark:text-teal-300">
          {drawn}
        </p>
      )}
      {platform && (
        <form onSubmit={appoint} className="flex flex-wrap items-end gap-2">
          <div className="w-full min-w-0 sm:w-80">
            <label htmlFor={id} className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
              {t("managerEmail")}
            </label>
            <input id={id} type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="input-base min-h-11 w-full text-base" />
          </div>
          <button type="submit" disabled={pending || !(email.trim() || managed)} className="btn min-h-11 disabled:opacity-60">
            {t(email.trim() || !managed ? "appoint" : "noManager")}
          </button>
          {message && (
            <p role="status" className="w-full text-base text-stone-700 dark:text-stone-200">
              {message}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
