import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import { getProfile } from "@/utils/auth/queries";
import { redirect, notFound } from "next/navigation";
import {
  DetailHeader,
  DetailSection,
  DetailField,
  DetailBreadcrumb
} from "@/components/detail";
import { getSystemSettings } from "@/lib/settings";
import { formatDateSync } from "@/utils/format";
import {MapPin, User, GitBranch, Info, CalendarDots, Globe} from "@phosphor-icons/react/ssr"
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function GraveDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await getProfile();
  const t = await getTranslations("graves");
  const tCommon = await getTranslations("common");
  if (!profile) {
    redirect("/dashboard");
  }

  const { id } = await params;
  const db = await getScopedDb();

  const { data: grave, error } = await db
    .from("grave_records")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !grave) {
    notFound();
  }

  // Get person information
  const { data: person } = await db
    .from("persons")
    .select("full_name, branch_id")
    .eq("id", grave.person_id)
    .maybeSingle();

  // Get caretaker information
  let caretakerName = null;
  if (grave.caretaker_person_id) {
    const { data: caretaker } = await db
      .from("persons")
      .select("full_name")
      .eq("id", grave.caretaker_person_id)
      .maybeSingle();
    if (caretaker) caretakerName = caretaker.full_name;
  }

  // Get branch name
  let branchName = null;
  if (person?.branch_id) {
    const { data: branch } = await db
      .from("branches")
      .select("name")
      .eq("id", person.branch_id)
      .maybeSingle();
    if (branch) branchName = branch.name;
  }

  const breadcrumbItems = [
    { label: t("cemeteryMapTitle"), href: "/dashboard/cemetery-map" },
    { label: person?.full_name || t("title") }
  ];

  const settings = await getSystemSettings();
  const formattedCreatedAt = formatDateSync(grave.created_at, settings);
  const formattedUpdatedAt = formatDateSync(grave.updated_at, settings);

  const statusLabels: Record<string, string> = {
    has_grave: t("status.hasGrave"),
    no_grave: t("status.noGrave"),
    grave_moved: t("status.graveMoved"),
    cremated_urn: t("status.crematedUrn"),
    unknown: t("status.unknown")
  };

  const burialTypeLabels: Record<string, string> = {
    burial: t("burialType.burial"),
    cremation: t("burialType.cremation"),
    cremation_urn: t("burialType.cremation_urn"),
    sea_burial: t("burialType.sea_burial"),
    other: t("burialType.other")
  };

  const { canEdit } = await getFamilyPermissions(grave.family_id);

  return (
    <div className="w-full max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={person?.full_name ? t("detailTitle", { name: person.full_name }) : t("detailTitleFallback")}
        subtitle={grave.cemetery_name || t("locationUnknown")}
        canEdit={canEdit}
        editHref={`/dashboard/members/${grave.person_id}`}
        backHref="/dashboard/cemetery-map"
        badge={
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              grave.grave_status === "has_grave"
                ? "bg-stone-50 text-stone-700 border-stone-200"
                : "bg-stone-50 text-stone-500 border-stone-100"
            }`}
          >
            {statusLabels[grave.grave_status] || grave.grave_status}
          </span>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title={t("locationAndSpecification")}
          icon={<MapPin weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("cemeteryAreaLabel")}
              value={grave.cemetery_name}
              icon={<MapPin weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("detailedAddress")}
              value={grave.cemetery_address}
            />
            <DetailField
              label={t("burialSpecification")}
              value={burialTypeLabels[grave.burial_type] || grave.burial_type}
            />
            <DetailField
              label={t("graveStyle")}
              value={grave.grave_type}
            />
            <DetailField
              label={t("gpsCoordinates")}
              value={
                grave.gps_lat && grave.gps_lng
                  ? `${grave.gps_lat}, ${grave.gps_lng}`
                  : null
              }
              icon={<Globe weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("preparedLabel")}
              value={grave.is_prepared ? tCommon("yes") : tCommon("no")}
            />
            <DetailField
              label={t("graveSize")}
              value={grave.grave_size}
            />
            <DetailField
              label={t("graveShape")}
              value={grave.grave_shape}
            />
            <DetailField
              label={t("headstoneText")}
              value={grave.headstone_text}
              colSpan={2}
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t("managementAndMemorial")}
          icon={<Info weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("memberLabel")}
              value={
                <Link
                  href={`/dashboard/members/${grave.person_id}`}
                  className="text-indigo-600 hover:underline flex items-center gap-1"
                >
                  <User weight="duotone" className="w-4 h-4" />
                  {person?.full_name || t("viewMember")}
                </Link>
              }
            />
            <DetailField
              label={t("branchLabel")}
              value={branchName}
              icon={<GitBranch weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("caretaker")}
              value={
                grave.caretaker_person_id ? (
                  <Link
                    href={`/dashboard/members/${grave.caretaker_person_id}`}
                    className="text-indigo-600 hover:underline"
                  >
                    {caretakerName || t("viewCaretaker")}
                  </Link>
                ) : null
              }
            />
            <DetailField
              label={t("publicMemorial")}
              value={grave.public_memorial ? t("public") : t("private")}
            />
            <DetailField
              label={t("epitaph")}
              value={grave.epitaph}
              colSpan={2}
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t("systemInformation")}
          icon={<CalendarDots weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("createdAt")}
              value={formattedCreatedAt}
            />
            <DetailField
              label={t("updatedAt")}
              value={formattedUpdatedAt}
            />
            <DetailField
              label={t("recordId")}
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{grave.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}
