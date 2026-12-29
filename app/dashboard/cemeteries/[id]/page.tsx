import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import CemeteryDetail from "@/components/graves/CemeteryDetail";
import { DetailBreadcrumb } from "@/components/detail";
import { loadGravesOverview } from "@/lib/graves/load";
import { getSites } from "@/lib/sites/server";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";

export default async function CemeteryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data: row } = await (await getScopedDb()).from("cemeteries").select("family_id").eq("id", id).maybeSingle();
  if (!row?.family_id) notFound();
  const [t, { graves, cemeteries }, { canEdit }, sites] = await Promise.all([
    getTranslations("cemeteries"),
    loadGravesOverview([row.family_id]),
    getFamilyPermissions(row.family_id),
    getSites(),
  ]);
  const cemetery = cemeteries.find((other) => other.id === id);
  if (!cemetery) notFound();
  const site = sites.find((other) => other.id === cemetery.siteId);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <DetailBreadcrumb items={[{ label: t("title"), href: "/dashboard/cemeteries" }, { label: cemetery.name }]} />
      <CemeteryDetail cemetery={cemetery} graves={graves.filter(({ cemeteryId }) => cemeteryId === id)} loose={graves.filter(({ cemetery: name }) => !name)} canEdit={canEdit} sites={sites.map(({ id, name, address }) => ({ id, name, address }))} shared={site ? { boundary: site.boundary, shapes: site.drawing } : null} />
    </main>
  );
}
