"use client";
import { customFetch } from "@/utils/api/fetch";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Flag, CheckCircle, XCircle } from "@phosphor-icons/react";

interface Report { id: string; reason: string; status: string; created_at: string; post?: { id?: string; content?: string } | null; }

export default function ModerationClient() {
  const t = useTranslations("social");
  const [status, setStatus] = useState("open");
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customFetch(`/api/v1/moderation/reports?status=${status}`, { credentials: "include" });
      if (res.ok) setReports(((await res.json()) as { reports: Report[] }).reports ?? []);
    } finally { setLoading(false); }
  }, [status]);
  useEffect(() => { const id = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(id); }, [load]);
  const resolve = async (id: string, next: "resolved" | "dismissed") => {
    await customFetch(`/api/v1/moderation/reports?id=${encodeURIComponent(id)}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }) });
    void load();
  };
  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div><h1 className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100 flex items-center gap-2"><Flag weight="duotone" className="size-6 text-rose-600 dark:text-rose-400" /> {t("moderationTitle")}</h1><p className="text-sm text-stone-500 mt-1 dark:text-stone-400">{t("moderationSubtitle")}</p></div>
        <div className="flex gap-2">
          {[["open", t("reportOpen")], ["resolved", t("reportResolved")], ["dismissed", t("reportDismissed")], ["all", t("reportAll")]].map(([value, label]) => <button key={value} type="button" onClick={() => setStatus(value)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${status === value ? "bg-teal-600 text-white" : "bg-white dark:bg-stone-800 text-stone-500 border border-stone-200 dark:border-stone-700 dark:text-stone-400"}`}>{label}</button>)}
        </div>
        {loading ? <p className="text-sm text-stone-500 dark:text-stone-400">{t("loading")}</p> : reports.length === 0 ? <p className="rounded-2xl border border-dashed border-stone-300 p-10 text-center text-sm text-stone-500 dark:text-stone-400 dark:border-stone-600">{t("noReports")}</p> : reports.map((r) => <article key={r.id} className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-5"><div className="flex items-start justify-between gap-4"><div className="min-w-0"><p className="text-sm font-semibold text-stone-800 dark:text-stone-100">{r.reason}</p><p className="mt-2 text-sm text-stone-600 dark:text-stone-300 line-clamp-3">{r.post?.content}</p><p className="mt-2 text-xs text-stone-500 dark:text-stone-400">{r.created_at} · {r.status}</p></div><div className="flex shrink-0 gap-2">{r.status === "open" && <><button type="button" onClick={() => void resolve(r.id, "resolved")} className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white"><CheckCircle className="size-4" /> {t("resolveReport")}</button><button type="button" onClick={() => void resolve(r.id, "dismissed")} className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 dark:border-stone-700 dark:text-stone-300"><XCircle className="size-4" /> {t("dismissReport")}</button></>}</div></div></article>)}
      </div>
    </main>
  );
}
