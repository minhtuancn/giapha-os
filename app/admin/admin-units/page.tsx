import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/supabase/queries";
import { redirect } from "next/navigation";
import AdminUnitsClient from "./AdminUnitsClient";

export const dynamic = "force-dynamic";

export default async function AdminUnitsPage() {
  const profile = await getProfile();
  if (profile?.role !== "admin") redirect("/dashboard");

  const db = getDb();

  const [{ data: provinces }, { data: communes }] = await Promise.all([
    db.from("provinces").select("id, name, code").order("name", { ascending: true }).execute(),
    db.from("communes").select("id, province_id, name, code, type").order("name", { ascending: true }).execute(),
  ]);

  const countMap: Record<number, number> = {};
  for (const c of (communes ?? [])) {
    const pid = (c as any).province_id;
    countMap[pid] = (countMap[pid] ?? 0) + 1;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <AdminUnitsClient
        provinces={(provinces ?? []) as any[]}
        communes={(communes ?? []) as any[]}
        countMap={countMap}
      />
    </div>
  );
}
