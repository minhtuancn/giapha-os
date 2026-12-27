import PublicTree from "@/components/PublicTree";
import { getPublicFamilies, getPublicTree } from "@/lib/family/public-tree";
import { decodeSlug } from "@/utils/slugify";
import { Tree } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const [family] = await getPublicFamilies(decodeSlug((await params).slug));
  return family ? { title: family.name, description: family.description ?? undefined } : {};
}

export default async function PublicFamilyTreePage({ params }: PageProps) {
  const { slug } = await params;
  const [family] = await getPublicFamilies(decodeSlug(slug));
  if (!family) notFound();

  const t = await getTranslations("publicTree");
  const tree = await getPublicTree(family.id);

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 dark:bg-stone-900">
      <header className="border-b border-stone-200 bg-white px-4 py-3 dark:border-stone-700 dark:bg-stone-800 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <Link href="/gia-pha-cong-khai" className="text-sm text-stone-500 hover:text-teal-700 dark:text-stone-400 dark:hover:text-teal-300">
              ← {t("back")}
            </Link>
            <h1 className="break-words font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
              {family.name}
            </h1>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {t("memberCount", { count: tree.persons.length })}
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-xl bg-amber-500 px-4 text-sm font-semibold text-stone-950 hover:bg-amber-600"
          >
            {t("createYours")}
          </Link>
        </div>
      </header>

      {tree.persons.length > 0 ? (
        <>
          <PublicTree {...tree} />
          <p className="px-4 py-3 text-center text-xs text-stone-500 dark:text-stone-400">{t("privacyNote")}</p>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-stone-500 dark:text-stone-400">
          <Tree weight="duotone" className="mb-3 size-12 text-stone-300" aria-hidden="true" />
          <p>{t("noMembers")}</p>
        </div>
      )}
    </div>
  );
}
