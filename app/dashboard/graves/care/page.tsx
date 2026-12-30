import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import CareBoard from "@/components/care/CareBoard";
import PageFrame from "@/components/PageFrame";
import { careOf } from "@/lib/care/server";
import { dayInVietnam } from "@/lib/events/day";
import { loadGravesOverview } from "@/lib/graves/load";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";

/** Work at the graves given to somebody who lives near them. */
export default async function GraveWorkPage({ searchParams }: { searchParams: Promise<{ grave?: string }> }) {
  const familyId = await getActiveFamilyId();
  if (!familyId) notFound();
  const [{ grave }, t, { canEdit }] = await Promise.all([searchParams, getTranslations("care"), getFamilyPermissions(familyId)]);
  const [{ jobs, workers }, { graves }] = await Promise.all([careOf(familyId, canEdit), loadGravesOverview()]);
  return (
    <PageFrame width="list" title={t("title")} description={t("description")}>
      <CareBoard
        jobs={jobs}
        workers={workers}
        canEdit={canEdit}
        today={dayInVietnam(new Date())}
        graveId={graves.some(({ id }) => id === grave) ? grave! : null}
        graves={graves.map(({ id, name, birthYear, deathYear, cemetery }) => ({ value: id, label: birthYear || deathYear ? `${name} (${birthYear ?? "?"} – ${deathYear ?? "?"})` : name, hint: cemetery ?? undefined }))}
      />
    </PageFrame>
  );
}
