"use client";

import { CircleNotch, FloppyDisk } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import type { ModelPlace, ModelView } from "@/lib/assistant/platform";
import type { Tested } from "@/lib/assistant/providers";
import type { PlanTier } from "@/lib/plan/limits";
import { customFetch } from "@/utils/api/fetch";
import ModelForm, { CARD, LABEL, MAIN, Message, type ModelInput, problemOf, type Told } from "./ModelForm";

const post = async (path: string, body: object) => {
  const response = await customFetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: response.ok, data: (await response.json().catch(() => ({}))) as Record<string, unknown> };
};
const save = (place: ModelPlace) => async ({ baseUrl, model, apiKey }: ModelInput) => {
  const { ok, data } = await post("/api/admin/platform-ai", { [place]: { baseUrl, model, ...(apiKey !== undefined && { apiKey }) } });
  return ok ? (data[place] as ModelView) : problemOf(data.error);
};
const test = (place: ModelPlace) => async () => {
  const { ok, data } = await post("/api/admin/platform-ai/test", { place });
  return ok ? (data as unknown as Tested) : null;
};

/** Turns a shared model on or off at once, without touching its address or key. */
function Switch({ place, initial }: { place: ModelPlace; initial: boolean }) {
  const t = useTranslations("admin.platformAi");
  const [on, setOn] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const change = async (wanted: boolean) => {
    setSaving(true);
    setOn(wanted);
    const { ok } = await post("/api/admin/platform-ai", { on: { [place]: wanted } }).catch(() => ({ ok: false }));
    setFailed(!ok);
    if (!ok) setOn(!wanted);
    setSaving(false);
  };
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base font-medium text-stone-900 dark:text-stone-100">
        <input type="checkbox" checked={on} disabled={saving} onChange={(event) => void change(event.target.checked)} className="size-5 accent-teal-700" />
        {t("on")}
      </label>
      <p className="text-sm text-stone-600 dark:text-stone-300">{t("onHint")}</p>
      {failed && <Message told={{ good: false, text: t("saveFailed") }} />}
    </div>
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

export default function PlatformAIForm({ local, platform, limits, on }: { local: ModelView; platform: ModelView; limits: Record<PlanTier, number>; on: Record<ModelPlace, boolean> }) {
  const t = useTranslations("admin.platformAi");
  return (
    <>
      <ModelForm id="local" title={t("localTitle")} initial={local} onSave={save("local")} onTest={test("local")}>{t("localHelp")}<Switch place="local" initial={on.local} /></ModelForm>
      <ModelForm id="platform" title={t("platformTitle")} initial={platform} services onSave={save("platform")} onTest={test("platform")}>{t("platformHelp")}<Switch place="platform" initial={on.platform} /></ModelForm>
      <LimitsCard initial={limits} />
    </>
  );
}
