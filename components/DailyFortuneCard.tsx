"use client";

import { customFetch } from "@/utils/api/fetch";
import { useTranslations } from "next-intl";
import { Sun, Moon, Sparkle, LinkSimple, Plus, Trash, CalendarDots } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";

interface FavLink {
  id?: string;
  label: string;
  href: string;
  icon?: string;
}

// Ngày tốt/xấu (hoàng đạo / hắc đạo) theo Can Chi ngày + các mẹo dân gian.
function getDayQuality(date: Date): { label: string; isGood: boolean; detail: string } {
  const days = Math.floor((date.getTime() - new Date(1900, 0, 1).getTime()) / 86400000);
  const stems = ["Giáp","Ất","Bính","Đinh","Mậu","Kỷ","Canh","Tân","Nhâm","Quý"];
  const branches = ["Tý","Sửu","Dần","Mão","Thìn","Tỵ","Ngọ","Mùi","Thân","Dậu","Tuất","Hợi"];
  const stem = stems[((days % 10) + 10) % 10];
  const branch = branches[((days % 12) + 12) % 12];
  const canChi = `${stem} ${branch}`;
  // Hoàng đạo (tốt) khi ngày thuộc các chi: Dần, Thân, Tỵ, Hợi, Mão, Dậu
  const goodBranches = ["Dần","Thân","Tỵ","Hợi","Mão","Dậu"];
  const isGood = goodBranches.includes(branch);
  const detail = isGood
    ? `Ngày ${canChi} — Hoàng đạo, thuận lợi cho việc khởi sự, cưới hỏi, động thổ.`
    : `Ngày ${canChi} — Hắc đạo, nên tránh việc lớn; phù hợp nghỉ ngơi, tế lễ.`;
  return { label: canChi, isGood, detail };
}

/**
 * Daily fortune + user favorites (quick access).
 * Favorites are persisted per user via /api/v1/favorites — the default
 * favLinks prop (family trees) is merged underneath the user favorites.
 */
export default function DailyFortuneCard({ favLinks = [] }: { favLinks?: FavLink[] }) {
  const t = useTranslations("dashboardHome");
  const [favorites, setFavorites] = useState<FavLink[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [label, setLabel] = useState("");
  const [href, setHref] = useState("");
  const [icon, setIcon] = useState("🔗");
  const [loading, setLoading] = useState(true);

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const todayQ = getDayQuality(today);
  const tomorrowQ = getDayQuality(tomorrow);

  const fmt = (d: Date) =>
    d.toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });

  const loadFavorites = useCallback(async () => {
    try {
      const res = await customFetch("/api/v1/favorites", { credentials: "include" });
      if (res.ok) {
        const data = (await res.json()) as { favorites: FavLink[] };
        setFavorites((data.favorites ?? []).map((f) => ({ ...f })));
      }
    } catch {
      // Non-fatal: fall back to default family links.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFavorites();
  }, [loadFavorites]);

  const addFavorite = async () => {
    if (!label.trim() || !href.trim()) return;
    try {
      const res = await customFetch("/api/v1/favorites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity_type: "feature", label: label.trim(), href: href.trim(), icon: icon.trim() }),
      });
      if (res.ok) {
        setLabel("");
        setHref("");
        setIcon("🔗");
        setShowAdd(false);
        void loadFavorites();
      }
    } catch {
      // Non-fatal.
    }
  };

  const removeFavorite = async (id: string | undefined) => {
    if (!id) return;
    try {
      await customFetch(`/api/v1/favorites?id=${encodeURIComponent(id)}`, { method: "DELETE", credentials: "include" });
      setFavorites((prev) => prev.filter((f) => f.id !== id));
    } catch {
      // Non-fatal.
    }
  };

  // User favorites first, then the default family quick links.
  const allLinks = [...favorites, ...favLinks.filter((d) => !favorites.some((f) => f.href === d.href))];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Ngày tốt/xấu hôm nay + ngày mai */}
      <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-4 shadow-sm">
        <h3 className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3 flex items-center gap-2">
          <Sparkle weight="duotone" className="size-4 text-amber-500" /> {t("dailyFortune")}
        </h3>
        <div className="space-y-3">
          <div className={`flex items-start gap-2 p-3 rounded-xl border ${todayQ.isGood ? "bg-emerald-50/70 border-emerald-200/60" : "bg-rose-50/70 border-rose-200/60"}`}>
            <Sun weight="duotone" className={`size-5 mt-0.5 ${todayQ.isGood ? "text-emerald-600" : "text-rose-500"}`} />
            <div>
              <p className="text-xs font-semibold text-stone-600">{fmt(today)}</p>
              <p className={`text-sm font-bold ${todayQ.isGood ? "text-emerald-700" : "text-rose-600"}`}>
                {todayQ.isGood ? t("goodDay") : t("badDay")} — {todayQ.label}
              </p>
            </div>
          </div>
          <div className={`flex items-start gap-2 p-3 rounded-xl border ${tomorrowQ.isGood ? "bg-emerald-50/70 border-emerald-200/60" : "bg-rose-50/70 border-rose-200/60"}`}>
            <Moon weight="duotone" className={`size-5 mt-0.5 ${tomorrowQ.isGood ? "text-emerald-600" : "text-rose-500"}`} />
            <div>
              <p className="text-xs font-semibold text-stone-600">{fmt(tomorrow)}</p>
              <p className={`text-sm font-bold ${tomorrowQ.isGood ? "text-emerald-700" : "text-rose-600"}`}>
                {tomorrowQ.isGood ? t("goodDay") : t("badDay")} — {tomorrowQ.label}
              </p>
            </div>
          </div>
          <p className="text-[10px] text-stone-400 leading-snug">{todayQ.detail}</p>
          <a
            href="/dashboard/calendar"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-600 dark:text-teal-300 mt-1"
          >
            <CalendarDots weight="duotone" className="size-3.5" /> {t("viewCalendar")}
          </a>
        </div>
      </div>

      {/* Liên kết nhanh (favorites) */}
      <div className="lg:col-span-2 bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-widest text-stone-400 flex items-center gap-2">
            <LinkSimple weight="duotone" className="size-4 text-teal-500" /> {t("quickLinks")}
          </h3>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-900/30 transition-colors"
          >
            <Plus weight="duotone" className="size-3.5" /> {showAdd ? t("close") : t("addLink")}
          </button>
        </div>

        {showAdd && (
          <div className="mb-3 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 p-3 rounded-xl bg-stone-50 dark:bg-stone-700/40 border border-stone-200/60 dark:border-stone-600/50">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t("linkLabelPlaceholder")}
              className="min-h-[40px] rounded-lg px-3 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <input
              value={href}
              onChange={(e) => setHref(e.target.value)}
              placeholder={t("linkHrefPlaceholder")}
              className="min-h-[40px] rounded-lg px-3 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <button
              type="button"
              onClick={() => void addFavorite()}
              className="min-h-[40px] rounded-lg px-4 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors"
            >
              {t("save")}
            </button>
          </div>
        )}

        {loading ? (
          <p className="text-sm text-stone-400 py-4 text-center">{t("loadingLinks")}</p>
        ) : allLinks.length === 0 ? (
          <p className="col-span-full text-sm text-stone-400 py-4 text-center">{t("noQuickLinks")}</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {allLinks.map((f) => (
              <div key={f.href} className="relative group">
                <a
                  href={f.href}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-stone-50 dark:bg-stone-700/50 border border-stone-200/60 dark:border-stone-600/50 text-sm font-medium text-stone-700 dark:text-stone-200 hover:border-teal-300 hover:text-teal-700 transition-colors pr-7"
                >
                  <span className="text-lg">{f.icon ?? "🔗"}</span>
                  <span className="truncate">{f.label}</span>
                </a>
                {f.id && (
                  <button
                    type="button"
                    aria-label={t("removeLink")}
                    onClick={() => void removeFavorite(f.id)}
                    className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 inline-flex size-6 items-center justify-center rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-opacity"
                  >
                    <Trash className="size-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
