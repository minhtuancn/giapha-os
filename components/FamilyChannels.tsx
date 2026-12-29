"use client";

import { Bell, CheckCircle, CircleNotch, FloppyDisk, PaperPlaneTilt, Trash, XCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { saveFamilyChannel, testFamilyChannel } from "@/app/dashboard/settings/actions";
import type { ChannelName, ChannelsView } from "@/lib/notifications/channels";

const LABEL = "block text-sm font-medium text-stone-700 dark:text-stone-200";
const NOTE = "text-sm text-stone-600 dark:text-stone-300";
const MAIN = "inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50";
const SIDE = "inline-flex min-h-11 items-center gap-2 rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-600 dark:text-stone-200 dark:hover:bg-stone-700";

/** One group. Its token or address is never sent back here, only the end of it. */
function Channel({ name, initial }: { name: ChannelName; initial: ChannelsView }) {
  const t = useTranslations("notifications.channels");
  const [view, setView] = useState(initial);
  const [enabled, setEnabled] = useState(initial[name].enabled);
  const [secret, setSecret] = useState("");
  const [chatId, setChatId] = useState(initial.telegram.chatId);
  const [busy, setBusy] = useState<"save" | "test" | "remove" | null>(null);
  const [told, setTold] = useState<{ good: boolean; text: string } | null>(null);
  const { hint } = view[name];

  const act = async (kind: NonNullable<typeof busy>, work: () => Promise<NonNullable<typeof told>>) => {
    setBusy(kind);
    setTold(null);
    setTold(await work().catch(() => ({ good: false, text: t("failed") })));
    setBusy(null);
  };
  const save = (input: Parameters<typeof saveFamilyChannel>[1], done: string) => async () => {
    const result = await saveFamilyChannel(name, input);
    if ("problem" in result) return { good: false, text: t(result.problem) };
    setView(result.view);
    setEnabled(result.view[name].enabled);
    setChatId(result.view.telegram.chatId);
    setSecret("");
    return { good: true, text: done };
  };
  const test = async () => {
    const { ok, error } = await testFamilyChannel(name);
    return { good: ok, text: ok ? t("sent") : error ? t("notSent", { reason: error }) : t("notSet") };
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void act("save", save({ enabled, chatId, secret: secret.trim() || undefined }, t("done")));
  };

  return (
    <form onSubmit={onSubmit} aria-labelledby={`channel-${name}`} className="space-y-4 p-6">
      <div>
        <h3 id={`channel-${name}`} className="font-medium text-stone-800 dark:text-stone-100">{t(name)}</h3>
        <p className={`mt-1 ${NOTE}`}>{t(`${name}Help`)}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={name === "zalo" ? "sm:col-span-2" : undefined}>
          <label className={LABEL}>
            {t(`${name}Secret`)}
            <input
              type="password"
              autoComplete="new-password"
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
              placeholder={hint ? t("keep") : name === "zalo" ? "https://" : "123456789:AAF..."}
              className="input-base mt-1.5 w-full"
            />
          </label>
          {hint && <p className={`mt-1 ${NOTE}`}>{t("saved", { end: hint })}</p>}
        </div>
        {name === "telegram" && (
          <label className={LABEL}>
            {t("chatId")}
            <input value={chatId} onChange={(event) => setChatId(event.target.value)} placeholder="-1001234567890" className="input-base mt-1.5 w-full" />
          </label>
        )}
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm text-stone-700 dark:text-stone-200">
        <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} className="size-5 accent-teal-600" />
        {t("enabled")}
      </label>
      <p role="status" className={told ? `flex items-start gap-2 text-sm ${told.good ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}` : "sr-only"}>
        {told && (told.good ? <CheckCircle weight="duotone" className="mt-0.5 size-4 shrink-0" /> : <XCircle weight="duotone" className="mt-0.5 size-4 shrink-0" />)}
        {told?.text}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy !== null} className={MAIN}>
          {busy === "save" ? <CircleNotch className="size-4 animate-spin" /> : <FloppyDisk weight="duotone" className="size-4" />} {t("save")}
        </button>
        <button type="button" disabled={busy !== null} onClick={() => act("test", test)} className={SIDE}>
          {busy === "test" ? <CircleNotch className="size-4 animate-spin" /> : <PaperPlaneTilt weight="duotone" className="size-4" />} {t("test")}
        </button>
        {hint && (
          <button type="button" disabled={busy !== null} onClick={() => confirm(t("removeConfirm")) && act("remove", save({ enabled: false, chatId: "", secret: null }, t("removed")))} className={SIDE}>
            <Trash weight="duotone" className="size-4" /> {t("remove")}
          </button>
        )}
      </div>
    </form>
  );
}

export default function FamilyChannels({ initial }: { initial: ChannelsView }) {
  const t = useTranslations("notifications.channels");
  return (
    <section aria-labelledby="channels" className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm dark:border-stone-700 dark:bg-stone-800">
      <div className="flex items-center gap-3 border-b border-stone-100 px-6 py-4 dark:border-stone-700">
        <div className="rounded-xl border border-teal-100 bg-teal-50 p-2 text-teal-600 dark:border-teal-800 dark:bg-teal-900/30 dark:text-teal-400">
          <Bell weight="duotone" className="size-5" />
        </div>
        <div>
          <h2 id="channels" className="font-semibold text-stone-800 dark:text-stone-100">{t("title")}</h2>
          <p className={NOTE}>{t("description")}</p>
        </div>
      </div>
      <Channel name="telegram" initial={initial} />
      <hr className="border-stone-100 dark:border-stone-700" />
      <Channel name="zalo" initial={initial} />
    </section>
  );
}
