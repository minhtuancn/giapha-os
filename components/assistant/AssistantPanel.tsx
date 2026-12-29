"use client";

import { ArrowLeft, CircleNotch, ClockCounterClockwise, NotePencil, PaperPlaneRight, Robot, Trash, X } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Source } from "@/lib/assistant/providers";
import type { Done, Proposal } from "@/lib/assistant/proposals";
import { apiClient } from "@/utils/api/client";
import ProposalCard from "./ProposalCard";
import { type Picks, saveProposal, waitingFor } from "./saveProposal";

interface Message {
  role: "user" | "assistant";
  content: string;
  source?: Source;
  proposals: Proposal[];
}
interface Conversation {
  id: string;
  title: string;
}
interface Reply {
  reply: string;
  proposals: Proposal[];
  source: Source;
  left: number | null;
  conversation_id: string;
}

const ADDRESS = "/api/v1/ai/conversations";
const SUGGESTIONS = ["add", "missing", "days", "related"] as const;
const PROBLEMS = ["NOT_CONFIGURED", "QUOTA", "UNAVAILABLE", "RATE_LIMITED"] as const;

export default function AssistantPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? createPortal(<Assistant onClose={onClose} />, document.body) : null;
}

function Assistant({ onClose }: { onClose: () => void }) {
  const t = useTranslations("assistant");
  const router = useRouter();
  const [talks, setTalks] = useState<Conversation[]>([]);
  const [showTalks, setShowTalks] = useState(false);
  const [talkId, setTalkId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [picks, setPicks] = useState<Picks>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const panel = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  /** Counts the talks shown, so that an answer to one that was left does not land in another. */
  const shown = useRef(0);
  /** Changes to one message are written one after the other: each rewrites the whole list. */
  const writing = useRef<Promise<unknown>>(Promise.resolve());

  const loadTalks = useCallback(async () => {
    const { data } = await apiClient.get<{ conversations: Conversation[]; quota: { left: number } }>(ADDRESS);
    if (!data) return;
    setTalks(data.conversations);
    setLeft(data.quota.left);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the answer arrives
    void loadTalks();
  }, [loadTalks]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    field.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") return onClose();
      if (event.key !== "Tab" || !panel.current) return;
      const stops = [...panel.current.querySelectorAll<HTMLElement>("button, a, textarea, select")].filter((stop) => !stop.matches(":disabled"));
      const [first, last] = [stops[0], stops.at(-1)];
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", key);
      before?.focus?.();
    };
  }, [onClose]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length, asking, problem]);

  const all = messages.flatMap(({ proposals }) => proposals);

  const startNew = () => {
    shown.current++;
    setAsking(false);
    setTalkId(null);
    setMessages([]);
    setPicks({});
    setErrors({});
    setProblem(null);
    setShowTalks(false);
    field.current?.focus();
  };

  const openTalk = async (id: string) => {
    startNew();
    const talk = shown.current;
    const { data } = await apiClient.get<{ messages: Message[] }>(`${ADDRESS}/${id}`);
    if (talk !== shown.current) return;
    if (!data) return setProblem(t("problem.UNAVAILABLE"));
    setTalkId(id);
    setMessages(data.messages);
  };

  const deleteTalk = async (id: string) => {
    const { error } = await apiClient.delete(`${ADDRESS}/${id}`);
    if (error) return;
    setTalks((list) => list.filter((talk) => talk.id !== id));
    if (id === talkId) startNew();
  };

  const ask = async (text: string) => {
    const message = text.trim();
    if (!message || asking) return;
    const talk = shown.current;
    setAsking(true);
    setProblem(null);
    setInput("");
    setMessages((list) => [...list, { role: "user", content: message, proposals: [] }]);
    const { data, error } = await apiClient.post<Reply>("/api/v1/ai/chat", { message, conversation_id: talkId });
    // The answer is stored with its own talk and can be opened from the list.
    if (talk !== shown.current) return void loadTalks();
    setAsking(false);
    if (!data) {
      const known = PROBLEMS.find((code) => code === error?.code);
      setProblem(t(`problem.${known ?? "UNAVAILABLE"}`));
      // Not lost: it can be sent again.
      setMessages((list) => list.slice(0, -1));
      setInput(message);
      return;
    }
    setMessages((list) => [...list, { role: "assistant", content: data.reply, source: data.source, proposals: data.proposals }]);
    if (data.left !== null) setLeft(data.left);
    if (!talkId) {
      setTalkId(data.conversation_id);
      void loadTalks();
    }
  };

  /** Remembered with the talk, so that opening it again does not offer the same change. */
  const finish = (id: string, done: Done) => {
    setMessages((list) => list.map((message) => ({ ...message, proposals: message.proposals.map((proposal) => (proposal.id === id ? { ...proposal, done } : proposal)) })));
    if (talkId) writing.current = writing.current.then(() => apiClient.patch(`${ADDRESS}/${talkId}`, { proposal_id: id, done }));
  };

  const save = async (list: Proposal[]) => {
    let current = all;
    for (const proposal of list) {
      if (waitingFor(proposal, picks, current)) break;
      setSaving(proposal.id);
      const result = await saveProposal(proposal, picks, current);
      if ("error" in result) {
        const code = (["PLAN_LIMIT", "CONFLICT", "FORBIDDEN"] as const).find((known) => known === result.error);
        setErrors((before) => ({ ...before, [proposal.id]: t(`saveError.${code ?? "OTHER"}`) }));
        break;
      }
      setErrors(({ [proposal.id]: _solved, ...rest }) => rest);
      finish(proposal.id, result);
      current = current.map((entry) => (entry.id === proposal.id ? { ...entry, done: result } : entry));
    }
    setSaving(null);
    router.refresh();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(input);
  };

  const iconButton = "inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800";

  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-stone-950/40" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={t("title")} className="flex h-dvh w-full flex-col bg-stone-50 shadow-2xl sm:max-w-md dark:bg-stone-900">
        <header className="flex items-center gap-1 border-b border-stone-200 bg-white px-3 py-2 dark:border-stone-700 dark:bg-stone-900">
          {showTalks ? (
            <button type="button" onClick={() => setShowTalks(false)} aria-label={t("back")} className={iconButton}>
              <ArrowLeft weight="bold" className="size-5" aria-hidden="true" />
            </button>
          ) : (
            <Robot weight="duotone" className="mx-2 size-6 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          )}
          <h2 className="min-w-0 flex-1 truncate text-lg font-bold text-stone-900 dark:text-stone-100">{t(showTalks ? "talks" : "title")}</h2>
          {!showTalks && (
            <button type="button" onClick={() => setShowTalks(true)} aria-label={t("talks")} title={t("talks")} className={iconButton}>
              <ClockCounterClockwise weight="duotone" className="size-5" aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={startNew} aria-label={t("new")} title={t("new")} className={iconButton}>
            <NotePencil weight="duotone" className="size-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={onClose} aria-label={t("close")} title={t("close")} className={iconButton}>
            <X weight="bold" className="size-5" aria-hidden="true" />
          </button>
        </header>

        {showTalks ? (
          <ul className="flex-1 divide-y divide-stone-200 overflow-y-auto dark:divide-stone-800">
            {talks.length === 0 && <li className="p-6 text-center text-stone-500 dark:text-stone-400">{t("noTalks")}</li>}
            {talks.map((talk) => (
              <li key={talk.id} className="flex items-center pr-2">
                <button type="button" onClick={() => void openTalk(talk.id)} className="min-h-14 min-w-0 flex-1 truncate px-4 text-left text-base text-stone-800 hover:bg-stone-100 dark:text-stone-100 dark:hover:bg-stone-800">
                  {talk.title}
                </button>
                <button type="button" onClick={() => void deleteTalk(talk.id)} aria-label={t("delete", { title: talk.title })} className={iconButton}>
                  <Trash weight="duotone" className="size-5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
              {messages.length === 0 && (
                <div className="space-y-3 pt-4">
                  <p className="text-base text-stone-700 dark:text-stone-200">{t("intro")}</p>
                  {SUGGESTIONS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setInput(t(`suggestion.${key}`));
                        field.current?.focus();
                      }}
                      className="block w-full rounded-2xl border border-stone-200 bg-white p-3.5 text-left text-base text-stone-800 hover:border-teal-400 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                    >
                      {t(`suggestion.${key}`)}
                    </button>
                  ))}
                </div>
              )}
              {messages.map((message, index) => {
                const open = message.proposals.filter(({ done }) => !done);
                return (
                  <div key={index} className="space-y-3">
                    {message.content && (
                      <div className={`w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-base ${message.role === "user" ? "ml-auto bg-teal-700 text-white" : "bg-white text-stone-800 shadow-sm dark:bg-stone-800 dark:text-stone-100"}`}>
                        {message.content}
                      </div>
                    )}
                    {message.proposals.map((proposal) => (
                      <ProposalCard
                        key={proposal.id}
                        proposal={proposal}
                        all={all}
                        picks={picks}
                        onPick={(key, id) => setPicks((before) => ({ ...before, [key]: id }))}
                        onSave={() => void save([proposal])}
                        onDismiss={() => finish(proposal.id, { person: null })}
                        busy={saving !== null}
                        error={errors[proposal.id]}
                      />
                    ))}
                    {open.length > 1 && (
                      <button type="button" onClick={() => void save(open)} disabled={saving !== null} className="btn-primary min-h-12 w-full disabled:opacity-50">
                        {t("saveAll", { count: open.length })}
                      </button>
                    )}
                  </div>
                );
              })}
              {asking && (
                <p className="flex w-fit items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-base text-stone-600 shadow-sm dark:bg-stone-800 dark:text-stone-300">
                  <CircleNotch className="size-5 animate-spin" aria-hidden="true" />
                  {t("thinking")}
                </p>
              )}
              {problem && <p role="alert" className="rounded-2xl bg-rose-50 p-3 text-base text-rose-800 dark:bg-rose-900/30 dark:text-rose-200">{problem}</p>}
              <div ref={bottom} />
            </div>
            <form onSubmit={submit} className="border-t border-stone-200 bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-stone-700 dark:bg-stone-900">
              <div className="flex items-end gap-2">
                <textarea
                  ref={field}
                  rows={2}
                  maxLength={6000}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    // On a phone Enter makes a new line; Vietnamese typing uses Enter to finish a word.
                    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || matchMedia("(pointer: coarse)").matches) return;
                    event.preventDefault();
                    void ask(input);
                  }}
                  aria-label={t("placeholder")}
                  placeholder={t("placeholder")}
                  className="input-base max-h-40 min-h-12 flex-1 resize-none text-base [field-sizing:content]"
                />
                <button type="submit" disabled={asking || !input.trim()} aria-label={t("send")} className="btn-primary size-12 shrink-0 justify-center px-0 disabled:opacity-50">
                  <PaperPlaneRight weight="fill" className="size-5" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
                {t("notice")} {left !== null && t("left", { count: left })}
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
