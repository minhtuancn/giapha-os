"use client";

import { CalendarPlus, CheckCircle, LinkSimple, PencilSimple, UserPlus, Warning } from "@phosphor-icons/react";
import SearchSelect from "@/components/SearchSelect";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useDates } from "@/components/DisplayProvider";
import type { EventFields, Fields, Proposal, Who } from "@/lib/assistant/proposals";
import { linkKey, type Picks, resolve, stillComing, waitingFor } from "./saveProposal";

const ICONS = { add: UserPlus, change: PencilSimple, link: LinkSimple, event: CalendarPlus };
const PLAIN = ["full_name", "birth_order", "other_names", "place_of_birth", "occupation_detail", "note"] as const;

/** Dates in one line each, the way they are written on a form. */
function useLines() {
  const t = useTranslations("assistant");
  return (fields: Fields): Array<[string, string]> => {
    const date = (prefix: string) => [fields[`${prefix}_day`], fields[`${prefix}_month`], fields[`${prefix}_year`]].filter(Boolean).join("/");
    const lunar = date("lunar_death");
    return [
      ...(fields.gender ? [[t("field.gender"), t(fields.gender === "male" ? "male" : "female")] as [string, string]] : []),
      ...(date("birth") ? [[t("field.birth"), date("birth")] as [string, string]] : []),
      ...(date("death") ? [[t("field.death"), date("death")] as [string, string]] : fields.is_deceased && !lunar ? [[t("field.death"), t("dateUnknown")] as [string, string]] : []),
      ...(lunar ? [[t("field.lunarDeath"), lunar] as [string, string]] : []),
      ...PLAIN.filter((key) => key !== "full_name" && fields[key] != null).map((key) => [t(`field.${key}`), String(fields[key])] as [string, string]),
    ];
  };
}

interface ProposalCardProps {
  proposal: Proposal;
  /** Every proposal of the talk: one may need another to be saved first. */
  all: Proposal[];
  picks: Picks;
  onPick: (key: string, id: string) => void;
  onSave: () => void;
  onDismiss: () => void;
  busy: boolean;
  error?: string;
}

export default function ProposalCard({ proposal, all, picks, onPick, onSave, onDismiss, busy, error }: ProposalCardProps) {
  const t = useTranslations("assistant");
  const lines = useLines();
  const dates = useDates();
  const Icon = ICONS[proposal.kind];
  const waiting = waitingFor(proposal, picks, all);
  const fields = proposal.kind === "add" ? proposal.person : proposal.kind === "change" ? proposal.fields : {};
  const title =
    proposal.kind === "add"
      ? t("addTitle", { name: String(proposal.person.full_name) })
      : proposal.kind === "change"
        ? t(proposal.review ? "reviewTitle" : "changeTitle", { name: proposal.who.name })
        : proposal.kind === "event"
          ? t("eventTitle", { name: proposal.event.name })
          : t("linkTitle", { name: proposal.who.name, other: proposal.other.name });

  const eventLines = ({ event_date, lunar_day, lunar_month, location, content }: EventFields): Array<[string, string]> => {
    const found: Array<[string, string | undefined]> = [
      [t("field.date"), event_date && dates.day(event_date)],
      [t("field.lunarDate"), lunar_day && lunar_month ? `${lunar_day}/${lunar_month}` : undefined],
      [t("field.location"), location],
      [t("field.content"), content],
    ];
    return found.filter((line): line is [string, string] => Boolean(line[1]));
  };

  const person = (who: Who, place: number | "who" | "other", label: string) => {
    const key = linkKey(proposal, place);
    const found = resolve(who, picks[key], all);
    const coming = stillComing(who, all);
    if (who.options.length > (coming || found && who.draft ? 0 : 1)) {
      return (
        <label key={key} className="block text-sm text-stone-600 dark:text-stone-300">
          {label}
          <SearchSelect
            label={label}
            value={picks[key] ?? ""}
            onChange={(id) => onPick(key, id)}
            disabled={Boolean(proposal.done)}
            options={who.options.map((option) => ({ value: option.id, label: option.name, hint: option.about }))}
            empty={who.draft ? t("newOne", { name: who.name }) : t("choose", { name: who.name })}
            className="input-base mt-1 min-h-11 w-full text-sm"
          />
        </label>
      );
    }
    return (
      <p key={key} className="text-sm text-stone-600 dark:text-stone-300">
        {label} <span className="font-semibold text-stone-900 dark:text-stone-100">{who.options[0]?.name ?? who.name}</span>
        {!found && !coming && <span className="mt-0.5 flex gap-1.5 text-amber-800 dark:text-amber-300"><Warning weight="fill" className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{t("notFound")}</span>}
      </p>
    );
  };

  return (
    <article className="rounded-2xl border border-teal-200 bg-white p-3.5 shadow-sm dark:border-teal-800 dark:bg-stone-800">
      <h3 className="flex items-start gap-2 font-semibold text-stone-900 dark:text-stone-100">
        <Icon weight="duotone" className="mt-0.5 size-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
        {title}
      </h3>
      <div className="mt-2 space-y-1.5">
        {proposal.kind === "change" && proposal.who.options.length > 1 && person(proposal.who, "who", t("who"))}
        {proposal.kind === "link" && person(proposal.who, "who", t("who"))}
        {proposal.kind === "link" && person(proposal.other, "other", t(`role.${proposal.role}`))}
        {typeof fields.full_name === "string" && proposal.kind === "change" && (
          <p className="text-sm text-stone-600 dark:text-stone-300">{t("field.full_name")} <span className="font-semibold text-stone-900 dark:text-stone-100">{fields.full_name}</span></p>
        )}
        {(proposal.kind === "event" ? eventLines(proposal.event) : lines(fields)).map(([label, value]) => (
          <p key={label} className="text-sm text-stone-600 dark:text-stone-300">
            {label} <span className="font-semibold text-stone-900 dark:text-stone-100">{value}</span>
          </p>
        ))}
        {proposal.kind === "add" && proposal.links.map((link, place) => person(link, place, t(`role.${link.role}`)))}
        {proposal.kind === "add" && proposal.same.length > 0 && !proposal.done && (
          <div className="flex gap-1.5 rounded-xl bg-amber-50 p-2.5 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
            <Warning weight="fill" className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              {t("sameName", { count: proposal.same.length })}
              <ul className="mt-1 space-y-0.5">
                {proposal.same.map((same) => (
                  <li key={same.id}>
                    <Link href={`/dashboard/members/${same.id}`} className="underline">{same.name}</Link>
                    {same.about && `, ${same.about}`}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-rose-700 dark:text-rose-300">{error}</p>}
      {proposal.done ? (
        <p className="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold text-teal-800 dark:text-teal-300">
          {proposal.done.person || proposal.done.event ? (
            <>
              <CheckCircle weight="fill" className="size-5" aria-hidden="true" />
              {t(proposal.kind === "change" && proposal.review ? "sent" : "saved")}
              <Link href={proposal.done.person ? `/dashboard/members/${proposal.done.person.id}` : "/dashboard/events"} className="ml-auto inline-flex min-h-11 items-center underline">{t(proposal.done.person ? "open" : "openEvents")}</Link>
            </>
          ) : (
            <span className="text-stone-500 dark:text-stone-400">{t("dismissed")}</span>
          )}
        </p>
      ) : (
        <>
          {waiting && <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">{t("waiting", { name: waiting })}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={onDismiss} disabled={busy} className="btn-secondary min-h-11 flex-1">{t("dismiss")}</button>
            <button type="button" onClick={onSave} disabled={busy || waiting !== null} className="btn-primary min-h-11 flex-1 disabled:opacity-50">{busy ? t("saving") : t(proposal.kind === "change" && proposal.review ? "sendOn" : "save")}</button>
          </div>
        </>
      )}
    </article>
  );
}
