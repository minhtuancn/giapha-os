import { redirect } from "next/navigation";

/** Moved to the page of the account, which everyone can reach. */
export default function LinkedAccountsPage() {
  redirect("/dashboard/account");
}
