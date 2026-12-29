"use client";

import { PencilSimple, Plus } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useId, useState, useTransition } from "react";
import { setSiteManager } from "@/app/actions/sites";
import type { Site } from "@/lib/sites/values";
import SiteForm, { SiteGraveForm } from "./SiteForm";

/** What someone with an account can add here; the platform also names who looks after the place. */
export default function SiteTools({ site, platform, managed }: { site: Site; platform: boolean; managed: boolean }) {
  const t = useTranslations("sites");
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState<"grave" | "details" | null>(null);
  const [email, setEmail] = useState("");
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
  if (open === "details") return <SiteForm site={site} onClose={() => setOpen(null)} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen("grave")} className="btn-primary min-h-11 gap-2">
          <Plus weight="bold" className="size-4" aria-hidden="true" />
          {t("addGrave")}
        </button>
        <button type="button" onClick={() => setOpen("details")} className="btn min-h-11 gap-2">
          <PencilSimple weight="duotone" className="size-5" aria-hidden="true" />
          {t("editSite")}
        </button>
      </div>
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
