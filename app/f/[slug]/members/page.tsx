import { redirect } from "next/navigation";
import { getFamilyBySlug, getFamilyMembership } from "@/utils/familyAuth";
import { getUser } from "@/utils/auth/queries";

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function FamilyMembersRedirect({
  params,
}: Props) {
  const { slug } = await params;
  const user = await getUser();
  if (!user) redirect("/login");

  const family = await getFamilyBySlug(slug);
  if (!family) redirect("/families");

  const membership = await getFamilyMembership(user.id, family.id);
  if (!membership) redirect("/families");

  // Reuse the existing legacy members page (tree visualization)
  redirect(`/dashboard/members?family=${slug}`);
}
