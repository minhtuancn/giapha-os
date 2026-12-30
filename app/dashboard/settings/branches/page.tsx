import { redirect } from "next/navigation";

/** Kept for links saved before the two pages became one. */
export default function BranchesSettingsPage() {
  redirect("/dashboard/branches");
}
