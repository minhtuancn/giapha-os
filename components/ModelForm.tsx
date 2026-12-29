"use client";

import { ArrowSquareOut, CheckCircle, CircleNotch, FloppyDisk, TestTube, Trash, XCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, useState } from "react";
import type { ModelView } from "@/lib/assistant/platform";
import type { Tested } from "@/lib/assistant/providers";

const SERVICES = [
  { id: "openai", url: "https://api.openai.com/v1", example: "gpt-4o-mini", keys: "https://platform.openai.com/api-keys" },
  { id: "anthropic", url: "https://api.anthropic.com/v1", example: "claude-haiku-5-5", keys: "https://console.anthropic.com/" },
  { id: "openrouter", url: "https://openrouter.ai/api/v1", example: "openai/gpt-4o-mini", keys: "https://openrouter.ai/settings/keys" },
  { id: "custom", url: "", example: "", keys: "" },
] as const;

export const CARD = "space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-700 dark:bg-stone-800";
export const LABEL = "block text-sm font-medium text-stone-700 dark:text-stone-200";
export const MAIN = "inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50";
export const SIDE = "inline-flex min-h-11 items-center gap-2 rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-600 dark:text-stone-200 dark:hover:bg-stone-700";

export interface Told {
  good: boolean;
  text: string;
}
export function Message({ told }: { told: Told | null }) {
  const Icon = told?.good ? CheckCircle : XCircle;
  return (
    <p role="status" className={told ? `flex items-start gap-2 text-sm ${told.good ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}` : "sr-only"}>
      {told && <Icon weight="duotone" className="mt-0.5 size-4 shrink-0" />}
      {told?.text}
    </p>
  );
}

export interface ModelInput {
  baseUrl: string;
  model: string;
  /** Undefined keeps the saved key, null forgets it. */
  apiKey?: string | null;
  provider: string;
  enabled: boolean;
}
const PROBLEMS = ["bad_address", "key_needed", "no_key", "no_model"] as const;
type Problem = (typeof PROBLEMS)[number];
export const problemOf = (code: unknown): Problem | null => PROBLEMS.find((known) => known === code) ?? null;

interface Props {
  /** Also names the parts of the form. */
  id: string;
  title: string;
  children: ReactNode;
  initial: ModelView & { enabled?: boolean };
  /** Offers well-known services besides an address of one's own. */
  services?: boolean;
  /** Null when it could not be saved. */
  onSave: (input: ModelInput) => Promise<(ModelView & { enabled?: boolean }) | Problem | null>;
  onTest: () => Promise<Tested | null>;
}

/** Address, name and key of one model. A saved key is never sent back here, only its end. */
export default function ModelForm({ id, title, children, initial, services = false, onSave, onTest }: Props) {
  const t = useTranslations("admin.platformAi");
  const [view, setView] = useState(initial);
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl || (services ? SERVICES[0].url : ""));
  const [model, setModel] = useState(initial.model);
  const [apiKey, setApiKey] = useState("");
  const [enabled, setEnabled] = useState(initial.enabled ?? true);
  const [busy, setBusy] = useState<"save" | "test" | "remove" | null>(null);
  const [told, setTold] = useState<Told | null>(null);
  const [service, setService] = useState<string>(() => SERVICES.find(({ url }) => url === baseUrl)?.id ?? "custom");
  const [models, setModels] = useState<string[]>([]);
  const chosen = SERVICES.find((entry) => entry.id === service)!;

  const act = async (kind: NonNullable<typeof busy>, work: () => Promise<Told>) => {
    setBusy(kind);
    setTold(null);
    setTold(await work().catch(() => ({ good: false, text: t("saveFailed") })));
    setBusy(null);
  };
  const save = (key: string | null | undefined, done: string) => async (): Promise<Told> => {
    const now = await onSave({ baseUrl, model: model.trim() || (services ? chosen.example : ""), apiKey: key, provider: service, enabled });
    if (!now) return { good: false, text: t("saveFailed") };
    if (typeof now === "string") return { good: false, text: t(`problem_${now}`) };
    setView(now);
    setModel(now.model);
    setApiKey("");
    if (key === null) {
      const url = now.baseUrl || (services ? SERVICES[0].url : "");
      setBaseUrl(url);
      setService(SERVICES.find((entry) => entry.url === url)?.id ?? "custom");
    }
    return { good: true, text: done };
  };
  const test = async (): Promise<Told> => {
    const tested = await onTest();
    if (!tested) return { good: false, text: t("testFailed") };
    setModels(tested.models ?? []);
    return { good: tested.result === "ok", text: t(`test_${tested.result}`, { seconds: tested.seconds ?? 0, status: tested.status ?? 0 }) };
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void act("save", save(apiKey.trim() || undefined, t("saveSuccess")));
  };

  return (
    <form onSubmit={onSubmit} className={CARD} aria-labelledby={`ai-${id}`}>
      <div>
        <h2 id={`ai-${id}`} className="font-semibold text-stone-800 dark:text-stone-100">{title}</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{children}</p>
      </div>
      {services && (
        <label className={LABEL}>
          {t("provider")}
          <select
            value={service}
            onChange={(event) => {
              setService(event.target.value);
              setBaseUrl(SERVICES.find((entry) => entry.id === event.target.value)!.url);
              setModel("");
            }}
            className="input-base mt-1.5 w-full"
          >
            {SERVICES.map((entry) => <option key={entry.id} value={entry.id}>{t(`providers.${entry.id}`)}</option>)}
          </select>
        </label>
      )}
      {(!services || service === "custom") && (
        <label className={LABEL}>
          {t("baseUrl")}
          <input type="url" required value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder="http://10.0.0.5:8092/v1" className="input-base mt-1.5 w-full" />
        </label>
      )}
      <label className={LABEL}>
        {t("model")}
        <input value={model} onChange={(event) => setModel(event.target.value)} placeholder={services ? chosen.example : "qwen3.5-9b"} className="input-base mt-1.5 w-full" />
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
          {services && chosen.keys && (
            <a href={chosen.keys} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 text-teal-700 underline dark:text-teal-300">
              {t("getKey")} <ArrowSquareOut weight="duotone" className="size-4" />
            </a>
          )}
        </p>
      </div>
      {initial.enabled !== undefined && (
        <label className="flex min-h-11 items-center gap-3 text-sm text-stone-700 dark:text-stone-200">
          <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} className="size-5 accent-teal-600" />
          {t("enabled")}
        </label>
      )}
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

