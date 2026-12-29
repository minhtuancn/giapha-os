"use client";

import { ArrowSquareOut, CheckCircle, CircleNotch, FloppyDisk, TestTube, Trash, XCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, useState } from "react";
import type { ModelPlace, ModelView } from "@/lib/assistant/platform";
import type { PlanTier } from "@/lib/plan/limits";
import { customFetch } from "@/utils/api/fetch";

const SERVICES = [
  { id: "openai", url: "https://api.openai.com/v1", example: "gpt-4o-mini", keys: "https://platform.openai.com/api-keys" },
  { id: "anthropic", url: "https://api.anthropic.com/v1", example: "claude-haiku-5-5", keys: "https://console.anthropic.com/" },
  { id: "openrouter", url: "https://openrouter.ai/api/v1", example: "openai/gpt-4o-mini", keys: "https://openrouter.ai/settings/keys" },
  { id: "custom", url: "", example: "", keys: "" },
] as const;

const CARD = "space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-700 dark:bg-stone-800";
const LABEL = "block text-sm font-medium text-stone-700 dark:text-stone-200";
const MAIN = "inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50";
const SIDE = "inline-flex min-h-11 items-center gap-2 rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-600 dark:text-stone-200 dark:hover:bg-stone-700";

interface Told {
  good: boolean;
  text: string;
}
function Message({ told }: { told: Told | null }) {
  const Icon = told?.good ? CheckCircle : XCircle;
  return (
    <p role="status" className={told ? `flex items-start gap-2 text-sm ${told.good ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}` : "sr-only"}>
      {told && <Icon weight="duotone" className="mt-0.5 size-4 shrink-0" />}
      {told?.text}
    </p>
  );
}

const post = async (path: string, body: object) => {
  const response = await customFetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: response.ok, data: (await response.json().catch(() => ({}))) as Record<string, unknown> };
};

/** Address, model and key of one place. A saved key is never sent back here, only its end. */
function ModelCard({ place, initial, children }: { place: ModelPlace; initial: ModelView; children: ReactNode }) {
  const t = useTranslations("admin.platformAi");
  const [view, setView] = useState(initial);
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl || (place === "platform" ? SERVICES[0].url : ""));
  const [model, setModel] = useState(initial.model);
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState<"save" | "test" | "remove" | null>(null);
  const [told, setTold] = useState<Told | null>(null);
  const [service, setService] = useState<string>(() => SERVICES.find(({ url }) => url === baseUrl)?.id ?? "custom");
  const [models, setModels] = useState<string[]>([]);
  const chosen = SERVICES.find(({ id }) => id === service)!;

  const act = async (kind: NonNullable<typeof busy>, work: () => Promise<Told>) => {
    setBusy(kind);
    setTold(null);
    setTold(await work().catch(() => ({ good: false, text: t("saveFailed") })));
    setBusy(null);
  };
  const save = (key: string | null | undefined, done: string) => async (): Promise<Told> => {
    const { ok, data } = await post("/api/admin/platform-ai", { [place]: { baseUrl, model: model || (place === "platform" ? chosen.example : ""), ...(key !== undefined && { apiKey: key }) } });
    if (!ok) return { good: false, text: data.error === "bad_address" ? t("badAddress") : data.error === "key_needed" ? t("keyNeeded") : t("saveFailed") };
    const now = data[place] as ModelView;
    setView(now);
    setModel(now.model);
    setApiKey("");
    return { good: true, text: done };
  };
  const test = async (): Promise<Told> => {
    const { ok, data } = await post("/api/admin/platform-ai/test", { place });
    if (!ok) return { good: false, text: t("saveFailed") };
    setModels((data.models as string[] | undefined) ?? []);
    if (data.result === "ok") return { good: true, text: t("test_ok", { seconds: Number(data.seconds) }) };
    return { good: false, text: t(`test_${data.result as "not_set" | "unreachable" | "too_slow" | "bad_answer" | "wrong_key" | "refused"}`, { status: Number(data.status ?? 0) }) };
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void act("save", save(apiKey.trim() || undefined, t("saveSuccess")));
  };

  return (
    <form onSubmit={onSubmit} className={CARD} aria-labelledby={`ai-${place}`}>
      <div>
        <h2 id={`ai-${place}`} className="font-semibold text-stone-800 dark:text-stone-100">{t(`${place}Title`)}</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{children}</p>
      </div>
      {place === "platform" && (
        <label className={LABEL}>
          {t("provider")}
          <select
            value={service}
            onChange={(event) => {
              setService(event.target.value);
              setBaseUrl(SERVICES.find(({ id }) => id === event.target.value)!.url);
              setModel("");
            }}
            className="input-base mt-1.5 w-full"
          >
            {SERVICES.map(({ id }) => <option key={id} value={id}>{t(`providers.${id}`)}</option>)}
          </select>
        </label>
      )}
      {(place === "local" || service === "custom") && (
        <label className={LABEL}>
          {t("baseUrl")}
          <input type="url" required value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder="http://10.0.0.5:8092/v1" className="input-base mt-1.5 w-full" />
        </label>
      )}
      <label className={LABEL}>
        {t("model")}
        <input value={model} onChange={(event) => setModel(event.target.value)} placeholder={place === "platform" ? chosen.example : "qwen3.5-9b"} className="input-base mt-1.5 w-full" />
      </label>
      {models.length > 0 && (
        <label className={LABEL}>
          {t("chooseModel", { count: models.length })}
          <select value={models.includes(model) ? model : ""} onChange={(event) => setModel(event.target.value)} className="input-base mt-1.5 w-full">
            <option value="" disabled>{t("chooseModelHint")}</option>
            {models.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
      )}
      <div>
        <label className={LABEL}>
          {t("apiKey")}
          <input
            type="password"
            autoComplete="new-password"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={view.keyHint ? t("keyKept") : t("keyEmpty")}
            className="input-base mt-1.5 w-full"
          />
        </label>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          {view.keyHint ? t("keySet", { end: view.keyHint }) : t("keyMissing")}
          {place === "platform" && chosen.keys && (
            <a href={chosen.keys} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 text-teal-700 underline dark:text-teal-300">
              {t("getKey")} <ArrowSquareOut weight="duotone" className="size-4" />
            </a>
          )}
        </p>
      </div>
      <Message told={told} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy !== null} className={MAIN}>
          {busy === "save" ? <CircleNotch className="size-4 animate-spin" /> : <FloppyDisk weight="duotone" className="size-4" />} {t("saveSettings")}
        </button>
        <button type="button" disabled={busy !== null} onClick={() => act("test", test)} className={SIDE}>
          {busy === "test" ? <CircleNotch className="size-4 animate-spin" /> : <TestTube weight="duotone" className="size-4" />} {t("test")}
        </button>
        {view.removable && (
          <button type="button" disabled={busy !== null} onClick={() => confirm(t("removeConfirm")) && act("remove", save(null, t("removed")))} className={SIDE}>
            <Trash weight="duotone" className="size-4" /> {t("removeKey")}
          </button>
        )}
      </div>
    </form>
  );
}

function LimitsCard({ initial }: { initial: Record<PlanTier, number> }) {
  const t = useTranslations("admin.platformAi");
  const [limits, setLimits] = useState({ free: String(initial.free), pro: String(initial.pro) });
  const [saving, setSaving] = useState(false);
  const [told, setTold] = useState<Told | null>(null);
  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const { ok } = await post("/api/admin/platform-ai", { limits }).catch(() => ({ ok: false }));
    setTold({ good: ok, text: t(ok ? "saveSuccess" : "saveFailed") });
    setSaving(false);
  };
  return (
    <form onSubmit={onSubmit} className={CARD} aria-labelledby="ai-limits">
      <h2 id="ai-limits" className="font-semibold text-stone-800 dark:text-stone-100">{t("limits")}</h2>
      <div className="grid grid-cols-2 gap-3">
        {(["free", "pro"] as const).map((tier) => (
          <label key={tier} className={LABEL}>
            {t(`limit_${tier}`)}
            <input type="number" min={0} max={9999999} value={limits[tier]} onChange={(event) => setLimits((before) => ({ ...before, [tier]: event.target.value }))} className="input-base mt-1.5 w-full" />
          </label>
        ))}
      </div>
      <Message told={told} />
      <button type="submit" disabled={saving} className={MAIN}>
        {saving ? <CircleNotch className="size-4 animate-spin" /> : <FloppyDisk weight="duotone" className="size-4" />} {t("saveSettings")}
      </button>
    </form>
  );
}

export default function PlatformAIForm({ local, platform, limits }: { local: ModelView; platform: ModelView; limits: Record<PlanTier, number> }) {
  const t = useTranslations("admin.platformAi");
  return (
    <>
      <ModelCard place="local" initial={local}>{t("localHelp")}</ModelCard>
      <ModelCard place="platform" initial={platform}>{t("platformHelp")}</ModelCard>
      <LimitsCard initial={limits} />
    </>
  );
}
