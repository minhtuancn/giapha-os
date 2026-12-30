import { notFound, redirect } from "next/navigation";
import OpenFamilySection from "@/components/families/OpenFamilySection";
import { getFamilyBySlug } from "@/utils/familyAuth";

const SECTIONS: Record<string, string> = {
  events: "/dashboard/events",
  "family-events": "/dashboard/family-events",
  gallery: "/dashboard/gallery",
  graves: "/dashboard/graves",
  map: "/dashboard/map",
  members: "/dashboard/members",
  settings: "/dashboard/settings",
  stats: "/dashboard/stats",
};

interface Props {
  params: Promise<{ slug: string; section: string }>;
}

/** Opens a section of the app for this family, whichever one was open before. The layout checks membership. */
export default async function FamilySectionPage({ params }: Props) {
  const { slug, section } = await params;
  const href = Object.hasOwn(SECTIONS, section) ? SECTIONS[section] : undefined;
  if (!href) notFound();
  const family = await getFamilyBySlug(slug);
  if (!family) redirect("/families");
  return <OpenFamilySection familyId={family.id} href={href} />;
}
