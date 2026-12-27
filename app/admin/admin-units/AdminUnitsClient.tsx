"use client";

import { useState, useTransition } from "react";
import { CaretRight, ArrowClockwise, Trash, PencilSimple, Plus, X, Check, MapPin } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { addWard, updateWard, deleteWard, importFromAPI } from "./actions";

interface Province { id: number; name: string; code: string }
interface Ward { id: number; province_id: number; name: string; code: string; type: string }

interface Props {
  provinces: Province[];
  wards: Ward[];
}

export default function AdminUnitsClient({ provinces, wards }: Props) {
  const t = useTranslations("admin");
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [editId, setEditId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState<"xa" | "phuong" | "thi-tran">("xa");
  const [addProvince, setAddProvince] = useState<number | null>(null);
  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newType, setNewType] = useState<"xa" | "phuong" | "thi-tran">("xa");
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const wardsByProvince: Record<number, Ward[]> = {};
  for (const w of wards) {
    if (!wardsByProvince[w.province_id]) wardsByProvince[w.province_id] = [];
    wardsByProvince[w.province_id].push(w);
  }

  function handleSaveEdit() {
    if (!editId) return;
    startTransition(async () => {
      await updateWard(editId, editName, editType);
      setEditId(null);
    });
  }

  function handleDelete(id: number) {
    if (!confirm(t("adminUnits.confirmDelete"))) return;
    startTransition(() => deleteWard(id));
  }

  function handleAdd(provinceId: number) {
    startTransition(async () => {
      await addWard(provinceId, newName, newCode, newType);
      setAddProvince(null);
      setNewName("");
      setNewCode("");
      setNewType("xa");
    });
  }

  function handleImport() {
    setImportMsg(null);
    startTransition(async () => {
      const result = await importFromAPI();
      if (result.error) setImportMsg(t("adminUnits.importError", { error: result.error }));
      else setImportMsg(t("adminUnits.importSuccess", { count: result.imported }));
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 flex items-center gap-2 dark:text-stone-100">
            <MapPin weight="duotone" className="size-6 text-amber-600 dark:text-amber-400" />
            {t("adminUnits.title")}
          </h1>
          <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">
            {t("adminUnits.summary", { provinces: provinces.length, wards: wards.length })}
          </p>
        </div>
        <button
          onClick={handleImport}
          disabled={isPending}
          className="flex items-center gap-2 rounded-md bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50 transition-colors"
        >
          <ArrowClockwise className={`size-4 ${isPending ? "animate-spin" : ""}`} />
          {t("adminUnits.importFromApi")}
        </button>
      </div>

      {isPending && <div className="h-1 bg-amber-200 animate-pulse dark:bg-amber-900/50" />}

      {importMsg && (
        <div className="rounded-lg p-3 text-sm text-emerald-700 bg-emerald-50 dark:bg-emerald-900/30 dark:text-emerald-300">
          {importMsg}
        </div>
      )}

      {provinces.map((prov) => {
        const children = wardsByProvince[prov.id] ?? [];
        return (
          <div key={prov.id} className="border border-stone-200 dark:border-stone-700 rounded-xl overflow-hidden">
            <button
              onClick={() => setExpanded((prev) => {
                const n = new Set(prev);
                if (n.has(prov.id)) n.delete(prov.id);
                else n.add(prov.id);
                return n;
              })}
              className="w-full flex items-center justify-between px-4 py-3 bg-stone-50 dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
            >
              <div className="flex items-center gap-3">
                <CaretRight
                  className={`size-5 text-stone-600 dark:text-stone-300 transition-transform ${expanded.has(prov.id) ? "rotate-90" : ""}`}
                />
                <div>
                  <h2 className="font-semibold text-stone-900 dark:text-stone-100">{prov.name}</h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">{t("adminUnits.wardCount", { count: children.length })}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setAddProvince(prov.id);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 text-amber-700 text-xs font-medium hover:bg-teal-200 transition-colors dark:bg-amber-900/40 dark:text-amber-300 dark:hover:bg-teal-900/50"
                >
                  <Plus className="size-3.5" />
                  {t("adminUnits.addWard")}
                </button>
              </div>
            </button>

            {expanded.has(prov.id) && (
              <div className="p-4 space-y-3 border-t border-stone-200 dark:border-stone-700">
                <div className="space-y-2">
                  {children.map((w) => {
                    const childTypeKey = w.type === "thi-tran" || w.type === "thi_tran" ? "thiTran" : w.type;
                    return (
                      <div key={w.id} className="flex items-center justify-between p-3 bg-stone-50 dark:bg-stone-800 rounded-xl">
                        {editId === w.id ? (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 min-w-0">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="flex-1 rounded-lg border border-stone-200 dark:border-stone-700 px-3 py-1.5 text-sm bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                            />
                            <select
                              value={editType}
                              onChange={(e) => setEditType(e.target.value as any)}
                              className="rounded-lg border border-stone-200 dark:border-stone-700 px-3 py-1.5 text-sm bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                            >
                              <option value="xa">{t("adminUnits.types.xa")}</option>
                              <option value="phuong">{t("adminUnits.types.phuong")}</option>
                              <option value="thi-tran">{t("adminUnits.types.thiTran")}</option>
                            </select>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={handleSaveEdit}
                                disabled={isPending || !editName.trim()}
                                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition-colors dark:bg-emerald-900/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
                              >
                                <Check className="size-4" />
                              </button>
                              <button
                                onClick={() => setEditId(null)}
                                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-stone-100 text-stone-700 hover:bg-stone-200 transition-colors dark:bg-stone-700 dark:text-stone-200 dark:hover:bg-stone-600"
                              >
                                <X className="size-4" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className={`size-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 ${
                                w.type === "phuong" ? "bg-sky-600" :
                                w.type === "thi-tran" || w.type === "thi_tran" ? "bg-amber-600" :
                                "bg-stone-500"
                              }`}>
                                {w.type === "phuong" ? "P" : w.type === "thi-tran" || w.type === "thi_tran" ? "T" : "X"}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-stone-900 dark:text-stone-100 truncate">{w.name}</p>
                                <p className="text-xs text-stone-500 dark:text-stone-400">{t(`adminUnits.types.${childTypeKey}`)} &middot; ID: {w.id}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => { setEditId(w.id); setEditName(w.name); setEditType(w.type as any); }}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors dark:text-stone-400"
                                title={t("edit")}
                              >
                                <PencilSimple className="size-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(w.id)}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/30 transition-colors dark:text-stone-400 dark:hover:text-rose-400"
                                title={t("delete")}
                              >
                                <Trash className="size-4" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {addProvince === prov.id && (
                  <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-stone-700">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder={t("adminUnits.namePlaceholder")}
                      className="w-full rounded-xl border border-stone-200 dark:border-stone-700 px-3 py-2 text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                    />
                    <input
                      type="text"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value)}
                      placeholder={t("adminUnits.codePlaceholder")}
                      className="w-full rounded-xl border border-stone-200 dark:border-stone-700 px-3 py-2 text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                    />
                    <select
                      value={newType}
                      onChange={(e) => setNewType(e.target.value as "xa" | "phuong" | "thi-tran")}
                      className="w-full rounded-xl border border-stone-200 dark:border-stone-700 px-3 py-2 text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                    >
                      <option value="xa">{t("adminUnits.types.xa")}</option>
                      <option value="phuong">{t("adminUnits.types.phuong")}</option>
                      <option value="thi-tran">{t("adminUnits.types.thiTran")}</option>
                    </select>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setAddProvince(null)}
                        className="px-4 py-2 rounded-lg text-stone-600 hover:text-stone-800 dark:text-stone-300 dark:hover:text-stone-100 text-sm font-medium"
                      >
                        {t("cancel")}
                      </button>
                      <button
                        onClick={() => handleAdd(prov.id)}
                        disabled={!newName.trim()}
                        className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-50 transition-colors"
                      >
                        {t("save")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
