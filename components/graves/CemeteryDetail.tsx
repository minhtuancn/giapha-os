"use client";

import { Cube, PencilSimple, Trash } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { deleteCemetery } from "@/app/actions/cemeteries";
import ConfirmModal from "@/components/ConfirmModal";
import type { Drawing } from "@/lib/graves/drawing";
import type { CemeterySummary, GraveSummary } from "@/lib/graves/overview";
import CemeteryForm from "./CemeteryForm";
import AreaDesigner from "./AreaDesigner";
import CemeteryPlace from "./CemeteryPlace";
import CemeteryPlan from "./CemeteryPlan";
import SharedPlace from "@/components/sites/SharedPlace";
import type { SiteChoice } from "@/components/sites/SharedPlace";

export default function CemeteryDetail({ cemetery, graves, loose, canEdit, sites, shared }: { cemetery: CemeterySummary; graves: GraveSummary[]; loose: GraveSummary[]; canEdit: boolean; sites: SiteChoice[]; shared: Drawing | null }) {
  const t = useTranslations("cemeteries");
  const format = useFormatter();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const facts = [
    [t("kind"), t(`kinds.${cemetery.kind}`)],
    [t("area"), cemetery.area && format.number(cemetery.area)],
    [t("latitude"), cemetery.lat],
    [t("longitude"), cemetery.lng],
    [t("manager"), cemetery.managerName],
    [t("managerPhone"), cemetery.managerPhone],
  ].filter(([, value]) => value !== null && value !== "");

  const remove = () =>
    startTransition(async () => {
      const result = await deleteCemetery(cemetery.id).catch(() => ({ ok: false }));
      setAsking(false);
      if (result.ok) router.push("/dashboard/cemeteries");
      else setFailed(true);
    });

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="title">{cemetery.name}</h1>
          {cemetery.address && <p className="mt-1 text-base text-stone-600 dark:text-stone-300">{cemetery.address}</p>}
          <p className="mt-1 text-base font-semibold text-stone-800 dark:text-stone-100">{t("graveCount", { count: graves.length })}</p>
        </div>
        {graves.length > 0 && (
          <Link href={`/dashboard/graves/3d?cemetery=${cemetery.id}`} className="btn-primary min-h-11 gap-2">
            <Cube weight="duotone" className="size-5" aria-hidden="true" />
            {t("visit")}
          </Link>
        )}
      </header>

      {editing ? (
        <CemeteryForm cemetery={cemetery} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
      ) : (
        <section aria-label={t("details")} className="rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 dark:border-stone-700 dark:bg-stone-900">
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {facts.map(([label, value]) => (
              <div key={label as string}>
                <dt className="text-sm text-stone-600 dark:text-stone-300">{label}</dt>
                <dd className="text-base font-semibold text-stone-900 dark:text-stone-100">{value}</dd>
              </div>
            ))}
          </dl>
          {cemetery.description && <p className="mt-4 text-base whitespace-pre-line text-stone-700 dark:text-stone-200">{cemetery.description}</p>}
          {canEdit && (
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => setEditing(true)} className="btn min-h-11 gap-2">
                <PencilSimple weight="duotone" className="size-5" aria-hidden="true" />
                {t("edit")}
              </button>
              <button type="button" onClick={() => setAsking(true)} className="btn min-h-11 gap-2 text-rose-700 dark:text-rose-300">
                <Trash weight="duotone" className="size-5" aria-hidden="true" />
                {t("delete")}
              </button>
            </div>
          )}
          {failed && <p role="alert" className="mt-3 text-base text-rose-700 dark:text-rose-300">{t("errors.failed")}</p>}
        </section>
      )}

      <SharedPlace cemetery={cemetery} sites={sites} canEdit={canEdit} />
      <CemeteryPlan key={`${cemetery.plan?.rows}-${cemetery.plan?.columns}`} cemetery={cemetery} graves={graves} loose={loose} canEdit={canEdit} />
      {canEdit && <AreaDesigner key={`design-${cemetery.id}`} cemetery={cemetery} graves={graves} />}
      <CemeteryPlace cemetery={cemetery} graves={graves} canEdit={canEdit} shared={shared} />

      <ConfirmModal open={asking} onClose={() => setAsking(false)} onConfirm={remove} title={t("delete")} description={t("confirmDelete")} confirmText={t("delete")} variant="danger" loading={pending} />
    </div>
  );
}
