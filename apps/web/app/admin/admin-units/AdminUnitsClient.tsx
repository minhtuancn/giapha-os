"use client";

import { useState, useTransition } from "react";
import { ChevronDown, ChevronRight, RefreshCw, Trash2, Edit2, Plus, X, Check, MapPin } from "lucide-react";
import { addCommune, updateCommune, deleteCommune, importFromAPI } from "./actions";

interface Province { id: number; name: string; code: string }
interface Commune  { id: number; province_id: number; name: string; code: string; type: string }

interface Props {
  provinces: Province[];
  communes:  Commune[];
  countMap:  Record<number, number>;
}

const TYPE_LABELS: Record<string, string> = {
  phuong: "Phường",
  xa: "Xã",
  "thi-tran": "Thị trấn",
};

export default function AdminUnitsClient({ provinces, communes, countMap }: Props) {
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
    if (!confirm("Xoá xã/phường này?")) return;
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
      if (result.error) setImportMsg(`Lỗi: ${result.error}`);
      else setImportMsg(`Đã nhập ${result.imported} xã/phường`);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 flex items-center gap-2">
            <MapPin className="size-6 text-amber-600" />
            Đơn vị hành chính
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            {(provinces ?? []).length} tỉnh · {(communes ?? []).length} xã/phường
          </p>
        </div>
        <button
          onClick={handleImport}
          disabled={isPending}
          className="flex items-center gap-2 rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`size-4 ${isPending ? "animate-spin" : ""}`} />
          Nhập từ API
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
                    ? <ChevronDown className="size-4 text-stone-400" />
                    : <ChevronRight className="size-4 text-stone-400" />
                  }
                  <span className="text-sm font-medium text-stone-800">{prov.name}</span>
                  <span className="text-xs text-stone-400">({prov.code})</span>
                </div>
                <span className="text-xs text-stone-500">{count} xã/phường</span>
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
                            <option value="xa">Xã</option>
                            <option value="phuong">Phường</option>
                            <option value="thi-tran">Thị trấn</option>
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
                            <span className="text-xs text-stone-400 mr-1">{TYPE_LABELS[c.type] ?? c.type}</span>
                            {c.name}
                          </span>
                          <div className="flex items-center gap-1">
                            <button onClick={() => handleStartEdit(c)} className="p-1 text-stone-400 hover:text-stone-600">
                              <Edit2 className="size-3.5" />
                            </button>
                            <button onClick={() => handleDelete(c.id)} disabled={isPending} className="p-1 text-stone-400 hover:text-red-600">
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}

                  {addProvince === prov.id ? (
                    <div className="flex items-center gap-2 px-8 py-2">
                      <input
                        placeholder="Tên"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="flex-1 rounded border border-stone-300 px-2 py-1 text-sm"
                      />
                      <input
                        placeholder="code"
                        value={newCode}
                        onChange={(e) => setNewCode(e.target.value)}
                        className="w-36 rounded border border-stone-300 px-2 py-1 text-sm"
                      />
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as any)}
                        className="rounded border border-stone-300 px-2 py-1 text-sm"
                      >
                        <option value="xa">Xã</option>
                        <option value="phuong">Phường</option>
                        <option value="thi-tran">Thị trấn</option>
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
                      <Plus className="size-3" /> Thêm xã/phường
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
