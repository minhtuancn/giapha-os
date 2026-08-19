import config from "@/app/config";
import { getDb } from "@/lib/db";
import { timingSafeEqual } from "crypto";
import {ArrowLeft, TreeEvergreen} from "@phosphor-icons/react/ssr"
import Link from "next/link";
import PublicTreeView from "@/components/PublicTreeView";
import { getTranslations } from "next-intl/server";

interface PageProps {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ branchId?: string }>;
}

export default async function PublicTreePage({ params, searchParams }: PageProps) {
  const { token } = await params;
  const { branchId } = await searchParams;
  const t = await getTranslations("public");

  const db = getDb();

  const [{ data: tokenSetting }, { data: enabledSetting }] = await Promise.all([
    db.from("family_settings").select("setting_value").eq("setting_key", "public_share_token").maybeSingle(),
    db.from("family_settings").select("setting_value").eq("setting_key", "public_share_enabled").maybeSingle(),
  ]);

  const isEnabled = enabledSetting?.setting_value === "true";
  const storedToken = tokenSetting?.setting_value ?? "";
  const isValidToken =
    storedToken.length > 0 &&
    token.length === storedToken.length &&
    timingSafeEqual(Buffer.from(token), Buffer.from(storedToken));

  if (!isEnabled || !isValidToken) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full text-center bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-stone-200 dark:border-stone-700 p-8">
          <TreeEvergreen weight="duotone" className="size-8 text-stone-300 mx-auto mb-4" />
          <h1 className="text-xl font-serif font-bold text-stone-800 mb-2">{t("invalidLinkTitle")}</h1>
          <p className="text-stone-500 text-sm">
            {t("invalidLinkDescription")}
          </p>
        </div>
      </div>
    );
  }

  const [{ data: persons }, { data: relationships }, { data: branches }] = await Promise.all([
    db.from("persons").select("*").order("generation", { ascending: true, nullsFirst: false }).execute(),
    db.from("relationships").select("*").execute(),
    db.from("branches").select("*").order("display_order", { ascending: true }).execute(),
  ]);

  // Branch-scoped public tree (?branchId=...): show only members of that
  // branch plus their relationships, so a QR code can point to one chi.
  let scopedPersons = persons ?? [];
  let scopedRelationships = relationships ?? [];
  if (branchId) {
    const branchMemberIds = new Set(
      (persons ?? []).filter((p) => p.branch_id === branchId).map((p) => p.id),
    );
    scopedPersons = (persons ?? []).filter((p) => branchMemberIds.has(p.id));
    scopedRelationships = (relationships ?? []).filter(
      (r) => branchMemberIds.has(r.person_a) && branchMemberIds.has(r.person_b),
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex flex-col">
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-stone-800/90 backdrop-blur border-b border-stone-200 dark:border-stone-700">
        <div className="max-w-full mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <TreeEvergreen weight="duotone" className="size-5 text-amber-600 shrink-0" />
            <h1 className="font-serif font-bold text-stone-800 text-lg">{config.siteName}</h1>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Link
              href={`/public/${token}`}
              className="flex items-center gap-1.5 text-stone-500 hover:text-stone-700 transition-colors"
            >
              <ArrowLeft weight="duotone" className="size-4" />
              {t("list")}
            </Link>
          </div>
        </div>
      </header>

      {/* Tree toolbar portal target */}
      <div className="sticky top-14 z-10 flex justify-center py-2 pointer-events-none">
        <div id="tree-toolbar-portal" className="pointer-events-auto" />
      </div>

      <main className="flex-1 relative overflow-hidden" style={{ height: "calc(100vh - 56px)" }}>
<PublicTreeView
         persons={(scopedPersons ?? []) as Parameters<typeof PublicTreeView>[0]["persons"]}
         relationships={(scopedRelationships ?? []) as Parameters<typeof PublicTreeView>[0]["relationships"]}
         branches={(branches ?? []) as Parameters<typeof PublicTreeView>[0]["branches"]}
       />
      </main>
    </div>
  );
}
