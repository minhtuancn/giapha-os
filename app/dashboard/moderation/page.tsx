import { redirect } from "next/navigation";
import { getFamilyPermissions } from "@/utils/auth/family-access";
import ModerationClient from "./ModerationClient";

export default async function ModerationPage() {
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) redirect("/dashboard");
  return <ModerationClient />;
}
