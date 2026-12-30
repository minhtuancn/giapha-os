"use client";

import { ArrowUp, CircleNotch, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import SearchSelect from "@/components/SearchSelect";
import type { FeedItem, FeedPage, FeedPost, FeedPulse } from "@/lib/feed/types";
import { readableError } from "@/utils/readableError";
import ActivityCard from "./ActivityCard";
import Composer, { type FamilyOption, type Suggestion } from "./Composer";
import PostCard from "./PostCard";
import { socialRequest } from "./request";

/** How often the page asks for news while somebody looks at it. */
const LIVE_MS = 25_000;

interface NewsFeedProps {
  families: FamilyOption[];
  /** The page of one family: nothing else is shown and nothing can be chosen. */
  familyId?: string;
  /** Drawn by the server. */
  initial: FeedPage;
  suggestions?: Suggestion[];
  /** Followed from a link. */
  postId?: string;
}

/** What the reader's families write and do, newest first, kept up to date while it is open. */
export default function NewsFeed({ families, familyId, initial, suggestions, postId }: NewsFeedProps) {
  const t = useTranslations("social");
  const [page, setPage] = useState(initial);
  const [chosen, setChosen] = useState("");
  const [kind, setKind] = useState<"all" | "posts">("all");
  const [searching, setSearching] = useState(false);
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState<"new" | "more" | null>(null);
  const [failed, setFailed] = useState("");
  const [fresh, setFresh] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  /** The last request: an answer to an earlier one comes too late. */
  const askedRef = useRef(0);
  const shown = familyId ?? chosen;
  // With one family there is nothing to tell apart.
  const names = new Map(families.length > 1 ? families.map(({ id, name }) => [id, name]) : []);

  const load = async (wanted: { family?: string; kind?: "all" | "posts"; query?: string } = {}, before: string | null = null) => {
    const asked = ++askedRef.current;
    const params = new URLSearchParams();
    const family = wanted.family ?? shown;
    if (family) params.set("family_id", family);
    if ((wanted.kind ?? kind) === "posts") params.set("kind", "posts");
    if (wanted.query ?? query) params.set("q", wanted.query ?? query);
    if (before) params.set("before", before);
    setLoading(before ? "more" : "new");
    setFailed("");
    try {
      const next = await socialRequest<FeedPage>(family || null, `/api/v1/feed?${params}`);
      if (asked !== askedRef.current) return;
      setFresh(false);
      setPage((old) => {
        if (!before) return next;
        const seen = new Set(old.items.map(({ id }) => id));
        // News are counted from the first page on.
        return { ...next, now: old.now, items: [...old.items, ...next.items.filter(({ id }) => !seen.has(id))] };
      });
    } catch (error) {
      if (asked === askedRef.current) setFailed(readableError(error, t("loadFailed")));
    } finally {
      if (asked === askedRef.current) setLoading(null);
    }
  };

  const change = useCallback((id: string, next: (post: FeedPost) => FeedPost | null) => {
    setPage((old) => ({ ...old, items: old.items.flatMap((item): FeedItem[] => (item.kind === "post" && item.id === id ? [next(item)].filter((post) => post !== null) : [item])) }));
  }, []);

  // The posts shown, for the round below; kept outside so that it does not start anew with each change.
  const liveRef = useRef({ ids: "", since: initial.now, family: shown });
  useEffect(() => {
    liveRef.current = { ids: page.items.flatMap((item) => (item.kind === "post" ? [item.id] : [])).slice(0, 60).join(","), since: page.now, family: shown };
  }, [page, shown]);
  useEffect(() => {
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const round = async () => {
      if (document.visibilityState === "visible") {
        const { ids, since, family } = liveRef.current;
        try {
          const params = new URLSearchParams({ since, ids });
          if (family) params.set("family_id", family);
          const pulse = await socialRequest<FeedPulse>(family || null, `/api/v1/feed/live?${params}`);
          if (over) return;
          // Somebody may have reloaded the page in the meantime.
          if (liveRef.current.since === since && liveRef.current.family === family) setFresh(pulse.fresh);
          for (const [id, now] of Object.entries(pulse.posts)) change(id, (post) => ({ ...post, ...now }));
        } catch {
          // Without a connection the page stays as it is.
        }
      }
      if (!over) timer = setTimeout(round, LIVE_MS);
    };
    const back = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timer);
      timer = setTimeout(round, 500);
    };
    timer = setTimeout(round, LIVE_MS);
    document.addEventListener("visibilitychange", back);
    return () => {
      over = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [change]);

  const search = (event: FormEvent) => {
    event.preventDefault();
    setQuery(typed.trim());
    void load({ query: typed.trim() });
  };
  const stopSearch = () => {
    setSearching(false);
    setTyped("");
    if (query) {
      setQuery("");
      void load({ query: "" });
    }
  };
  const showNews = async () => {
    await load();
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const target = shown || families[0]?.id;
  return (
    <div ref={topRef} className="scroll-mt-20 space-y-4">
      {target && (
        <Composer
          families={familyId ? families.filter(({ id }) => id === familyId) : families}
          familyId={target}
          suggestions={suggestions}
          onPosted={(post) => {
            if (!shown || post.family_id === shown) setPage((old) => ({ ...old, items: [post, ...old.items] }));
          }}
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t("show")} className="inline-flex rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-700 dark:bg-stone-800">
          {(["all", "posts"] as const).map((one) => (
            <button
              key={one}
              type="button"
              aria-pressed={kind === one}
              onClick={() => {
                setKind(one);
                void load({ kind: one });
              }}
              className="min-h-11 rounded-lg px-4 text-sm font-semibold text-stone-600 aria-pressed:bg-teal-600 aria-pressed:text-white dark:text-stone-300"
            >
              {t(one === "all" ? "showAll" : "showPosts")}
            </button>
          ))}
        </div>
        {!familyId && families.length > 1 && (
          <div className="min-w-40 flex-1 sm:max-w-64">
            <SearchSelect
              label={t("family")}
              value={chosen}
              empty={t("allFamilies")}
              options={families.map(({ id, name }) => ({ value: id, label: name }))}
              onChange={(next) => {
                setChosen(next);
                void load({ family: next });
              }}
            />
          </div>
        )}
        <button
          type="button"
          aria-expanded={searching}
          aria-label={t("searchPosts")}
          title={t("searchPosts")}
          onClick={() => (searching ? stopSearch() : setSearching(true))}
          className="btn ml-auto size-11 px-0"
        >
          {searching ? <X weight="bold" className="size-5" aria-hidden="true" /> : <MagnifyingGlass weight="bold" className="size-5" aria-hidden="true" />}
        </button>
        {searching && (
          <form role="search" onSubmit={search} className="flex w-full gap-2">
            <input
              autoFocus
              type="search"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder={t("searchPosts")}
              aria-label={t("searchPosts")}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-4 text-base focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-stone-600 dark:bg-stone-900"
            />
            <button type="submit" className="btn-primary min-h-11">
              {t("search")}
            </button>
          </form>
        )}
      </div>

      {fresh && (
        <div className="sticky top-20 z-10 flex justify-center">
          <button type="button" onClick={showNews} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-600 px-5 text-sm font-semibold text-white shadow-lg hover:bg-teal-700">
            <ArrowUp weight="bold" className="size-4" aria-hidden="true" />
            {t("freshNews")}
          </button>
        </div>
      )}
      {failed && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {failed}
        </p>
      )}

      <div role="feed" aria-busy={loading !== null} aria-label={t("feedTitle")} className={`space-y-4 ${loading === "new" ? "opacity-60" : ""}`}>
        {page.items.map((item) =>
          item.kind === "post" ? (
            <PostCard
              key={item.id}
              post={item}
              highlighted={item.id === postId}
              familyName={familyId ? undefined : names.get(item.family_id)}
              onChange={(post) => {
                change(post.id, () => post);
                // It moves to the top, or back to its place.
                if (post.pinned !== item.pinned) void load();
              }}
              onRemove={(id) => change(id, () => null)}
            />
          ) : (
            <ActivityCard key={item.id} activity={item} familyName={familyId ? undefined : names.get(item.family_id)} />
          ),
        )}
        {page.items.length === 0 && loading === null && (
          <p className="rounded-2xl border border-dashed border-stone-300 p-10 text-center text-base text-stone-600 dark:border-stone-600 dark:text-stone-300">{t(query ? "nothingFound" : "noPosts")}</p>
        )}
      </div>
      {page.nextBefore && (
        <button type="button" disabled={loading !== null} onClick={() => load({}, page.nextBefore)} className="btn min-h-12 w-full text-teal-700! dark:text-teal-300!">
          {loading === "more" && <CircleNotch className="size-5 animate-spin" aria-hidden="true" />}
          {t("loadMore")}
        </button>
      )}
    </div>
  );
}
