import { notFound, redirect } from "next/navigation";
import OpenFamilySection from "@/components/families/OpenFamilySection";
import { getFamilyBySlug } from "@/utils/familyAuth";

const SECTIONS: Record<string, string> = {
  events: "/dashboard/events",
  "family-events": "/dashboard/family-events",
  gallery: "/dashboard/gallery",
  graves: "/dashboard/graves",
  "link-relatives": "/dashboard/link-relatives",
  map: "/dashboard/map",
  members: "/dashboard/members",
  settings: "/dashboard/settings",
  stats: "/dashboard/stats",
};

interface Props {
  params: Promise<{ slug: string; section: string }>;
  searchParams: Promise<{ filter?: string | string[] }>;
}

/** Opens a section of the app for this family, whichever one was open before. The layout checks membership. */
export default async function FamilySectionPage({ params, searchParams }: Props) {
  const { slug, section } = await params;
  const href = Object.hasOwn(SECTIONS, section) ? SECTIONS[section] : undefined;
  if (!href) notFound();
  const family = await getFamilyBySlug(slug);
  if (!family) redirect("/families");
  const { filter } = await searchParams;
  // Which members to list, as the dashboard links to them.
  const query = typeof filter === "string" && /^[a-z_]{1,40}$/.test(filter) ? `?filter=${filter}` : "";
  return <OpenFamilySection familyId={family.id} href={href + query} />;
}
