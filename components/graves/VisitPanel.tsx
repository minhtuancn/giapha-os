"use client";

import { ChatCircleText, Coffee, Flame, FlowerLotus, type Icon, OrangeSlice, Fire, Trash } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useId, useState, useTransition } from "react";
import { payRespects, removeTribute } from "@/app/actions/graves";
import { useDates } from "@/components/DisplayProvider";
import { useLoad } from "@/hooks/useLoad";
import { FLOWERS, type Flower, type Gift, GIFTS, isFlower, isGift, OCCASIONS, type Occasion, type Respects, WORDS_EACH } from "@/lib/graves/visit";
import { sentence } from "@/utils/plain";
import { customFetch } from "@/utils/api/fetch";

export interface Tribute {
  id: string;
  kind: string;
  offering: string;
  name: string;
  message: string;
  created_at: string;
}

export const GIFT_ICONS: Record<Gift, Icon> = { incense: Flame, candle: Fire, flower: FlowerLotus, fruit: OrangeSlice, tea: Coffee, condolence: ChatCircleText };
const SHOWN = 10;

interface PanelProps {
  /** What the visitor calls the deceased, or their name. */
  who: string;
  occasion: Occasion;
  tributes: Tribute[];
  /** Asks for a name: the visitor has no account here. */
  guest?: boolean;
  send: (respects: Respects, name: string) => Promise<boolean>;
  remove?: (id: string) => Promise<boolean>;
}

/** Incense, flowers and words at a grave; words are suggested for the occasion and may be changed. */
function VisitPanel({ who, occasion: usual, tributes, guest = false, send, remove }: PanelProps) {
  const t = useTranslations("visit");
  const tWords = useTranslations("visitWords");
  const show = useDates();
  const id = useId();
  const [open, setOpen] = useState<"flower" | "condolence" | null>(null);
  const [occasion, setOccasion] = useState(usual);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [all, setAll] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const give = (respects: Respects) =>
    startTransition(async () => {
      const ok = await send(respects, name.trim()).catch(() => false);
      setSaid({ ok, text: ok ? t(`done.${respects.kind}`, { who }) : t("failed") });
      if (!ok) return;
      setOpen(null);
      setMessage("");
    });
  const takeAway = (tribute: Tribute) => {
    if (!remove || !confirm(t("confirmRemove"))) return;
    startTransition(async () => {
      if (!(await remove(tribute.id).catch(() => false))) setSaid({ ok: false, text: t("failed") });
    });
  };
  const chip = (active: boolean) => `${active ? "btn-primary" : "btn"} min-h-11 gap-2 disabled:opacity-60`;

  return (
    <div className="space-y-4">
      {guest && (
        <div>
          <label htmlFor={id} className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">
            {t("yourName")}
          </label>
          <input id={id} value={name} maxLength={80} autoComplete="name" onChange={(event) => setName(event.target.value)} placeholder={t("guest")} className="input-base min-h-11 w-full text-base sm:max-w-sm" />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {GIFTS.map((gift) => {
          const Symbol = GIFT_ICONS[gift];
          const asks = gift === "flower" || gift === "condolence" ? gift : null;
          return (
            <button
              key={gift}
              type="button"
              disabled={pending}
              aria-expanded={asks ? open === asks : undefined}
              onClick={() => (asks ? setOpen(open === asks ? null : asks) : give({ kind: gift, offering: "", message: "" }))}
              className={chip(gift === "incense" || (asks !== null && open === asks))}
            >
              <Symbol weight="duotone" className="size-5" aria-hidden="true" />
              {t(`gifts.${gift}`)}
            </button>
          );
        })}
      </div>
      {open === "flower" && (
        <div role="group" aria-label={t("whichFlower")} className="flex flex-wrap gap-2 rounded-2xl bg-stone-100 p-3 dark:bg-stone-800">
          {(Object.keys(FLOWERS) as Flower[]).map((flower) => (
            <button key={flower} type="button" disabled={pending} onClick={() => give({ kind: "flower", offering: flower, message: "" })} className="btn min-h-11 gap-2 disabled:opacity-60">
              <span className="size-4 rounded-full border border-stone-400" style={{ backgroundColor: FLOWERS[flower] }} aria-hidden="true" />
              {t(`flowers.${flower}`)}
            </button>
          ))}
        </div>
      )}
      {open === "condolence" && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            give({ kind: "condolence", offering: "", message });
          }}
          className="space-y-3 rounded-2xl bg-stone-100 p-3 sm:p-4 dark:bg-stone-800"
        >
          <label className="block">
            <span className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">{t("occasion")}</span>
            <select value={occasion} onChange={(event) => setOccasion(event.target.value as Occasion)} className="input-base min-h-11 w-full text-base sm:max-w-sm">
              {OCCASIONS.map((one) => (
                <option key={one} value={one}>
                  {t(`occasions.${one}`)}
                </option>
              ))}
            </select>
          </label>
          <ul aria-label={t("suggestions")} className="space-y-2">
            {Array.from({ length: WORDS_EACH }, (_, index) => sentence(tWords(`${occasion}.${index + 1}`, { who }))).map((words) => (
              <li key={words}>
                <button type="button" onClick={() => setMessage(words)} className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-left text-base text-stone-800 hover:border-teal-600 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-100">
                  {words}
                </button>
              </li>
            ))}
          </ul>
          <label className="block">
            <span className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">{t("yourWords")}</span>
            <textarea required rows={3} maxLength={500} value={message} onChange={(event) => setMessage(event.target.value)} className="input-base w-full text-base" />
          </label>
          <button type="submit" disabled={pending || !message.trim()} className="btn-primary min-h-11 disabled:opacity-60">
            {t(pending ? "sending" : "send")}
          </button>
        </form>
      )}
      <p role="status" className={`min-h-6 text-base ${said?.ok === false ? "text-rose-700 dark:text-rose-300" : "text-teal-800 dark:text-teal-300"}`}>
        {said?.text}
      </p>
      {tributes.length > 0 && (
        <ul aria-label={t("recent")} className="divide-y divide-stone-200 dark:divide-stone-700">
          {tributes.slice(0, all ? undefined : SHOWN).map((tribute) => {
            const kind = isGift(tribute.kind) ? tribute.kind : "incense";
            const Symbol = GIFT_ICONS[kind];
            const visitor = tribute.name || t("someone");
            return (
              <li key={tribute.id} className="flex items-start gap-3 py-3">
                <Symbol weight="duotone" className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <div className="min-w-0 flex-1 text-base">
                  <p className="text-stone-800 dark:text-stone-100">
                    <span className="font-semibold">{visitor}</span> {kind === "flower" && isFlower(tribute.offering) ? t("gaveFlower", { flower: t(`flowers.${tribute.offering}`).toLowerCase() }) : t(`gave.${kind}`)}
                  </p>
                  {tribute.message && <p className="mt-1 break-words whitespace-pre-line text-stone-700 dark:text-stone-200">{tribute.message}</p>}
                  <p className="text-sm text-stone-600 dark:text-stone-300">{show.day(tribute.created_at)}</p>
                </div>
                {remove && (
                  <button type="button" disabled={pending} onClick={() => takeAway(tribute)} aria-label={t("remove", { name: visitor })} className="grid min-h-11 min-w-11 place-items-center rounded-xl text-stone-600 hover:text-rose-700 dark:text-stone-300">
                    <Trash className="size-5" aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!all && tributes.length > SHOWN && (
        <button type="button" onClick={() => setAll(true)} className="btn min-h-11">
          {t("more", { count: tributes.length - SHOWN })}
        </button>
      )}
    </div>
  );
}

/** At a grave of one's own family. */
export function FamilyVisit({ graveId, canEdit, ...rest }: Pick<PanelProps, "who" | "occasion" | "tributes"> & { graveId: string; canEdit: boolean }) {
  const router = useRouter();
  const after = async (result: Promise<{ ok: boolean }>) => {
    const { ok } = await result;
    if (ok) router.refresh();
    return ok;
  };
  return <VisitPanel {...rest} send={(respects) => after(payRespects(graveId, respects))} remove={canEdit ? (id) => after(removeTribute(graveId, id)) : undefined} />;
}

/** At a public memorial, with or without an account. */
export function GuestVisit({ graveId, ...rest }: Pick<PanelProps, "who" | "occasion"> & { graveId: string }) {
  const [tributes, setTributes] = useState<Tribute[]>([]);
  const address = `/api/v1/graves/${graveId}/tributes`;
  const load = useCallback(async () => {
    const response = await customFetch(address).catch(() => null);
    if (response?.ok) setTributes((await response.json()).tributes ?? []);
  }, [address]);
  useLoad(load);
  return (
    <VisitPanel
      {...rest}
      guest
      tributes={tributes}
      send={async (respects, name) => {
        const response = await customFetch(address, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...respects, name }) });
        if (response.ok) await load();
        return response.ok;
      }}
    />
  );
}
