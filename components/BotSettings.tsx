"use client";

import { CheckCircle, CircleNotch, FloppyDisk, Info, PlugsConnected, WifiSlash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { disconnectBranchBot, saveBranchBot } from "@/app/dashboard/settings/branches/[id]/bot/actions";
import type { BotView } from "@/lib/bot/settings";
import { CARD, LABEL, MAIN, Message, SIDE, type Told } from "./ModelForm";

const NOTE = "mt-1 text-sm text-stone-600 dark:text-stone-300";
const COMMANDS = [["/lichgio", "deathAnniversaries"], ["/sukien", "events"], ["/giapha An", "search"], ["/hoi …", "ask"], ["/id", "id"]] as const;

/** The Telegram bot of one branch. Its token is never sent back here, only the end of it. */
export default function BotSettings({ branchId, initial }: { branchId: string; initial: BotView }) {
  const t = useTranslations("admin.bot");
  const [view, setView] = useState(initial);
  const [token, setToken] = useState("");
  const [chatId, setChatId] = useState(initial.chatId);
  const [aiEnabled, setAiEnabled] = useState(initial.aiEnabled);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [busy, setBusy] = useState<"save" | "disconnect" | null>(null);
  const [told, setTold] = useState<Told | null>(null);

  const act = async (kind: NonNullable<typeof busy>, work: () => Promise<Told>) => {
    setBusy(kind);
    setTold(null);
    setTold(await work().catch(() => ({ good: false, text: t("problem.failed") })));
    setBusy(null);
  };
  const save = async (): Promise<Told> => {
    const result = await saveBranchBot(branchId, { token: token.trim() || undefined, chatId, aiEnabled, prompt });
    if ("problem" in result) return { good: false, text: t(`problem.${result.problem}`) };
    setView(result.view);
    setToken("");
    return { good: true, text: t(result.view.chatId ? "saved" : "savedNoChat") };
  };
  const disconnect = async (): Promise<Told> => {
    setView((await disconnectBranchBot(branchId)).view);
    return { good: true, text: t("disconnected") };
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void act("save", save);
  };

  return (
    <>
      <p className="inline-flex items-center gap-2 text-sm font-medium text-stone-700 dark:text-stone-200">
        {view.connected ? <CheckCircle weight="duotone" className="size-5 text-emerald-600 dark:text-emerald-400" /> : <WifiSlash weight="duotone" className="size-5" />}
        {view.connected ? t("connected", { username: view.username ?? "?" }) : t("notConnected")}
      </p>

      <section aria-labelledby="bot-steps" className="space-y-3 rounded-xl border border-teal-100 bg-teal-50 p-5 dark:border-teal-800 dark:bg-teal-900/20">
        <h2 id="bot-steps" className="flex items-center gap-2 font-semibold text-teal-900 dark:text-teal-100">
          <Info weight="duotone" className="size-5" /> {t("stepsTitle")}
        </h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-teal-900 dark:text-teal-100">
          <li>
            {t.rich("step1", { bot: (words) => <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className="font-medium underline">{words}</a> })}
          </li>
          <li>{t("step2")}</li>
          <li>{t("step3")}</li>
          <li>{t("step4")}</li>
        </ol>
      </section>

      <form onSubmit={onSubmit} className={CARD}>
        <div>
          <label className={LABEL}>
            {t("token")}
            <input type="password" autoComplete="new-password" value={token} onChange={(event) => setToken(event.target.value)} placeholder={view.hint ? t("tokenKept") : "123456789:AAF..."} className="input-base mt-1.5 w-full" />
          </label>
          <p className={NOTE}>{view.hint ? t("tokenSaved", { end: view.hint }) : t("tokenHelp")}</p>
        </div>
        <div>
          <label className={LABEL}>
            {t("chatId")}
            <input value={chatId} onChange={(event) => setChatId(event.target.value)} placeholder="-1001234567890" className="input-base mt-1.5 w-full" />
          </label>
          <p className={NOTE}>{t("chatIdHelp")}</p>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm text-stone-700 dark:text-stone-200">
          <input type="checkbox" checked={aiEnabled} onChange={(event) => setAiEnabled(event.target.checked)} className="size-5 accent-teal-600" />
          {t("ai")}
        </label>
        {aiEnabled && (
          <div>
            <label className={LABEL}>
              {t("prompt")}
              <textarea rows={3} maxLength={2000} value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={t("promptExample")} className="input-base mt-1.5 w-full" />
            </label>
            <p className={NOTE}>
              {t.rich("aiHelp", { settings: (words) => <Link href="/dashboard/settings/ai-chat" className="text-teal-700 underline dark:text-teal-300">{words}</Link> })}
            </p>
          </div>
        )}
        <Message told={told} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy !== null} className={MAIN}>
            {busy === "save" ? <CircleNotch className="size-4 animate-spin" /> : view.connected ? <FloppyDisk weight="duotone" className="size-4" /> : <PlugsConnected weight="duotone" className="size-4" />} {t(view.connected ? "save" : "connect")}
          </button>
          {view.hint && (
            <button type="button" disabled={busy !== null} onClick={() => confirm(t("disconnectConfirm")) && act("disconnect", disconnect)} className={SIDE}>
              <WifiSlash weight="duotone" className="size-4" /> {t("disconnect")}
            </button>
          )}
        </div>
      </form>

      <section aria-labelledby="bot-commands" className={CARD}>
        <h2 id="bot-commands" className="font-semibold text-stone-800 dark:text-stone-100">{t("commands.title")}</h2>
        <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2 text-sm">
          {COMMANDS.map(([command, key]) => (
            <div key={command} className="contents">
              <dt><code className="text-teal-800 dark:text-teal-300">{command}</code></dt>
              <dd className="text-stone-600 dark:text-stone-300">{t(`commands.${key}`)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
