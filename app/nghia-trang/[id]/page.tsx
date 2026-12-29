import { GoogleLogo, MapPin, NavigationArrow } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteBoard from "@/components/sites/SiteBoard";
import SiteGraves from "@/components/sites/SiteGraves";
import SiteTools from "@/components/sites/SiteTools";
import { directionsUrl, streetViewUrl } from "@/lib/graves/format";
import { decidersOf, getPosts, getPublicAreas, getPublicGraves, getSite, getSitePhotos, mayManage, valuesOf } from "@/lib/sites/server";
import { getProfile, getUser } from "@/utils/auth/queries";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const site = await getSite((await params).id);
  return site ? { title: site.name, description: site.description || site.address || undefined } : {};
}

export default async function SharedCemeteryPage({ params }: PageProps) {
  const row = await getSite((await params).id);
  if (!row) notFound();
  const user = await getUser();
  const [t, tCemetery, tPhoto, graves, areas, posts, who, manager] = await Promise.all([
    getTranslations("sites"),
    getTranslations("cemeteries"),
    getTranslations("sitePhotos"),
    getPublicGraves(row.id),
    getPublicAreas(row.id),
    getPosts(row.id, user?.id),
    decidersOf(user?.id),
    row.managerId ? getProfile(row.managerId) : null,
  ]);
  const photos = await getSitePhotos(row.id, graves, user?.id);
  const manages = await mayManage(who, row, "grave");
  const site = { id: row.id, ...valuesOf(row) };
  return (
    <>
      <Link href="/nghia-trang" className="inline-flex min-h-11 items-center text-base font-semibold text-teal-800 hover:underline dark:text-teal-300">
        ← {t("listTitle")}
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="title break-words">{site.name}</h1>
          <p className="mt-1 text-base text-stone-600 dark:text-stone-300">{tCemetery(`kinds.${site.kind}`)}</p>
          {site.address && (
            <p className="mt-2 flex gap-2 text-base text-stone-700 dark:text-stone-200">
              <MapPin weight="duotone" className="size-6 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              {site.address}
            </p>
          )}
          {manager?.full_name && <p className="mt-1 text-base text-stone-700 dark:text-stone-200">{t("managedBy", { name: manager.full_name })}</p>}
          {site.description && <p className="mt-3 max-w-prose text-base whitespace-pre-line text-stone-700 dark:text-stone-200">{site.description}</p>}
        </div>
        {site.lat !== null && site.lng !== null && (
          <div className="flex flex-wrap gap-2">
            <a href={directionsUrl(site.lat, site.lng)} target="_blank" rel="noopener noreferrer" className="btn min-h-11 gap-2">
              <NavigationArrow weight="duotone" className="size-5" aria-hidden="true" />
              {tCemetery("directions")}
            </a>
            <a href={streetViewUrl(site.lat, site.lng)} target="_blank" rel="noopener noreferrer" className="btn min-h-11 gap-2">
              <GoogleLogo weight="duotone" className="size-5" aria-hidden="true" />
              {tPhoto("google360")}
            </a>
          </div>
        )}
      </header>
      {who ? (
        <SiteTools site={site} graves={graves} platform={who.platform} managed={row.managerId !== null} />
      ) : (
        <p className="text-base text-stone-700 dark:text-stone-200">
          {t.rich("signInToAdd", {
            a: (chunks) => (
              <Link href="/login" className="font-semibold text-teal-800 underline dark:text-teal-300">
                {chunks}
              </Link>
            ),
          })}
        </p>
      )}
      <SiteGraves site={site} areas={areas} graves={graves} photos={photos} canRemove={manages} />
      <SiteBoard siteId={site.id} posts={posts} canWrite={who !== null} canClean={manages} />
    </>
  );
}
