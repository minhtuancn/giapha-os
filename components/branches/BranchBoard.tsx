"use client";

import { ArrowDown, ArrowUp, GitBranch, PencilSimple, Plus, ShareNetwork, Trash, UsersThree } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import { StoredIcon } from "@/components/icons";
import QRCodeSection from "@/components/QRCodeSection";
import type { BranchPerson, BranchSummary } from "@/lib/branches/summary";
import { apiClient } from "@/utils/api/client";
import { readableError } from "@/utils/readableError";
import BranchForm from "./BranchForm";

interface BranchBoardProps {
  branches: BranchSummary[];
  /** How many people of the family are in none. */
  without: number;
  people: Pick<BranchPerson, "id" | "full_name" | "birth_year">[];
  canEdit: boolean;
  /** The public link of the family, where it is open. */
  shareToken: string | null;
}

export default function BranchBoard({ branches, without, people, canEdit, shareToken }: BranchBoardProps) {
  const t = useTranslations("branches");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [form, setForm] = useState<string | null>(null);
  const [removing, setRemoving] = useState<BranchSummary | null>(null);
  const [shared, setShared] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ text: string; failed?: boolean } | null>(null);
  const waiting = busy || refreshing;

  const run = async (work: () => Promise<{ data?: unknown; error?: unknown }>, done?: (data: any) => string) => {
    setBusy(true);
    setSaid(null);
    const { data, error } = await work();
    setBusy(false);
    if (error) return setSaid({ text: readableError(error, tCommon("actionFailed")), failed: true });
    if (done) setSaid({ text: done(data) });
    startRefresh(() => router.refresh());
  };
  /** Numbers all of them anew: those made before had none of their own. */
  const move = (index: number, by: number) => run(async () => {
    const order = [...branches];
    order.splice(index + by, 0, ...order.splice(index, 1));
    const changed = order.flatMap((branch, place) => (branch.display_order === place ? [] : [{ id: branch.id, place }]));
    const answers = await Promise.all(changed.map(({ id, place }) => apiClient.patch(`/api/v1/branches/${id}`, { display_order: place })));
    return answers.find(({ error }) => error) ?? {};
  });
  const closeForm = () => { setForm(null); startRefresh(() => router.refresh()); };

  return (
    <div className="space-y-4">
      {canEdit && form !== "new" && (
        <button type="button" onClick={() => setForm("new")} className="btn-primary min-h-11">
          <Plus weight="bold" className="size-5" aria-hidden="true" />
          {t("addNew")}
        </button>
      )}
      {form === "new" && <BranchForm order={branches.length} people={people} onDone={closeForm} onCancel={() => setForm(null)} />}
      <p role="status" className={`text-base empty:hidden ${said?.failed ? "text-rose-700 dark:text-rose-300" : "text-emerald-800 dark:text-emerald-300"}`}>{said?.text}</p>

      {!branches.length && form !== "new" && (
        <div className="rounded-2xl border border-dashed border-stone-300 p-8 text-center dark:border-stone-600">
          <GitBranch weight="duotone" className="mx-auto mb-3 size-10 text-teal-700 dark:text-teal-300" aria-hidden="true" />
          <p className="font-semibold text-stone-800 dark:text-stone-100">{t("empty")}</p>
          <p className="mx-auto mt-1 max-w-prose text-base text-stone-600 dark:text-stone-300">{t("emptyHint")}</p>
        </div>
      )}
      {branches.length > 0 && without > 0 && (
        <p className="text-base text-stone-600 dark:text-stone-300">
          <Link href="/dashboard/members?branch=none" className="inline-flex min-h-11 items-center font-semibold text-teal-700 hover:underline dark:text-teal-300">{t("without", { count: without })}</Link>
        </p>
      )}

      <ul className="space-y-4">
        {branches.map((branch, index) => form === branch.id ? (
          <li key={branch.id}><BranchForm branch={branch} people={people} onDone={closeForm} onCancel={() => setForm(null)} /></li>
        ) : (
          <li key={branch.id} className="card-base p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${branch.color || "#0d9488"}1f` }}>
                <StoredIcon icon={branch.icon || "🌿"} className="size-6 text-teal-700 dark:text-teal-300" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <Link href={`/dashboard/branches/${branch.id}`} className="min-w-0 break-words py-1 text-stone-900 hover:text-teal-700 hover:underline dark:text-stone-100 dark:hover:text-teal-300">{branch.name}</Link>
                  {branch.color && <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: branch.color }} aria-hidden="true" />}
                </h2>
                <p className="text-base text-stone-700 dark:text-stone-200">
                  {[
                    t("members", { count: branch.members }),
                    branch.members ? t("living", { count: branch.living }) : null,
                    branch.generations && (branch.generations[0] === branch.generations[1] ? t("oneGeneration", { from: branch.generations[0] }) : t("generations", { from: branch.generations[0], to: branch.generations[1] })),
                  ].filter(Boolean).join(" · ")}
                </p>
                {branch.rootName && <p className="text-base text-stone-600 dark:text-stone-300">{t("rootPerson")}: {branch.rootName}</p>}
                {branch.description && <p className="mt-1 max-w-prose text-base text-stone-600 dark:text-stone-300">{branch.description}</p>}
              </div>
              {canEdit && branches.length > 1 && (
                <div className="flex shrink-0 flex-col sm:flex-row">
                  <button type="button" disabled={waiting || index === 0} onClick={() => move(index, -1)} aria-label={t("moveUp", { name: branch.name })} className="flex size-11 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 disabled:opacity-30 dark:text-stone-300 dark:hover:bg-stone-700"><ArrowUp weight="bold" className="size-5" /></button>
                  <button type="button" disabled={waiting || index === branches.length - 1} onClick={() => move(index, 1)} aria-label={t("moveDown", { name: branch.name })} className="flex size-11 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 disabled:opacity-30 dark:text-stone-300 dark:hover:bg-stone-700"><ArrowDown weight="bold" className="size-5" /></button>
                </div>
              )}
            </div>
            {canEdit && branch.toAdd.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 dark:bg-amber-900/30">
                <p className="text-base text-amber-900 dark:text-amber-100">{t("lineLeft", { count: branch.toAdd.length, name: branch.rootName ?? "" })}</p>
                <button type="button" disabled={waiting} onClick={() => run(() => apiClient.post(`/api/v1/branches/${branch.id}/members`, { line: true }), ({ changed }) => t("added", { count: changed, name: branch.name }))} className="btn min-h-11">
                  <UsersThree weight="duotone" className="size-5" aria-hidden="true" />
                  {t("addLine")}
                </button>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/dashboard/branches/${branch.id}`} className="btn min-h-11">{t("seeMembers")}</Link>
              {branch.root_person_id && <Link href={`/dashboard/tree?rootId=${branch.root_person_id}`} className="btn min-h-11">{t("seeTree")}</Link>}
              {shareToken && (
                <button type="button" aria-expanded={shared === branch.id} onClick={() => setShared(shared === branch.id ? null : branch.id)} className="btn min-h-11"><ShareNetwork weight="duotone" className="size-5" aria-hidden="true" />{t("share")}</button>
              )}
              {canEdit && (<>
                <button type="button" onClick={() => setForm(branch.id)} className="btn min-h-11"><PencilSimple weight="duotone" className="size-5" aria-hidden="true" />{t("edit")}</button>
                <button type="button" disabled={waiting} onClick={() => setRemoving(branch)} className="btn min-h-11 text-rose-700 dark:text-rose-300"><Trash weight="duotone" className="size-5" aria-hidden="true" />{t("delete")}</button>
              </>)}
            </div>
            {shared === branch.id && <div className="mx-auto mt-4 max-w-sm"><QRCodeSection url={`${window.location.origin}/public/${shareToken}/tree?branchId=${branch.id}`} name={`${branch.name}-share`} /></div>}
          </li>
        ))}
      </ul>
      <ConfirmModal
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={() => { const { id, name } = removing!; setRemoving(null); void run(() => apiClient.delete(`/api/v1/branches/${id}`), () => t("deleted", { name })); }}
        title={t("deleteTitle", { name: removing?.name ?? "" })}
        description={t("deleteNote", { count: removing?.members ?? 0 })}
        confirmText={t("delete")}
        variant="danger"
      />
    </div>
  );
}
