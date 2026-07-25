"use client";

import { useState, useTransition } from "react";
import {CaretDown, CaretRight, ArrowClockwise, Trash, PencilSimple, Plus, X, Check, MapPin} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { addCommune, updateCommune, deleteCommune, importFromAPI } from "./actions";

interface Province { id: number; name: string; code: string }
interface Commune  { id: number; province_id: number; name: string; code: string; type: string }

interface Props {
  provinces: Province[];
  communes:  Commune[];
  countMap:  Record<number, number>;
}

export default function AdminUnitsClient({ provinces, communes, countMap }: Props) {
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

  const communesByProvince: Record<number, Commune[]> = {};
  for (const c of communes) {
    if (!communesByProvince[c.province_id]) communesByProvince[c.province_id] = [];
    communesByProvince[c.province_id].push(c);
  }

  function toggleExpand(pid: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid);
      else next.add(pid);
      return next;
    });
  }

  function handleStartEdit(c: Commune) {
    setEditId(c.id);
    setEditName(c.name);
    setEditType(c.type as any);
  }

  function handleSaveEdit() {
    if (!editId) return;
    startTransition(async () => {
      await updateCommune(editId, editName, editType);
      setEditId(null);
    });
  }

  function handleDelete(id: number) {
    if (!confirm(t("adminUnits.confirmDelete"))) return;
    startTransition(() => deleteCommune(id));
  }

  function handleAdd(provinceId: number) {
    startTransition(async () => {
      await addCommune(provinceId, newName, newCode, newType);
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
          <h1 className="text-2xl font-serif font-bold text-stone-900 flex items-center gap-2">
            <MapPin weight="duotone" className="size-6 text-amber-600" />
            {t("adminUnits.title")}
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            {t("adminUnits.summary", { provinces: provinces.length, communes: communes.length })}
          </p>
        </div>
        <button
          onClick={handleImport}
          disabled={isPending}
          className="flex items-center gap-2 rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
        >
          <ArrowClockwise className={`size-4 ${isPending ? "animate-spin" : ""}`} />
          {t("adminUnits.importFromApi")}
        </button>
      </div>

      {importMsg && (
        <div className="rounded-lg bg-blue-50 text-blue-700 px-4 py-3 text-sm">{importMsg}</div>
      )}

      <div className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white overflow-hidden">
        {provinces.map((prov) => {
          const isOpen = expanded.has(prov.id);
          const cList = communesByProvince[prov.id] ?? [];
          const count = countMap[prov.id] ?? 0;

          return (
            <div key={prov.id}>
              <button
                onClick={() => toggleExpand(prov.id)}
                className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-stone-50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  {isOpen
                    ? <CaretDown weight="duotone" className="size-4 text-stone-400" />
                    : <CaretRight weight="duotone" className="size-4 text-stone-400" />
                  }
                  <span className="text-sm font-medium text-stone-800">{prov.name}</span>
                  <span className="text-xs text-stone-400">({prov.code})</span>
                </div>
                <span className="text-xs text-stone-500">{t("adminUnits.communeCount", { count })}</span>
              </button>

              {isOpen && (
                <div className="border-t border-stone-100 bg-stone-50">
                  {cList.map((c) => (
                    <div key={c.id} className="flex items-center justify-between px-8 py-2 border-b border-stone-100 last:border-b-0">
                      {editId === c.id ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="flex-1 rounded border border-stone-300 px-2 py-1 text-sm"
                          />
                          <select
                            value={editType}
                            onChange={(e) => setEditType(e.target.value as any)}
                            className="rounded border border-stone-300 px-2 py-1 text-sm"
                          >
                            <option value="xa">{t("adminUnits.types.xa")}</option>
                            <option value="phuong">{t("adminUnits.types.phuong")}</option>
                            <option value="thi-tran">{t("adminUnits.types.thiTran")}</option>
                          </select>
                          <button onClick={handleSaveEdit} disabled={isPending} className="text-green-600 hover:text-green-800">
                            <Check className="size-4" />
                          </button>
                          <button onClick={() => setEditId(null)} className="text-stone-400 hover:text-stone-600">
                            <X className="size-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="text-sm text-stone-700">
                            <span className="text-xs text-stone-400 mr-1">{t(`adminUnits.types.${c.type === "thi-tran" ? "thiTran" : c.type}`)}</span>
                            {c.name}
                          </span>
                          <div className="flex items-center gap-1">
                            <button onClick={() => handleStartEdit(c)} className="p-1 text-stone-400 hover:text-stone-600">
                              <PencilSimple weight="duotone" className="size-3.5" />
                            </button>
                            <button onClick={() => handleDelete(c.id)} disabled={isPending} className="p-1 text-stone-400 hover:text-red-600">
                              <Trash weight="duotone" className="size-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}

                  {addProvince === prov.id ? (
                    <div className="flex items-center gap-2 px-8 py-2">
                      <input
                        placeholder={t("adminUnits.namePlaceholder")}
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="flex-1 rounded border border-stone-300 px-2 py-1 text-sm"
                      />
                      <input
                        placeholder={t("adminUnits.codePlaceholder")}
                        value={newCode}
                        onChange={(e) => setNewCode(e.target.value)}
                        className="w-36 rounded border border-stone-300 px-2 py-1 text-sm"
                      />
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as any)}
                        className="rounded border border-stone-300 px-2 py-1 text-sm"
                      >
                        <option value="xa">{t("adminUnits.types.xa")}</option>
                        <option value="phuong">{t("adminUnits.types.phuong")}</option>
                        <option value="thi-tran">{t("adminUnits.types.thiTran")}</option>
                      </select>
                      <button onClick={() => handleAdd(prov.id)} disabled={isPending || !newName || !newCode} className="text-amber-600 hover:text-amber-800 disabled:opacity-40">
                        <Check className="size-4" />
                      </button>
                      <button onClick={() => setAddProvince(null)} className="text-stone-400 hover:text-stone-600">
                        <X className="size-4" />
                      </button>
                    </div>
                  ) : (
                    <button onClick={() => setAddProvince(prov.id)} className="flex items-center gap-1 px-8 py-2 text-xs text-stone-400 hover:text-amber-600 w-full">
                      <Plus className="size-3" /> {t("adminUnits.addCommune")}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
