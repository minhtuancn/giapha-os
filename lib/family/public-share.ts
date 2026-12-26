// Private share links (/public/<token>). Each family has its own link; a token
// only ever opens the family it was created for.

import { getDb } from "@/lib/db";
import { maskName, shouldMask } from "@/utils/privacy";

export interface PublicShare {
  enabled: boolean;
  token: string | null;
}

/**
 * Links created before links were per family are stored deployment-wide. They
 * stay valid only where they are unambiguous: with a single active family.
 */
async function getLegacyShare(): Promise<(PublicShare & { familyId: string }) | null> {
  const db = getDb();
  const [{ data: families }, { data: settings }] = await Promise.all([
    db.from("families").select("id").eq("status", "active").limit(2).execute(),
    db
      .from("family_settings")
      .select("setting_key, setting_value")
      .in("setting_key", ["public_share_enabled", "public_share_token"])
      .execute(),
  ]);
  if (families?.length !== 1) return null;
  const values = new Map(
    (settings ?? []).map((s: { setting_key: string; setting_value: string | null }) => [
      s.setting_key,
      s.setting_value,
    ]),
  );
  return {
    familyId: families[0].id,
    enabled: values.get("public_share_enabled") === "true",
    token: values.get("public_share_token") || null,
  };
}

export async function getPublicShare(familyId: string): Promise<PublicShare> {
  const { data } = await getDb()
    .from("family_public_profiles")
    .select("share_enabled, share_token")
    .eq("family_id", familyId)
    .maybeSingle();
  if (data?.share_token) return { enabled: data.share_enabled, token: data.share_token };
  const legacy = await getLegacyShare();
  return legacy?.familyId === familyId
    ? { enabled: legacy.enabled, token: legacy.token }
    : { enabled: false, token: null };
}

/** The family a share link opens, or null when the link is unknown or turned off. */
export async function resolvePublicShare(token: string): Promise<string | null> {
  if (!token) return null;
  const { data } = await getDb()
    .from("family_public_profiles")
    .select("family_id")
    .eq("share_token", token)
    .eq("share_enabled", true)
    .maybeSingle();
  if (data) return data.family_id;

  const legacy = await getLegacyShare();
  if (!legacy?.enabled || legacy.token !== token) return null;
  // Replaced or turned off by the family since.
  return (await getPublicShare(legacy.familyId)).token === token ? legacy.familyId : null;
}

/** Creates the public profile on first use; `changes` are family_public_profiles columns. */
export async function savePublicProfile(
  familyId: string,
  changes: Record<string, unknown>,
): Promise<void> {
  const db = getDb();
  const { data: existing } = await db
    .from("family_public_profiles")
    .select("family_id")
    .eq("family_id", familyId)
    .maybeSingle();

  if (existing) {
    const { error } = await db
      .from("family_public_profiles")
      .update({ ...changes, updated_at: new Date().toISOString() })
      .eq("family_id", familyId)
      .execute();
    if (error) throw new Error(error);
    return;
  }

  const { data: family } = await db.from("families").select("name").eq("id", familyId).single();
  const { error } = await db
    .from("family_public_profiles")
    .insert({ family_id: familyId, display_name: family?.name ?? "Gia Phả", ...changes })
    .execute();
  if (error) throw new Error(error);
}

/** Columns safe to send to anonymous visitors. */
export const PUBLIC_PERSON_COLUMNS =
  "id, full_name, gender, birth_year, death_year, is_deceased, is_in_law, generation, birth_order, branch_id, avatar_url";
export const PUBLIC_RELATIONSHIP_COLUMNS = "id, type, person_a, person_b";

/** Hides the full name and photo of living people. */
export function maskPublicPerson<
  T extends { full_name: string; is_deceased: boolean; avatar_url?: string | null },
>(person: T): T {
  if (!shouldMask(person.is_deceased)) return person;
  return { ...person, full_name: maskName(person.full_name), avatar_url: null };
}
