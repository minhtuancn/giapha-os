import { getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import CoupleDetailClient from "./CoupleDetailClient";

export default async function CoupleDetailPage({
  params,
}: {
  params: Promise<{ pairId: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/login");
  const { pairId } = await params;
  const db = await getScopedDb();

  const [personsRes, relsRes, gravesRes] = await Promise.all([
    db.from("persons").select("id, full_name, gender, birth_year, death_year, is_deceased, place_of_birth, is_in_law").execute(),
    db.from("relationships").select("id, type, person_a, person_b, marriage_start_year, marriage_order").execute(),
    db.from("grave_records").select("person_id, cemetery_name, cemetery_address").execute(),
  ]);

  return (
    <CoupleDetailClient
      pairId={pairId}
      persons={(personsRes.data ?? []) as any}
      relationships={(relsRes.data ?? []) as any}
      graves={(gravesRes.data ?? []) as any}
    />
  );
}
