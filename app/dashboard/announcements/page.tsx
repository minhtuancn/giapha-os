import { getDates } from "@/lib/display";
import PageFrame from "@/components/PageFrame";
import { getDb } from "@/lib/db";
import { getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { PushPin } from "@phosphor-icons/react/ssr";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

interface AnnouncementRow {
  id: string;
  title: string;
  content: string | null;
  is_pinned: boolean;
  expires_at: string | null;
  created_at: string;
}

export default async function AnnouncementsIndexPage() {
  const show = await getDates();
  const t = await getTranslations("announcements");
  const user = await getUser();
  if (!user) redirect("/login");

  const db = getDb();
  const { data: announcements } = await db
    .from("announcements")
    .select("id, title, content, is_pinned, expires_at, created_at")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .execute();

  const list = (announcements ?? []) as AnnouncementRow[];
  const now = new Date();

  return (
    <PageFrame width="reading" title={t("publicTitle")} description={t("description")}>

        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-600 p-10 text-center text-sm text-stone-500 dark:text-stone-400">
            {t("empty")}
          </div>
        ) : (
          <div className="space-y-3">
            {list
              .filter((a) => !a.expires_at || new Date(a.expires_at) > now)
              .map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-bold text-stone-800 dark:text-stone-100 flex items-center gap-2">
                      {a.is_pinned && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 dark:bg-amber-900/40 border border-amber-200/60 dark:border-amber-700/50 rounded-full px-2 py-0.5 dark:text-amber-300">
                          <PushPin weight="duotone" className="size-3.5" /> {t("pin")}
                        </span>
                      )}
                      {a.title}
                    </h2>
                    <span className="text-xs text-stone-500 dark:text-stone-400 shrink-0">
                      {show.day(a.created_at)}
                    </span>
                  </div>
                  {a.content && (
                    <p className="text-sm text-stone-600 dark:text-stone-300 mt-2 whitespace-pre-wrap">{a.content}</p>
                  )}
                  {a.expires_at && (
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-2">
                      {t("expiredPrefix")}: {show.day(a.expires_at)}
                    </p>
                  )}
                </div>
              ))}
          </div>
        )}
    </PageFrame>
  );
}
