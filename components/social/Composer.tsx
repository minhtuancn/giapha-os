/* eslint-disable @next/next/no-img-element */
"use client";

import { CircleNotch, ImageSquare, PaperPlaneTilt, Sparkle, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import SearchSelect from "@/components/SearchSelect";
import type { FeedPost } from "@/lib/feed/types";
import { readableError } from "@/utils/readableError";
import { socialRequest } from "./request";

export interface FamilyOption {
  id: string;
  name: string;
}
/** A post to start from, such as wishes for somebody whose birthday it is. */
export interface Suggestion {
  label: string;
  text: string;
  familyId: string;
}

interface ComposerProps {
  families: FamilyOption[];
  familyId: string;
  groupId?: string;
  suggestions?: Suggestion[];
  onPosted: (post: FeedPost) => void;
}

/** Where a post is written: text, a picture, or both. */
export default function Composer({ families, familyId, groupId, suggestions = [], onPosted }: ComposerProps) {
  const t = useTranslations("social");
  const [content, setContent] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState<"upload" | "post" | null>(null);
  const [error, setError] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const target = chosen ?? familyId;

  const upload = async (file: File) => {
    setBusy("upload");
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      setImage((await socialRequest<{ url: string }>(target, "/api/v1/posts/upload", "POST", form)).url);
    } catch (failure) {
      setError(readableError(failure, t("uploadFailed")));
    } finally {
      setBusy(null);
    }
  };
  const send = async () => {
    setBusy("post");
    setError("");
    try {
      const { post } = await socialRequest<{ post: FeedPost }>(target, "/api/v1/posts", "POST", { family_id: target, group_id: groupId, content: content.trim(), image_url: image });
      setContent("");
      setImage(null);
      onPosted(post);
    } catch (failure) {
      setError(readableError(failure, t("postFailed")));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-label={t("writePost")} className="card-base space-y-3 p-4 sm:p-5">
      <textarea
        ref={textRef}
        value={content}
        rows={content ? 4 : 2}
        maxLength={5000}
        placeholder={t("postPlaceholder")}
        aria-label={t("postPlaceholder")}
        onChange={(event) => setContent(event.target.value)}
        className="w-full rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-stone-600 dark:bg-stone-900"
      />
      {!content && suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map(({ label, text, familyId: family }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setContent(text);
                if (families.length > 1) setChosen(family);
                textRef.current?.focus();
              }}
              className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-4 text-left text-sm font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Sparkle weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      )}
      {image && (
        <div className="relative w-fit">
          <img src={image} alt={t("chosenPhoto")} className="max-h-48 rounded-xl object-contain" />
          <button type="button" onClick={() => setImage(null)} aria-label={t("removePhoto")} className="absolute right-1 top-1 flex size-11 items-center justify-center rounded-full bg-stone-900/70 text-white hover:bg-stone-900">
            <X weight="bold" className="size-5" aria-hidden="true" />
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className="btn min-h-11 cursor-pointer focus-within:ring-2 focus-within:ring-teal-500">
          {busy === "upload" ? <CircleNotch className="size-5 animate-spin" aria-hidden="true" /> : <ImageSquare weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />}
          {t(busy === "upload" ? "uploading" : "addImage")}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={busy !== null}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
        {families.length > 1 && (
          <div className="min-w-40 flex-1 sm:max-w-64">
            <SearchSelect label={t("family")} value={target} options={families.map(({ id, name }) => ({ value: id, label: name }))} onChange={setChosen} />
          </div>
        )}
        <button type="button" onClick={send} disabled={busy !== null || (!content.trim() && !image)} className="btn-primary ml-auto min-h-11 disabled:opacity-50">
          {busy === "post" ? <CircleNotch className="size-5 animate-spin" aria-hidden="true" /> : <PaperPlaneTilt weight="fill" className="size-5" aria-hidden="true" />}
          {t("post")}
        </button>
      </div>
    </section>
  );
}
