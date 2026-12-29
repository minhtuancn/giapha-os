"use client";

import { CaretDown, Check, MagnifyingGlass } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { toPlain } from "@/utils/plain";

export interface Choice {
  value: string;
  label: string;
  /** Smaller, under the label; found by the search as well. */
  hint?: string;
}

interface SearchSelectProps {
  id?: string;
  /** Names the field where no label points at it. */
  label?: string;
  value: string;
  options: Choice[];
  onChange: (value: string) => void;
  /** The first choice, which means none; without it one of the options must be taken. */
  empty?: string;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/** From here on a list is long enough to search in. */
const SEARCH_FROM = 8;
/** More are drawn only when the search has left fewer. */
const SHOWN = 300;
/** The list opens over the whole width of a screen narrower than this. */
const NARROW = 640;
const GAP = 8;

/** People as choices; the year tells those of one name apart. */
export const peopleChoices = (people: Array<{ id: string; full_name: string; birth_year?: number | null }>): Choice[] =>
  people.map(({ id, full_name, birth_year }) => ({ value: id, label: birth_year ? `${full_name} (${birth_year})` : full_name }));

/** The options in which every word typed is found, with or without accents; whole matches first. */
export function searchChoices(options: Choice[], query: string): Choice[] {
  const wanted = toPlain(query).trim().replace(/\s+/g, " ");
  if (!wanted) return options;
  const words = wanted.split(" ");
  return options
    .map((option) => ({ option, text: ` ${toPlain(`${option.label} ${option.hint ?? ""}`)}` }))
    .filter(({ text }) => words.every((word) => text.includes(word)))
    .sort((a, b) => Number(b.text.includes(` ${wanted}`)) - Number(a.text.includes(` ${wanted}`)))
    .map(({ option }) => option);
}

function List({ id, name, value, options, empty, anchor, onPick: pick, onClose: close }: { id: string; name?: string; value: string; options: Choice[]; empty?: string; anchor: HTMLElement; onPick: (value: string) => void; onClose: () => void }) {
  const t = useTranslations("searchSelect");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  // While the dialog is open nothing outside it can take the focus back.
  const leave = (then: () => void) => {
    dialogRef.current?.close?.();
    then();
  };
  const onClose = () => leave(close);
  const onPick = (next: string) => leave(() => pick(next));
  const [place, setPlace] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const found = useMemo(() => {
    const all = searchChoices(options, query);
    return empty !== undefined && !query.trim() ? [{ value: "", label: empty }, ...all] : all;
  }, [options, query, empty]);
  const [active, setActive] = useState(() => Math.max(0, found.findIndex((option) => option.value === value)));
  const shown = found.slice(0, Math.max(SHOWN, active + 1));
  const searchable = options.length >= SEARCH_FROM;

  useLayoutEffect(() => {
    // Above everything, also where a card or a dialog would cut the list off.
    dialogRef.current?.showModal();
    // Left to itself the dialog would choose the button in its corner.
    (searchRef.current ?? listRef.current)?.focus();
    const arrange = () => {
      const view = window.visualViewport;
      const [width, height] = [window.innerWidth, view?.height ?? window.innerHeight];
      // At the top of a phone, clear of its keyboard.
      if (width < NARROW) return setPlace({ top: GAP, left: GAP, width: width - 2 * GAP, maxHeight: height - 2 * GAP });
      const box = anchor.getBoundingClientRect();
      const wide = Math.min(Math.max(box.width, 288), width - 2 * GAP);
      const below = height - box.bottom - 2 * GAP;
      const maxHeight = Math.min(384, Math.max(below, box.top - 2 * GAP, 200));
      const top = below >= Math.min(maxHeight, 280) ? box.bottom + 4 : Math.max(GAP, box.top - maxHeight - 4);
      setPlace({ top, left: Math.max(GAP, Math.min(box.left, width - wide - GAP)), width: wide, maxHeight: Math.min(maxHeight, height - top - GAP) });
    };
    arrange();
    const onScroll = (event: Event) => {
      if (!(event.target instanceof Node && dialogRef.current?.contains(event.target))) arrange();
    };
    window.addEventListener("resize", arrange);
    window.addEventListener("scroll", onScroll, true);
    window.visualViewport?.addEventListener("resize", arrange);
    return () => {
      window.removeEventListener("resize", arrange);
      window.removeEventListener("scroll", onScroll, true);
      window.visualViewport?.removeEventListener("resize", arrange);
    };
  }, [anchor]);

  const ready = place !== null;
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
  }, [active, ready]);

  const keys = (event: KeyboardEvent) => {
    // What lies under the list must not hear any of it.
    event.stopPropagation();
    if (event.key === "ArrowDown") setActive(Math.min(active + 1, shown.length - 1));
    else if (event.key === "ArrowUp") setActive(Math.max(active - 1, 0));
    else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      if (shown[active]) onPick(shown[active].value);
    } else if (event.key === "Escape") onClose();
    else return;
    event.preventDefault();
  };
  const current = shown[active] ? `${id}-${active}` : undefined;

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-label={name ?? t("choose")}
      onKeyDown={keys}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onClick={(event) => {
        // A label around the field would open the list again.
        event.preventDefault();
        event.stopPropagation();
        if (event.target === dialogRef.current) onClose();
      }}
      style={place ?? undefined}
      className="fixed m-0 max-w-none overflow-hidden rounded-2xl border border-stone-300 bg-white p-0 text-left text-stone-900 shadow-2xl backdrop:bg-stone-950/30 sm:backdrop:bg-transparent dark:border-stone-600 dark:bg-stone-900 dark:text-stone-100"
    >
      <div className="flex flex-col" style={{ maxHeight: place?.maxHeight }}>
        <div className="flex shrink-0 items-center gap-2 border-b border-stone-200 p-2 sm:hidden dark:border-stone-700">
          <p className="min-w-0 flex-1 truncate px-2 text-base font-bold">{name ?? t("choose")}</p>
          <button type="button" tabIndex={-1} onClick={onClose} className="btn min-h-11">
            {t("close")}
          </button>
        </div>
        {searchable && (
          <div className="relative shrink-0 border-b border-stone-200 p-2 dark:border-stone-700">
            <MagnifyingGlass className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-stone-500 dark:text-stone-400" aria-hidden="true" />
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-label={t("search")}
              aria-autocomplete="list"
              aria-expanded="true"
              aria-controls={id}
              aria-activedescendant={current}
              autoComplete="off"
              enterKeyHint="done"
              placeholder={t("search")}
              value={query}
              onChange={(event) => {
                event.stopPropagation();
                setQuery(event.target.value);
                setActive(0);
              }}
              className="input-base min-h-11 w-full pl-11 text-base"
            />
          </div>
        )}
        <ul
          ref={listRef}
          id={id}
          role="listbox"
          aria-label={name ?? t("choose")}
          tabIndex={searchable ? -1 : 0}
          aria-activedescendant={searchable ? undefined : current}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 focus:outline-none"
        >
          {shown.map((option, index) => (
            <li
              key={option.value}
              id={`${id}-${index}`}
              role="option"
              aria-selected={option.value === value}
              onClick={() => onPick(option.value)}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-base font-normal hover:bg-teal-50 dark:hover:bg-stone-800 ${index === active ? "bg-teal-50 dark:bg-stone-800" : ""}`}
            >
              <span className="min-w-0 flex-1 break-words">
                {option.label}
                {option.hint && <span className="block text-sm text-stone-600 dark:text-stone-300">{option.hint}</span>}
              </span>
              {option.value === value && <Check weight="bold" className="size-5 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />}
            </li>
          ))}
        </ul>
        <p role="status" className={found.length === 0 || found.length > shown.length ? "shrink-0 px-4 py-3 text-base text-stone-600 dark:text-stone-300" : "sr-only"}>
          {found.length === 0 ? t("noResults") : found.length > shown.length ? t("more", { count: found.length - shown.length }) : ""}
        </p>
      </div>
    </dialog>
  );
}

/** Takes the place of a select whose list can be long: opens the list with a search field on top. */
export default function SearchSelect({ id, label, value, options, onChange, empty, placeholder, disabled, className = "input-base min-h-11 w-full text-base" }: SearchSelectProps) {
  const t = useTranslations("searchSelect");
  const listId = useId();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const chosen = options.find((option) => option.value === value);
  const close = () => {
    setOpen(false);
    anchor?.focus();
  };
  return (
    <>
      <button
        ref={setAnchor}
        id={id}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          setOpen(true);
        }}
        className={`${className} disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span className="flex items-center justify-between gap-2 text-left">
          <span className="min-w-0 truncate">{chosen?.label ?? empty ?? placeholder ?? t("choose")}</span>
          <CaretDown weight="bold" className="size-4 shrink-0 text-stone-500 dark:text-stone-400" aria-hidden="true" />
        </span>
      </button>
      {open && anchor && (
        <List
          id={listId}
          name={label ?? anchor.labels?.[0]?.firstChild?.textContent?.trim()}
          value={value}
          options={options}
          empty={empty}
          anchor={anchor}
          onClose={close}
          onPick={(next) => {
            close();
            if (next !== value) onChange(next);
          }}
        />
      )}
    </>
  );
}
