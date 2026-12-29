"use client";

import { Check, Copy, Plugs, Trash } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { type Connection, LIVING } from "@/lib/assistant/connections";
import { customFetch } from "@/utils/api/fetch";

const CARD = "rounded-2xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-700 dark:bg-stone-800";

function CopyBox({ label, text }: { label: string; text: string }) {
  const t = useTranslations("connections");
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-stone-700 dark:text-stone-200">{label}</p>
        <button type="button" onClick={copy} aria-label={`${t("copy")}: ${label}`} className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-teal-700 dark:text-teal-300">
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {t(copied ? "copied" : "copy")}
        </button>
      </div>
      <pre className="whitespace-pre-wrap break-all rounded-lg bg-stone-100 p-3 text-sm text-stone-800 select-all dark:bg-stone-900 dark:text-stone-100">{text}</pre>
    </div>
  );
}

/** Keys with which outside AI apps read this family, and how to use one. Every request names the family shown. */
export default function AIConnections({ familyId, initial, address }: { familyId: string; initial: Connection[]; address: string }) {
  const t = useTranslations("connections");
  const format = useFormatter();
  const [keys, setKeys] = useState(initial);
  const [name, setName] = useState("");
  const [living, setLiving] = useState(false);
  const [made, setMade] = useState<{ id: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await customFetch("/api/v1/api-keys", { method: "POST", headers: { "Content-Type": "application/json", "x-family-id": familyId }, body: JSON.stringify({ name, living }) });
      const answer = (await response.json()) as { data: Connection; key: string; code?: string };
      if (!response.ok) setError(t(answer.code === "TOO_MANY" ? "tooMany" : "failed"));
      else {
        setKeys((before) => [answer.data, ...before]);
        setMade({ id: answer.data.id, key: answer.key });
        setName("");
        setLiving(false);
      }
    } catch {
      setError(t("failed"));
    }
    setBusy(false);
  };
  const remove = async (key: Connection) => {
    if (!confirm(t("removeConfirm", { name: key.name }))) return;
    setError("");
    const response = await customFetch(`/api/v1/api-keys/${key.id}`, { method: "DELETE", headers: { "x-family-id": familyId } }).catch(() => null);
    if (!response?.ok) return setError(t("failed"));
    setKeys((before) => before.filter(({ id }) => id !== key.id));
    if (made?.id === key.id) setMade(null);
  };

  return (
    <>
      <form onSubmit={create} className={`${CARD} space-y-4`}>
        <h2 className="font-semibold text-stone-800 dark:text-stone-100">{t("new")}</h2>
        <label className="block text-sm font-medium text-stone-700 dark:text-stone-200">
          {t("name")}
          <input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder={t("nameExample")} className="input-base mt-1.5 w-full" />
        </label>
        <label className="flex items-start gap-3 text-sm text-stone-700 dark:text-stone-200">
          <input type="checkbox" checked={living} onChange={(event) => setLiving(event.target.checked)} className="mt-0.5 size-5 shrink-0 accent-teal-600" />
          <span>
            {t("living")}
            <span className="block text-stone-600 dark:text-stone-300">{t("livingHelp")}</span>
          </span>
        </label>
        <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50">
          <Plugs weight="duotone" className="size-5" /> {t("create")}
        </button>
        {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
      </form>

      {made && (
        <section aria-labelledby="made" className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-900/20">
          <h2 id="made" className="font-semibold text-amber-900 dark:text-amber-200">{t("madeTitle")}</h2>
          <p className="text-sm text-amber-900 dark:text-amber-200">{t("madeHelp")}</p>
          <CopyBox label={t("address")} text={address} />
          <CopyBox label={t("key")} text={made.key} />
          <CopyBox label={t("claudeCode")} text={`claude mcp add --transport http gia-pha ${address} --header "Authorization: Bearer ${made.key}"`} />
          <CopyBox label={t("config")} text={JSON.stringify({ mcpServers: { "gia-pha": { type: "http", url: address, headers: { Authorization: `Bearer ${made.key}` } } } }, null, 2)} />
        </section>
      )}

      <section aria-labelledby="keys" className="space-y-3">
        <h2 id="keys" className="font-semibold text-stone-800 dark:text-stone-100">{t("list")}</h2>
        {!keys.length && <p className="text-stone-600 dark:text-stone-300">{t("none")}</p>}
        <ul className="space-y-3">
          {keys.map((key) => (
            <li key={key.id} className={`${CARD} flex items-start justify-between gap-3`}>
              <div className="min-w-0">
                <p className="font-medium break-words text-stone-900 dark:text-stone-100">{key.name || key.key_prefix}</p>
                <p className="text-sm text-stone-600 dark:text-stone-300">
                  {t(key.permissions.includes(LIVING) ? "readsAll" : "readsDeceased")}
                  {!key.is_active && ` · ${t("off")}`}
                </p>
                <p className="text-sm text-stone-600 dark:text-stone-300">
                  {key.last_used_at ? t("used", { when: format.dateTime(new Date(key.last_used_at), { dateStyle: "short", timeStyle: "short" }) }) : t("neverUsed")}
                </p>
              </div>
              <button type="button" onClick={() => remove(key)} aria-label={t("removeNamed", { name: key.name })} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-900/30">
                <Trash weight="duotone" className="size-5" /> {t("remove")}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-stone-600 dark:text-stone-300">{t("which")}</p>
    </>
  );
}
