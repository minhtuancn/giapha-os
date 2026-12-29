import { connection } from "next/server";
import LoginPage from "@/components/LoginPage";
import { registrationOpen } from "@/lib/settings/registration";

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  await connection();
  const { error } = await searchParams;
  // Signing in must work even when the setting cannot be read; the API decides.
  const canRegister = await registrationOpen().catch(() => true);
  return <LoginPage canRegister={canRegister} socialError={typeof error === "string" ? error : undefined} />;
}
