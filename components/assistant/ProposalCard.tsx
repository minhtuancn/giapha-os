"use client";

import { ArrowCounterClockwise, CalendarPlus, CheckCircle, GitMerge, LinkBreak, LinkSimple, MapPin, PencilSimple, UserPlus, UsersThree, Warning } from "@phosphor-icons/react";
import SearchSelect from "@/components/SearchSelect";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useDates } from "@/components/DisplayProvider";
import type { EventFields, Fields, GraveFields, Proposal, Who } from "@/lib/assistant/proposals";
import ManyRows from "./ManyRows";
import { chosenRows, keepKey, keptOf, linkKey, type Picks, resolve, sameAs, sameKey, stillComing, waitingFor } from "./saveProposal";

const ICONS = { add: UserPlus, change: PencilSimple, many: UsersThree, link: LinkSimple, unlink: LinkBreak, event: CalendarPlus, grave: MapPin, merge: GitMerge };
const FAITHS = ["buddhist", "catholic", "protestant", "islam", "cao_dai", "hoa_hao", "none", "other"] as const;
const DATES = ["birth", "death", "lunar_birth", "lunar_death"] as const;
const YES_NO = new Set(["is_deceased", "is_in_law"]);

type Line = { key: string; label: string; value: string };

/** What the columns say, in the words of the form: one line for a date, null as an empty one. */
export function useLines() {
  const t = useTranslations("assistant");
  const name = useTranslations("history.fields");
  return (fields: Fields, branches: Record<string, string> = {}): Line[] => {
    const lines: Line[] = [];
    const date = (prefix: string) => [fields[`${prefix}_day`], fields[`${prefix}_month`], fields[`${prefix}_year`]].filter(Boolean).join("/");
    for (const key of DATES) {
      if (![`${key}_day`, `${key}_month`, `${key}_year`].some((column) => column in fields)) continue;
      // The other calendar only repeats a day of birth.
      if (key === "lunar_birth" && ("birth_day" in fields || "birth_year" in fields)) continue;
      lines.push({ key, label: key === "lunar_birth" ? t("field.lunarBirth") : name(key), value: date(key) });
    }
    for (const [key, value] of Object.entries(fields)) {
      if (/^(lunar_)?(birth|death)_(day|month|year|is_leap_month)$/.test(key)) continue;
      if (key === "is_deceased" && value && (date("death") || date("lunar_death"))) continue;
      const faith = FAITHS.find((known) => known === value);
      const shown =
        value === null || value === "" ? ""
        : key === "gender" ? (value === "male" || value === "female" ? t(value) : "")
        : key === "religion" && faith ? t(`faith.${faith}`)
        : key === "branch_id" ? (branches[String(value)] ?? "")
        : YES_NO.has(key) ? t(value ? "yes" : "no")
        : key === "birth_hour" ? `${value}:00`
        : String(value);
      lines.push({ key, label: name.has(key) ? name(key) : key, value: shown });
    }
    return lines;
  };
}

interface ProposalCardProps {
  proposal: Proposal;
  /** Every proposal of the talk: one may need another to be saved first. */
  all: Proposal[];
  picks: Picks;
  onPick: (key: string, id: string) => void;
  onSave: () => void;
  onUndo: () => void;
  onDismiss: () => void;
  busy: boolean;
  error?: string;
}

export default function ProposalCard({ proposal, all, picks, onPick, onSave, onUndo, onDismiss, busy, error }: ProposalCardProps) {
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
          : proposal.kind === "many"
            ? t("manyTitle", { count: proposal.rows.length })
            : proposal.kind === "grave"
              ? t("graveTitle", { name: proposal.who.name })
              : proposal.kind === "merge"
                ? t("mergeTitle", { name: proposal.keep.name })
                : t(proposal.kind === "unlink" ? "unlinkTitle" : "linkTitle", { name: proposal.who.name, other: proposal.other.name });

  const eventLines = ({ event_date, lunar_day, lunar_month, location, content }: EventFields): Array<[string, string]> => {
    const found: Array<[string, string | undefined]> = [
      [t("field.date"), event_date && dates.day(event_date)],
      [t("field.lunarDate"), lunar_day && lunar_month ? `${lunar_day}/${lunar_month}` : undefined],
      [t("field.location"), location],
      [t("field.content"), content],
    ];
    return found.filter((line): line is [string, string] => Boolean(line[1]));
  };

  const graveLines = ({ cemetery_name, cemetery_address, gps_lat, gps_lng, epitaph }: GraveFields): Array<[string, string]> => {
    const found: Array<[string, string | undefined]> = [
      [t("field.cemetery"), cemetery_name],
      [t("field.address"), cemetery_address],
      [t("field.position"), gps_lat !== undefined && gps_lng !== undefined ? `${gps_lat}, ${gps_lng}` : undefined],
      [t("field.epitaph"), epitaph],
    ];
    return found.filter((line): line is [string, string] => Boolean(line[1]));
  };
  const shown: Array<[string, string]> =
    proposal.kind === "event" ? eventLines(proposal.event)
    : proposal.kind === "grave" ? graveLines(proposal.grave)
    // The name of a new person is the title already.
    : lines(fields, proposal.kind === "change" ? proposal.branches : undefined).filter(({ key }) => proposal.kind !== "add" || key !== "full_name").map(({ key, label, value }) => [key === "full_name" ? t("field.full_name") : label, value || t("emptied")]);
  const chosen = proposal.kind === "many" ? chosenRows(proposal, picks).length : 1;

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
        {(proposal.kind === "change" || proposal.kind === "grave") && proposal.who.options.length > 1 && person(proposal.who, "who", t("who"))}
        {proposal.kind === "link" && person(proposal.who, "who", t("who"))}
        {proposal.kind === "link" && person(proposal.other, "other", t(`role.${proposal.role}`))}
        {proposal.kind === "many" && <ManyRows proposal={proposal} picks={picks} onPick={onPick} />}
        {proposal.kind === "unlink" && <p className="text-sm text-stone-600 dark:text-stone-300">{t("unlinkHint", { role: t(`role.${proposal.role}`) })}</p>}
        {proposal.kind === "merge" && !proposal.done && (
          <fieldset className="space-y-1 text-sm text-stone-700 dark:text-stone-200">
            <legend className="font-medium">{t("mergeKeep")}</legend>
            {[proposal.keep, proposal.drop].map((option) => (
              <label key={option.id} className="flex min-h-11 items-center gap-2">
                <input type="radio" name={keepKey(proposal)} checked={keptOf(proposal, picks).keep.id === option.id} onChange={() => onPick(keepKey(proposal), option.id)} disabled={busy} className="size-5 accent-teal-600" />
                <span>
                  <Link href={`/dashboard/members/${option.id}`} className="font-semibold underline">{option.name}</Link>
                  {option.about && <span className="text-stone-500 dark:text-stone-400">, {option.about}</span>}
                </span>
              </label>
            ))}
            <p className="flex gap-1.5 rounded-xl bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
              <Warning weight="fill" className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {t("mergeHint", { name: keptOf(proposal, picks).drop.name })}
            </p>
          </fieldset>
        )}
        {shown.map(([label, value]) => (
          <p key={label} className="text-sm text-stone-600 dark:text-stone-300">
            {label} <span className="font-semibold text-stone-900 dark:text-stone-100">{value}</span>
          </p>
        ))}
        {proposal.kind === "add" && !sameAs(proposal, picks) && proposal.links.map((link, place) => person(link, place, t(`role.${link.role}`)))}
        {proposal.kind === "add" && proposal.same.length > 0 && !proposal.done && (
          <div className="flex gap-1.5 rounded-xl bg-amber-50 p-2.5 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
            <Warning weight="fill" className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              {t("sameName", { count: proposal.same.length })}
              <ul className="mt-1 space-y-0.5">
                {proposal.same.map((same) => (
                  <li key={same.id}>
                    <Link href={`/dashboard/members/${same.id}`} className="underline">{same.name}</Link>
                    {same.about && `, ${same.about}`}
                  </li>
                ))}
              </ul>
              <fieldset className="mt-2 space-y-1">
                <legend className="font-medium">{t("sameWho")}</legend>
                {[{ id: "", name: t("sameNew"), about: "" }, ...proposal.same].map((option) => (
                  <label key={option.id || "new"} className="flex min-h-11 items-center gap-2">
                    <input type="radio" name={sameKey(proposal)} checked={(picks[sameKey(proposal)] ?? "") === option.id} onChange={() => onPick(sameKey(proposal), option.id)} disabled={busy} className="size-5 accent-teal-600" />
                    <span>{option.id ? t("sameIs", { name: option.name }) : option.name}{option.about && <span className="text-amber-800/80 dark:text-amber-200/80">, {option.about}</span>}</span>
                  </label>
                ))}
              </fieldset>
            </div>
          </div>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-rose-700 dark:text-rose-300">{error}</p>}
      {proposal.kind === "many" && proposal.done?.saved ? (
        <div className="mt-3 space-y-2">
          <p role="status" className="flex items-center gap-2 text-sm font-semibold text-teal-800 dark:text-teal-300">
            <CheckCircle weight="fill" className="size-5 shrink-0" aria-hidden="true" />
            {t(proposal.done.undone ? "manyUndone" : "manySaved", { count: proposal.done.saved.length - (proposal.done.undone ? (proposal.done.left ?? 0) : 0) })}
          </p>
          {proposal.done.left && <p className="text-sm text-amber-800 dark:text-amber-300">{t("manyLeft", { count: proposal.done.left })}</p>}
          {!proposal.done.undone && (
            <button type="button" onClick={onUndo} disabled={busy} className="btn-secondary min-h-11 w-full disabled:opacity-50">
              <ArrowCounterClockwise weight="bold" className="size-5" aria-hidden="true" />
              {t(busy ? "saving" : "undo")}
            </button>
          )}
        </div>
      ) : proposal.done ? (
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
            <button type="button" onClick={onSave} disabled={busy || waiting !== null || chosen === 0} className="btn-primary min-h-11 flex-1 disabled:opacity-50">{busy ? t("saving") : t(proposal.kind === "change" && proposal.review ? "sendOn" : sameAs(proposal, picks) ? "saveToSame" : proposal.kind === "merge" ? "mergeSave" : "save")}{proposal.kind === "many" && !busy && ` (${chosen})`}</button>
          </div>
        </>
      )}
    </article>
  );
}
