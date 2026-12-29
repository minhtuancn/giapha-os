import "server-only";
import { getDb } from "@/lib/db";
import { decrypt, encrypt, keyHint } from "@/utils/encryption";
import { cleanAddress, isWebAddress, type Model, type ModelView, type SaveProblem } from "./platform";

/** The model a family brings itself: its address, name and key, stored encrypted. */
const TABLE = "ai_configs";

async function saved(familyId: string) {
  const { data, error } = await getDb(familyId).from(TABLE).select("model, base_url, api_key_encrypted, api_key_hint, is_active").eq("family_id", familyId).maybeSingle();
  if (error) throw new Error("The AI settings cannot be read");
  return data as { model: string; base_url: string; api_key_encrypted: string; api_key_hint: string | null; is_active: boolean } | null;
}

/** Null when not set or switched off. */
export async function familyModel(familyId: string): Promise<Model | null> {
  const row = await saved(familyId);
  if (!row?.is_active) return null;
  try {
    return { baseUrl: row.base_url, model: row.model, apiKey: decrypt(row.api_key_encrypted) };
  } catch {
    console.error("[secrets] The AI key of a family cannot be read: the server's own secret has changed. Enter it again.");
    return null;
  }
}

/** For the settings page: of the key only its end. */
export async function viewFamilyModel(familyId: string): Promise<ModelView & { enabled: boolean }> {
  const row = await saved(familyId);
  return { baseUrl: row?.base_url ?? "", model: row?.model ?? "", keyHint: row?.api_key_hint ?? null, removable: Boolean(row), enabled: row?.is_active ?? true };
}

/** `provider` is only kept to be read by people; the address decides. */
export async function saveFamilyModel(
  familyId: string,
  userId: string,
  wanted: { baseUrl: string; model: string; apiKey?: string; enabled: boolean; provider: string },
): Promise<SaveProblem | "no_key" | null> {
  const baseUrl = cleanAddress(wanted.baseUrl);
  if (!isWebAddress(baseUrl)) return "bad_address";
  const before = await saved(familyId);
  const apiKey = wanted.apiKey?.trim();
  if (!apiKey && !before) return "no_key";
  // A key must not follow to an address it was not given for.
  if (!apiKey && cleanAddress(before!.base_url) !== baseUrl) return "key_needed";

  const row = {
    provider: wanted.provider,
    model: wanted.model.trim(),
    base_url: baseUrl,
    is_active: wanted.enabled,
    updated_at: new Date().toISOString(),
    ...(apiKey && { api_key_encrypted: encrypt(apiKey), api_key_hint: keyHint(apiKey) }),
  };
  const table = getDb(familyId).from(TABLE);
  const { error } = before
    ? await table.update(row).eq("family_id", familyId).execute()
    : await table.insert({ family_id: familyId, created_by: userId, ...row }).execute();
  if (error) throw new Error("The AI settings cannot be saved");
  return null;
}

export async function removeFamilyModel(familyId: string): Promise<void> {
  const { error } = await getDb(familyId).from(TABLE).delete().eq("family_id", familyId).execute();
  if (error) throw new Error("The AI settings cannot be removed");
}
