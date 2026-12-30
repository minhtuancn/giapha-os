"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { updateMyProfile } from "@/app/actions/account";

export default function ProfileForm({ email, name: initialName, phone: initialPhone }: { email: string; name: string; phone: string }) {
  const t = useTranslations("account");
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [result, setResult] = useState<{ error?: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const save = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const answer = await updateMyProfile({ full_name: name, phone_number: phone }).catch(() => ({ error: t("failed") }));
      setResult(answer);
      if (!answer.error) router.refresh();
    });
  };
  const label = "mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100";
  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      <label>
        <span className={label}>{t("name")}</span>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} autoComplete="name" className="input-base min-h-11 w-full text-base" />
      </label>
      <label>
        <span className={label}>{t("phone")}</span>
        <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} autoComplete="tel" className="input-base min-h-11 w-full text-base" />
      </label>
      <p className="text-base break-words text-stone-600 sm:col-span-2 dark:text-stone-300">{t("emailIs", { email })}</p>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="btn-primary min-h-11 disabled:opacity-60">
          {t("save")}
        </button>
        {result && (
          <p role={result.error ? "alert" : "status"} className={`text-base ${result.error ? "text-rose-700 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`}>
            {result.error ?? t("saved")}
          </p>
        )}
      </div>
    </form>
  );
}
