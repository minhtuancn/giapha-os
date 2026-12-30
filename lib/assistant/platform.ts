import "server-only";
import { getDb } from "@/lib/db";
import { prisma } from "@/lib/db/prisma-client";
import { keyHint, seal, unseal } from "@/utils/encryption";

/**
 * The models everybody may use, as the super admin set them: the one on the
 * operator's own machine and an outside service. Keys are stored encrypted.
 */
export type ModelPlace = "local" | "platform";
export interface Model {
  baseUrl: string;
  apiKey: string;
  model: string;
}

const NAMES: Record<ModelPlace, { url: string; model: string; key: string }> = {
  local: { url: "local_ai_base_url", model: "local_ai_model", key: "local_ai_api_key" },
  platform: { url: "platform_ai_base_url", model: "platform_ai_model", key: "platform_ai_api_key" },
};

async function saved(place: ModelPlace) {
  const names = NAMES[place];
  const { data, error } = await getDb().from("family_settings").select("setting_key, setting_value").in("setting_key", Object.values(names)).execute();
  if (error) throw new Error("The AI settings cannot be read");
  const rows = (data ?? []) as Array<{ setting_key: string; setting_value: string | null }>;
  const value = (name: string) => rows.find((row) => row.setting_key === name)?.setting_value ?? "";
  return { url: value(names.url), model: value(names.model), key: unseal(value(names.key)) };
}

export const cleanAddress = (url: string) => url.trim().replace(/\/+$/, "");

export const isWebAddress = (url: string) => URL.canParse(url) && /^https?:$/.test(new URL(url).protocol);

/** What was entered in the app goes before the server's own settings. */
export async function getModel(place: ModelPlace): Promise<Model | null> {
  const { url, model, key } = await saved(place);
  if (place === "platform") return key ? { baseUrl: url || "https://api.openai.com/v1", apiKey: key, model: model || "gpt-4o-mini" } : null;
  const { LOCAL_AI_URL = "", LOCAL_AI_KEY = "", LOCAL_AI_MODEL = "" } = process.env;
  const baseUrl = url || LOCAL_AI_URL;
  if (!baseUrl) return null;
  // The server's key belongs to the server's address and goes nowhere else.
  const known = cleanAddress(baseUrl) === cleanAddress(LOCAL_AI_URL) ? LOCAL_AI_KEY : "";
  return { baseUrl, apiKey: key || known, model: model || LOCAL_AI_MODEL || "default" };
}

const OFF: Record<ModelPlace, string> = { local: "local_ai_off", platform: "platform_ai_off" };

/** Whether the assistant may use each shared model. One that is off keeps its settings. */
export async function modelsOn(): Promise<Record<ModelPlace, boolean>> {
  const { data } = await getDb().from("family_settings").select("setting_key, setting_value").in("setting_key", Object.values(OFF)).execute();
  const off = new Set(((data ?? []) as Array<{ setting_key: string; setting_value: string | null }>).filter((row) => row.setting_value === "true").map((row) => row.setting_key));
  return { local: !off.has(OFF.local), platform: !off.has(OFF.platform) };
}

export async function switchModel(place: ModelPlace, on: boolean): Promise<boolean> {
  const { error } = await getDb().from("family_settings").upsert({ setting_key: OFF[place], setting_value: on ? "false" : "true" }, { onConflict: "setting_key" }).execute();
  return !error;
}

/** Addresses the super admin entered; a family may use them with its own key, even on a private network. */
export async function operatorAddresses(): Promise<string[]> {
  const models = await Promise.all([getModel("local"), getModel("platform")]);
  return models.flatMap((model) => (model ? [model.baseUrl] : []));
}

export interface ModelView {
  baseUrl: string;
  model: string;
  /** The end of the key, never all of it; null without one. */
  keyHint: string | null;
  /** Entered in the app, so it can be removed there. */
  removable: boolean;
}
/** For the settings page. */
export async function viewModel(place: ModelPlace): Promise<ModelView> {
  const [model, stored] = await Promise.all([getModel(place), saved(place)]);
  return {
    baseUrl: model?.baseUrl ?? stored.url,
    model: model?.model ?? stored.model,
    keyHint: model?.apiKey ? keyHint(model.apiKey) : null,
    removable: Boolean(stored.key),
  };
}

export type SaveProblem = "bad_address" | "key_needed";

/** `apiKey`: a new key, null to remove it, undefined to keep it. */
export async function saveModel(place: ModelPlace, wanted: { baseUrl: string; model: string; apiKey?: string | null }): Promise<SaveProblem | null> {
  const baseUrl = cleanAddress(wanted.baseUrl);
  if (!isWebAddress(baseUrl)) return "bad_address";
  const [before, stored] = await Promise.all([getModel(place), saved(place)]);
  // A key must not follow to an address it was not given for.
  const keeps = wanted.apiKey === undefined && stored.key;
  if (keeps && cleanAddress(before?.baseUrl ?? stored.url) !== baseUrl) return "key_needed";

  const names = NAMES[place];
  const rows: Array<[string, string]> = [[names.url, baseUrl], [names.model, wanted.model.trim()]];
  if (wanted.apiKey !== undefined) rows.push([names.key, wanted.apiKey ? seal(wanted.apiKey.trim()) : ""]);
  // Together or not at all: a question asked in between must not take the old key to the new address.
  const updated_at = new Date();
  await prisma.$transaction(
    rows.map(([setting_key, setting_value]) =>
      prisma.familySettings.upsert({ where: { setting_key }, create: { setting_key, setting_value }, update: { setting_value, updated_at } }),
    ),
  );
  return null;
}
