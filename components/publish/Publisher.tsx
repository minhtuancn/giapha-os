"use client";

import { useDates } from "@/components/DisplayProvider";
import { ArrowSquareOut, CaretDown, BookOpenText, CircleNotch, FileImage, FilePdf, ListBullets, ShareNetwork, TreeStructure } from "@phosphor-icons/react";
import SearchSelect from "@/components/SearchSelect";
import type { Icon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import PersonSelector from "@/components/PersonSelector";
import { compose, FORMATS, headCouple, type Kind, KINDS, LAYOUT, type PublishedLink, type PublishedPerson, type PublishOptions, type Source, type Theme, THEMES } from "@/lib/publish/compose";
import { loadMeasure, toPdf, toPicture } from "@/lib/publish/draw";
import type { Measure } from "@/lib/publish/sheet";
import type { Person } from "@/types";
import SheetPreview from "./SheetPreview";

const ICONS: Record<Kind, Icon> = { book: BookOpenText, tree: TreeStructure, list: ListBullets };
/** Smaller names than this are hard to read on paper. */
const SMALLEST = 2;
/** From small print to letters for tired eyes. */
const TEXT_SIZES = { small: 0.85, normal: 1, large: 1.2, huge: 1.45 };
const BOXES = { narrow: 30, normal: 38, wide: 52 };
const SPACINGS = { tight: 0.6, normal: 1, wide: 1.8 };
type Size = keyof typeof TEXT_SIZES | keyof typeof BOXES | keyof typeof SPACINGS;
/** Where the title comes from. */
type TitleFrom = "couple" | "family" | "own";
const FIXED = ["phone", "screen", "fit"];

interface Props {
  persons: PublishedPerson[];
  links: PublishedLink[];
  branches: { id: string; name: string }[];
  familyName: string;
  sharePath: string | null;
  start: { person?: string; branch?: string; kind?: string };
}

const fileName = (title: string) =>
  title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0111/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "gia-pha";

function save(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Choose what to publish, look at it, then take it as a PDF or as pictures. */
export default function Publisher({ persons, links, branches, familyName, sharePath, start }: Props) {
  const show = useDates();
  const t = useTranslations("publish");
  const known = (id: string | undefined) => persons.some((person) => person.id === id);
  const kind = KINDS.find((one) => one === start.kind) ?? "book";
  const [chosen, setOptions] = useState<PublishOptions>({
    ...LAYOUT,
    kind,
    format: kind === "tree" ? "fit" : "a4",
    landscape: kind === "tree",
    theme: "classic",
    scope: known(start.person) ? { type: "person", id: start.person! } : branches.some(({ id }) => id === start.branch) ? { type: "branch", id: start.branch! } : { type: "all" },
    title: "",
    subtitle: "",
    genFrom: null,
    genTo: null,
    withSpouses: true,
    hideLiving: false,
    withAnniversaries: true,
  });
  const [titleFrom, setTitleFrom] = useState<TitleFrom>("couple");
  const couple = useMemo(() => headCouple({ persons, links }, chosen.scope), [persons, links, chosen.scope]);
  const options = useMemo(() => {
    const [first, second] = couple;
    // Of the living nobody says "cụ".
    const past = couple.every(({ is_deceased, death_year }) => is_deceased || death_year);
    const byCouple = !first
      ? ""
      : second
        ? t(past ? "titleCouple" : "titleCoupleLiving", { first: first.full_name, second: second.full_name })
        : t(past ? "titlePerson" : "titlePersonLiving", { name: first.full_name });
    const family = familyName || t("defaultTitle");
    return titleFrom === "own" ? chosen : { ...chosen, title: titleFrom === "couple" && byCouple ? byCouple : family };
  }, [chosen, couple, titleFrom, familyName, t]);
  const [withCode, setWithCode] = useState(false);
  const [code, setCode] = useState<Source["code"]>(null);
  const [measure, setMeasure] = useState<Measure | null>(null);
  const [view, setView] = useState<"web" | "pdf">("web");
  const [pdf, setPdf] = useState<{ of: unknown; url: string } | null>(null);
  const [busy, setBusy] = useState<"pdf" | "picture" | "share" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [showsPdf, setShowsPdf] = useState(false);
  const set = (values: Partial<PublishOptions>) => setOptions((before) => ({ ...before, ...values }));

  useEffect(() => {
    loadMeasure().then(
      (loaded) => {
        setMeasure(() => loaded);
        // On a phone the book starts in the size of a phone.
        if (window.innerWidth < 640) setOptions((before) => (before.kind === "tree" ? before : { ...before, format: "phone" }));
        setCanShare(Boolean(navigator.canShare?.({ files: [new File([""], "a.pdf", { type: "application/pdf" })] })));
        // Phones have no PDF viewer inside a page.
        setShowsPdf(navigator.pdfViewerEnabled === true && !/Android|iPhone|iPad/i.test(navigator.userAgent));
      },
      () => setError("failed"),
    );
  }, []);

  useEffect(() => {
    if (!withCode || !sharePath) return;
    const address = window.location.origin + sharePath;
    import("qrcode").then(({ default: QRCode }) => {
      const { size, data } = QRCode.create(address, { errorCorrectionLevel: "M" }).modules;
      setCode({ address, rows: Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, column) => Boolean(data[row * size + column]))) });
    });
  }, [withCode, sharePath]);

  const publication = useMemo(() => {
    if (!measure) return null;
    const date = show.day(new Date());
    return compose({ persons, links, familyName, date, code: withCode && options.kind !== "tree" ? code : null }, options, measure, (key, values) => t(`print.${key}`, values));
  }, [measure, persons, links, familyName, options, code, withCode, show, t]);
  const empty = publication?.people === 0;

  const run = async (what: NonNullable<typeof busy>, work: () => Promise<void>) => {
    setBusy(what);
    setError(null);
    // Lets the button show that it works before the browser is busy.
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      await work();
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === "AbortError")) {
        console.error("Publishing failed:", cause);
        setError(what === "picture" ? "picture" : "failed");
      }
    } finally {
      setBusy(null);
    }
  };
  const name = fileName(options.title);
  const makePdf = () => toPdf(publication!.sheets, options.title);

  useEffect(() => {
    if (view !== "pdf" || !publication?.people) return;
    let url = "";
    let left = false;
    toPdf(publication.sheets, options.title).then(
      (blob) => {
        if (left) return;
        url = URL.createObjectURL(blob);
        setPdf({ of: publication, url });
      },
      (cause) => {
        console.error("PDF preview failed:", cause);
        setError("failed");
      },
    );
    return () => {
      left = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [view, publication, options.title]);
  const pdfUrl = pdf && pdf.of === publication ? pdf.url : null;

  const pictures = () =>
    run("picture", async () => {
      const { sheets } = publication!;
      if (sheets.length === 1) return save(await toPicture(sheets[0]), `${name}.png`);
      const { default: Zip } = await import("jszip");
      const zip = new Zip();
      for (const [index, sheet] of sheets.entries()) zip.file(`${name}-${String(index + 1).padStart(3, "0")}.png`, await toPicture(sheet));
      save(await zip.generateAsync({ type: "blob" }), `${name}.zip`);
    });

  const input = "input-base min-h-11 w-full text-base font-normal";
  const label = "block space-y-1 text-sm font-semibold text-stone-700 dark:text-stone-200";
  const legend = "mb-2 text-base font-bold text-stone-800 dark:text-stone-100";
  const check = (text: string, checked: boolean, change: (checked: boolean) => void) => (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-stone-700 dark:text-stone-200">
      <input type="checkbox" checked={checked} onChange={(event) => change(event.target.checked)} className="size-5 shrink-0 accent-teal-600" />
      {text}
    </label>
  );
  const generation = (text: string, value: number | null, change: (value: number | null) => void) => (
    <label className={label}>
      <span>{text}</span>
      <input type="number" inputMode="numeric" min={1} max={99} value={value ?? ""} placeholder={t("any")} onChange={(event) => change(Number(event.target.value) || null)} className={input} />
    </label>
  );

  const sizes = (text: string, choices: Partial<Record<Size, number>>, value: number, change: (value: number) => void) => (
    <label className={label}>
      <span>{text}</span>
      <select value={value} onChange={(event) => change(Number(event.target.value))} className={input}>
        {(Object.keys(choices) as Size[]).map((one) => (
          <option key={one} value={choices[one]}>
            {t(`size.${one}`)}
          </option>
        ))}
      </select>
    </label>
  );
  const isTree = options.kind === "tree";
  const isBook = options.kind === "book";

  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="space-y-6">
        <fieldset>
          <legend className={legend}>{t("kindLabel")}</legend>
          <div className="grid gap-2">
            {KINDS.map((one) => {
              const KindIcon = ICONS[one];
              return (
                <label key={one} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3 has-checked:border-teal-600 has-checked:bg-teal-50 has-focus-visible:outline-2 has-focus-visible:outline-teal-600 dark:border-stone-700 dark:bg-stone-900 dark:has-checked:border-teal-400 dark:has-checked:bg-teal-950/50">
                  <input
                    type="radio"
                    name="kind"
                    className="sr-only"
                    checked={options.kind === one}
                    onChange={() => set({ kind: one, format: FORMATS[one].includes(options.format) ? options.format : one === "tree" ? "fit" : "a4", landscape: one === "tree" })}
                  />
                  <KindIcon weight="duotone" className="size-8 shrink-0 text-teal-700 dark:text-teal-300" />
                  <span>
                    <span className="block text-base font-semibold text-stone-800 dark:text-stone-100">{t(`kind.${one}`)}</span>
                    <span className="block text-sm text-stone-600 dark:text-stone-300">{t(`kindHint.${one}`)}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className={legend}>{t("formatLabel")}</legend>
          <select aria-label={t("formatLabel")} value={options.format} onChange={(event) => set({ format: event.target.value as PublishOptions["format"] })} className={input}>
            {FORMATS[options.kind].map((one) => (
              <option key={one} value={one}>
                {t(`format.${one}`)}
              </option>
            ))}
          </select>
          <p className="text-sm text-stone-600 dark:text-stone-300">{t(`formatHint.${options.format}`)}</p>
          <div className="grid grid-cols-2 gap-3">
            <label className={label}>
              <span>{t("themeLabel")}</span>
              <select value={options.theme} onChange={(event) => set({ theme: event.target.value as Theme })} className={input}>
                {(Object.keys(THEMES) as Theme[]).map((one) => (
                  <option key={one} value={one}>
                    {t(`theme.${one}`)}
                  </option>
                ))}
              </select>
            </label>
            {!FIXED.includes(options.format) && (
              <label className={label}>
                <span>{t("direction")}</span>
                <select value={options.landscape ? "landscape" : "portrait"} onChange={(event) => set({ landscape: event.target.value === "landscape" })} className={input}>
                  <option value="portrait">{t("portrait")}</option>
                  <option value="landscape">{t("landscape")}</option>
                </select>
              </label>
            )}
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className={legend}>{t("scopeLabel")}</legend>
          <SearchSelect
            label={t("scopeLabel")}
            value={options.scope.type === "branch" ? options.scope.id : options.scope.type}
            onChange={(value) => set({ scope: value === "all" ? { type: "all" } : value === "person" ? { type: "person", id: "" } : { type: "branch", id: value } })}
            options={[{ value: "all", label: t("scope.all") }, { value: "person", label: t("scope.person") }, ...branches.map(({ id, name: branch }) => ({ value: id, label: t("scope.branch", { name: branch }) }))]}
            className={input}
          />
          {options.scope.type === "person" && (
            <PersonSelector persons={persons as Person[]} selectedId={options.scope.id || null} onSelect={(id) => set({ scope: { type: "person", id: id ?? "" } })} placeholder={t("choosePerson")} className="w-full" />
          )}
          <div className="grid grid-cols-2 gap-3">
            {generation(t("genFrom"), options.genFrom, (genFrom) => set({ genFrom }))}
            {generation(t("genTo"), options.genTo, (genTo) => set({ genTo }))}
          </div>
          <div>
            {check(t("withSpouses"), options.withSpouses, (withSpouses) => set({ withSpouses }))}
            {options.kind !== "tree" && check(t("withAnniversaries"), options.withAnniversaries, (withAnniversaries) => set({ withAnniversaries }))}
            {check(t("hideLiving"), options.hideLiving, (hideLiving) => set({ hideLiving }))}
            {options.kind !== "tree" && sharePath && check(t("withCode"), withCode, setWithCode)}
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className={legend}>{t("coverLabel")}</legend>
          <label className={label}>
            <span>{t("titleLabel")}</span>
            <input
              value={options.title}
              maxLength={160}
              onChange={(event) => {
                setTitleFrom("own");
                set({ title: event.target.value });
              }}
              className={input}
            />
          </label>
          <div role="group" aria-label={t("titleFrom")} className="flex flex-wrap gap-2">
            {(["couple", "family"] as const).map((one) => (
              <button
                key={one}
                type="button"
                aria-pressed={titleFrom === one}
                onClick={() => setTitleFrom(one)}
                className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm font-semibold text-stone-700 aria-pressed:border-teal-600 aria-pressed:bg-teal-50 aria-pressed:text-teal-800 dark:border-stone-600 dark:text-stone-200 dark:aria-pressed:bg-teal-950/50 dark:aria-pressed:text-teal-200"
              >
                {t(`titleFrom_${one}`)}
              </button>
            ))}
          </div>
          <label className={label}>
            <span>{t("subtitleLabel")}</span>
            <input value={options.subtitle} maxLength={200} placeholder={t("subtitleExample")} onChange={(event) => set({ subtitle: event.target.value })} className={input} />
          </label>
          {familyName && check(t("withFamilyName"), options.withFamilyName, (withFamilyName) => set({ withFamilyName }))}
        </fieldset>

        <details className="group rounded-2xl border border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-base font-bold text-stone-800 [&::-webkit-details-marker]:hidden dark:text-stone-100">
            {t("layoutLabel")}
            <CaretDown weight="bold" className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="space-y-3 border-t border-stone-200 p-4 dark:border-stone-700">
            <div className="grid grid-cols-2 gap-3">
              {sizes(t("textSize"), TEXT_SIZES, options.textScale, (textScale) => set({ textScale }))}
              {isTree && sizes(t("boxWidth"), BOXES, options.boxWidth, (boxWidth) => set({ boxWidth }))}
              {isTree && sizes(t("spacing"), SPACINGS, options.spacing, (spacing) => set({ spacing }))}
              {isBook && (
                <label className={label}>
                  <span>{t("columns")}</span>
                  <select value={options.columns} onChange={(event) => set({ columns: event.target.value === "2" ? 2 : 1 })} className={input}>
                    <option value={1}>{t("columnsOne")}</option>
                    <option value={2}>{t("columnsTwo")}</option>
                  </select>
                </label>
              )}
            </div>
            {isBook && options.columns === 2 && <p className="text-sm text-stone-600 dark:text-stone-300">{t("columnsHint")}</p>}
            <div>
              {isTree && check(t("stacked"), options.stacked, (stacked) => set({ stacked }))}
              {!isTree && check(t("freshPages"), options.freshPages, (freshPages) => set({ freshPages }))}
              {check(t("withYears"), options.withYears, (withYears) => set({ withYears }))}
              {!isTree && check(t("withParents"), options.withParents, (withParents) => set({ withParents }))}
              {isBook && check(t("withChildren"), options.withChildren, (withChildren) => set({ withChildren }))}
              {isBook && check(t("withOtherNames"), options.withOtherNames, (withOtherNames) => set({ withOtherNames }))}
              {isBook && check(t("withPlaces"), options.withPlaces, (withPlaces) => set({ withPlaces }))}
            </div>
            {!isTree && (
              <label className={label}>
                <span>{t("prefaceLabel")}</span>
                <textarea value={options.preface} rows={5} maxLength={8000} placeholder={t("prefaceExample")} onChange={(event) => set({ preface: event.target.value })} className={`${input} py-2`} />
              </label>
            )}
            <button type="button" onClick={() => set(LAYOUT)} className="btn-secondary min-h-11 w-full">
              {t("resetLayout")}
            </button>
          </div>
        </details>
      </div>

      <section className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start" aria-label={t("preview")}>
        <div className="flex flex-wrap items-center gap-3">
          <div role="tablist" className="inline-flex rounded-xl bg-stone-200 p-1 dark:bg-stone-800">
            {(["web", "pdf"] as const).map((one) => (
              <button
                key={one}
                type="button"
                role="tab"
                aria-selected={view === one}
                onClick={() => setView(one)}
                className="min-h-10 rounded-lg px-4 text-base font-semibold text-stone-600 aria-selected:bg-white aria-selected:text-teal-800 aria-selected:shadow-sm dark:text-stone-300 dark:aria-selected:bg-stone-950 dark:aria-selected:text-teal-200"
              >
                {t(`${one}Preview`)}
              </button>
            ))}
          </div>
          {publication && !empty && (
            <p className="text-sm text-stone-600 dark:text-stone-300" data-testid="publication-size">
              {t("summary", {
                people: publication.people,
                pages: publication.sheets.length,
                width: Math.round(publication.sheets[0].width / 10),
                height: Math.round(publication.sheets[0].height / 10),
              })}
            </p>
          )}
        </div>

        {empty || (options.scope.type === "person" && !options.scope.id) ? (
          <p className="card-base p-6 text-base text-stone-600 dark:text-stone-300">{t("nobody")}</p>
        ) : !publication ? (
          !error && <CircleNotch className="mx-auto my-24 size-8 animate-spin text-teal-600" aria-label={t("loading")} />
        ) : view === "web" ? (
          <SheetPreview sheets={publication.sheets} />
        ) : !pdfUrl ? (
          !error && <CircleNotch className="mx-auto my-24 size-8 animate-spin text-teal-600" aria-label={t("loading")} />
        ) : (
          <div className="space-y-3">
            {showsPdf && <iframe key={pdfUrl} src={pdfUrl} title={t("pdfPreview")} className="h-[68vh] min-h-80 w-full rounded-2xl border border-stone-300 dark:border-stone-700" />}
            {!showsPdf && <p className="card-base p-6 text-base text-stone-600 dark:text-stone-300">{t("openHint")}</p>}
            <a href={pdfUrl} target="_blank" className="btn-secondary min-h-11">
              <ArrowSquareOut weight="duotone" className="size-5" />
              {t("openPdf")}
            </a>
          </div>
        )}

        {publication?.textSize != null && publication.textSize < SMALLEST && !empty && (
          <p role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-base text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
            {t("tooSmall")}
          </p>
        )}
        {publication !== null && publication.leftOut > 0 && !empty && (
          <p role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-base text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
            {t("leftOut", { count: publication.leftOut })}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-base text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {t(`errors.${error}`)}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-primary min-h-11" disabled={!publication || empty || busy !== null} onClick={() => run("pdf", async () => save(await makePdf(), `${name}.pdf`))}>
            {busy === "pdf" ? <CircleNotch className="size-5 animate-spin" /> : <FilePdf weight="duotone" className="size-5" />}
            {t("savePdf")}
          </button>
          <button type="button" className="btn-secondary min-h-11" disabled={!publication || empty || busy !== null} onClick={pictures}>
            {busy === "picture" ? <CircleNotch className="size-5 animate-spin" /> : <FileImage weight="duotone" className="size-5" />}
            {publication && publication.sheets.length > 1 ? t("savePictures") : t("savePicture")}
          </button>
          {canShare && (
            <button
              type="button"
              className="btn-secondary min-h-11"
              disabled={!publication || empty || busy !== null}
              onClick={() => run("share", async () => navigator.share({ title: options.title, files: [new File([await makePdf()], `${name}.pdf`, { type: "application/pdf" })] }))}
            >
              {busy === "share" ? <CircleNotch className="size-5 animate-spin" /> : <ShareNetwork weight="duotone" className="size-5" />}
              {t("share")}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
