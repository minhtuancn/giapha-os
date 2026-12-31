"use client";

import { ArrowLeft, ArrowsIn, ArrowsOut, Camera, CircleNotch, ClockCounterClockwise, Microphone, Minus, NotePencil, PaperPlaneRight, Robot, Stop, Trash, X } from "@phosphor-icons/react";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, type PointerEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useLoad } from "@/hooks/useLoad";
import type { Memory } from "@/lib/assistant/memory";
import { splitPicture } from "@/lib/assistant/picture";
import type { Source } from "@/lib/assistant/providers";
import type { Done, Proposal } from "@/lib/assistant/proposals";
import { type Command, COMMAND_NAMES, COMMANDS, FOR_EDITORS } from "@/lib/assistant/slash";
import type { Suggestion } from "@/lib/assistant/suggestions";
import { apiClient } from "@/utils/api/client";
import { toPlain } from "@/utils/plain";
import Bubble from "./Bubble";
import ProposalCard from "./ProposalCard";
import { shrinkPicture } from "./shrinkPicture";
import { closeAssistant, keep, kept, openAssistant, useAssistantOpen } from "./store";
import { type Engine, enginesHere, listen, type Listening } from "./voice";
import { type Picks, saveProposal, undoMany, waitingFor } from "./saveProposal";

interface Message {
  role: "user" | "assistant";
  content: string;
  source?: Source;
  proposals: Proposal[];
  /** The picture sent with it, shown in this tab only: the server keeps only what it says. */
  picture?: string;
}
/** What the server knows of the talks, the reader and the page. */
interface Desk {
  conversations: Conversation[];
  quota: { left: number };
  memories: Memory[];
  suggestions: Suggestion[];
  can_edit: boolean;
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
  /** The question as kept, with what its picture says. */
  asked: string;
}

const ADDRESS = "/api/v1/ai/conversations";
const PROBLEMS = ["NOT_CONFIGURED", "QUOTA", "UNAVAILABLE", "RATE_LIMITED", "PICTURE_UNREADABLE", "NO_READER", "READER_BUSY", "PICTURE_UNREAD"] as const;

/** Beside the page, which stays in use; the widest screens make room for it (globals.css). */
const WIDE = "(min-width: 1024px)";
const watchWide = (told: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener("change", told);
  return () => query.removeEventListener("change", told);
};
const isWide = () => matchMedia(WIDE).matches;

/** A window over the page, or the whole height beside it (on a phone, the whole screen). */
type Mode = "window" | "full";
const MODE = "giapha.assistant.mode";
const WINDOW = "giapha.assistant.window";
/** The talk shown, for this tab: it comes back after a reload or on a page of another layout. */
/** How the reader chose to be heard, on this device. */
const VOICE = "giapha.assistant.voice";
const talkKey = (familyId: string | undefined) => `giapha.assistant.talk.${familyId ?? "none"}`;
/** Where the window stands on a computer, from the bottom right corner. */
interface Spot {
  right: number;
  bottom: number;
}
const clampSpot = ({ right, bottom }: Spot, width: number, height: number): Spot => ({
  right: Math.round(Math.min(Math.max(right, 8), Math.max(8, window.innerWidth - width - 8))),
  bottom: Math.round(Math.min(Math.max(bottom, 8), Math.max(8, window.innerHeight - height - 8))),
});
const noWatch = () => () => {};

/**
 * Asks, and shows the answer as it is written: the server sends lines of JSON, the words and at the end
 * the whole answer. `onDraft` hears the answer as far as it has come.
 */
async function askInPieces(body: object, onDraft: (text: string) => void): Promise<{ data?: Reply; error?: { code?: string } }> {
  const response = await apiClient.postStream("/api/v1/ai/chat", { ...body, stream: true }).catch(() => null);
  if (!response) return { error: { code: "UNAVAILABLE" } };
  if (!response.ok || !response.body) return { error: ((await response.json().catch(() => null)) as { code?: string } | null) ?? {} };
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  let draft = "";
  let result: { data?: Reply; error?: { code?: string } } = { error: { code: "UNAVAILABLE" } };
  const take = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as { type: "text"; text: string } | { type: "reset" } | ({ type: "done" } & Reply) | { type: "error"; code?: string };
    if (event.type === "text") onDraft((draft += event.text));
    else if (event.type === "reset") onDraft((draft = ""));
    else if (event.type === "done") result = { data: event };
    else result = { error: { code: event.code } };
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (rest + decoder.decode(value, { stream: true })).split("\n");
      rest = lines.pop() ?? "";
      lines.forEach(take);
    }
    take(rest);
  } catch {
    // A line that broke off: what came before it stands.
  }
  return result;
}

/**
 * Once opened it stays: folding it into the bubble or going to another page keeps the talk.
 * It lives beside the layouts of the site, so a page of another layout keeps it too.
 */
export default function AssistantPanel({ familyId }: { familyId?: string }) {
  const open = useAssistantOpen();
  const here = useSyncExternalStore(noWatch, () => true, () => false);
  const [used, setUsed] = useState(open);
  const [news, setNews] = useState(false);
  const [busy, setBusy] = useState(false);
  if (open && !used) setUsed(true);
  if (open && news) setNews(false);
  if (!here) return null;
  return createPortal(
    <>
      {!open && <Bubble news={news} busy={busy} onOpen={openAssistant} />}
      {used && <Assistant open={open} onClose={closeAssistant} familyId={familyId} onBusy={setBusy} onNews={() => setNews(true)} />}
    </>,
    document.body,
  );
}

interface AssistantProps {
  open: boolean;
  onClose: () => void;
  familyId?: string;
  /** While it waits for an answer, which the bubble shows. */
  onBusy: (busy: boolean) => void;
  /** An answer came while it was folded away. */
  onNews: () => void;
}

function Assistant({ open, onClose, familyId, onBusy, onNews }: AssistantProps) {
  const t = useTranslations("assistant");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const wide = useSyncExternalStore(watchWide, isWide, () => false);
  const [mode, setMode] = useState<Mode>(() => kept<{ mode: Mode }>(MODE, { mode: "window" }).mode);
  const [spot, setSpot] = useState<Spot>(() => kept<Spot>(WINDOW, { right: 24, bottom: 24 }));
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  /** The person whose page is open. */
  const viewing = /^\/dashboard\/members\/([0-9a-f-]{36})$/.exec(pathname)?.[1] ?? null;
  const [desk, setDesk] = useState<Desk | null>(null);
  const talks = desk?.conversations ?? [];
  const [showTalks, setShowTalks] = useState(false);
  const [talkId, setShownTalk] = useState<string | null>(null);
  const setTalkId = useCallback((id: string | null) => {
    setShownTalk(id);
    keep(talkKey(familyId), id && { id }, "session");
  }, [familyId]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [picture, setPicture] = useState<string | null>(null);
  /** The answer as far as it is written. */
  const [draft, setDraft] = useState<string | null>(null);
  const [engines, setEngines] = useState<Engine[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [hearing, setHearing] = useState<"loading" | "on" | null>(null);
  const [loaded, setLoaded] = useState<[number, number] | null>(null);
  const listeningRef = useRef<Listening | null>(null);
  const [sendWhenHeard, setSendWhenHeard] = useState(false);
  const pictureRef = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState(false);
  /** A talk being read back: nothing is sent into it before it is there. */
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [picks, setPicks] = useState<Picks>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const panelRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  /** Counts the talks shown, so that an answer to one that was left does not land in another. */
  const shownRef = useRef(0);
  /** Changes to one message are written one after the other: each rewrites the whole list. */
  const writingRef = useRef<Promise<unknown>>(Promise.resolve());

  const loadTalks = useCallback(async () => {
    if (!open) return;
    const { data } = await apiClient.get<Desk>(viewing ? `${ADDRESS}?viewing=${viewing}` : ADDRESS);
    if (!data) return;
    setDesk(data);
    setLeft(data.quota.left);
  }, [open, viewing]);
  useLoad(loadTalks);

  const full = mode === "full";
  const modal = open && full && !wide;
  useEffect(() => {
    if (!open || !wide || !full) return;
    document.documentElement.dataset.assistant = "open";
    return () => void delete document.documentElement.dataset.assistant;
  }, [open, wide, full]);

  // A size the user gave the window by its corner is the browser's, in the style: it fits only the small window on a computer.
  useEffect(() => {
    if (full || !wide) for (const side of ["width", "height"]) panelRef.current?.style.removeProperty(side);
  }, [full, wide]);

  const changeMode = () => {
    const next: Mode = full ? "window" : "full";
    setMode(next);
    keep(MODE, { mode: next });
  };

  // The window is moved by its title bar on a computer.
  const dragRef = useRef<{ x: number; y: number; from: Spot } | null>(null);
  const grab = (event: PointerEvent<HTMLElement>) => {
    if (full || !wide || event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    dragRef.current = { x: event.clientX, y: event.clientY, from: spot };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const drag = (event: PointerEvent<HTMLElement>) => {
    const from = dragRef.current;
    const box = panelRef.current?.getBoundingClientRect();
    if (!from || !box) return;
    setSpot(clampSpot({ right: from.from.right - (event.clientX - from.x), bottom: from.from.bottom - (event.clientY - from.y) }, box.width, box.height));
  };
  const drop = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setSpot((now) => {
      keep(WINDOW, now);
      return now;
    });
  };
  useEffect(() => {
    if (!open || full) return;
    const fit = () => {
      const box = panelRef.current?.getBoundingClientRect();
      if (box) setSpot((before) => clampSpot(before, box.width, box.height));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [open, full]);

  // On a phone it covers the page, so it folds into the bubble for the one just opened; the talk stays.
  const pathRef = useRef(pathname);
  useEffect(() => {
    if (pathRef.current === pathname) return;
    pathRef.current = pathname;
    if (!isWide()) onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    if (modal) document.body.style.overflow = "hidden";
    fieldRef.current?.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && (modal || panelRef.current?.contains(document.activeElement))) return onClose();
      if (!modal || event.key !== "Tab" || !panelRef.current) return;
      const stops = [...panelRef.current.querySelectorAll<HTMLElement>("button, a, textarea, select")].filter((stop) => !stop.matches(":disabled"));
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
  }, [open, modal, onClose]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, asking, problem, open, draft]);

  const all = messages.flatMap(({ proposals }) => proposals);


  const startNew = () => {
    shownRef.current++;
    setDraft(null);
    setAsking(false);
    setReading(false);
    setTalkId(null);
    setMessages([]);
    setPicks({});
    setErrors({});
    setProblem(null);
    setShowTalks(false);
    fieldRef.current?.focus();
  };

  const openTalk = async (id: string, quietly = false) => {
    startNew();
    const talk = shownRef.current;
    setReading(true);
    const { data } = await apiClient.get<{ messages: Message[] }>(`${ADDRESS}/${id}`);
    if (talk !== shownRef.current) return;
    setReading(false);
    // A talk deleted on another device is simply not brought back.
    if (!data) return quietly ? undefined : setProblem(t("problem.UNAVAILABLE"));
    setTalkId(id);
    setMessages(data.messages);
  };

  // The talk of this tab comes back once, when the assistant is first opened here.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (!open || restoredRef.current) return;
    restoredRef.current = true;
    const { id } = kept<{ id: string | null }>(talkKey(familyId), { id: null }, "session");
    if (id && !talkId && !messages.length) void Promise.resolve().then(() => openTalk(id, true));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when first opened
  }, [open]);

  const deleteTalk = async (id: string) => {
    const { error } = await apiClient.delete(`${ADDRESS}/${id}`);
    if (error) return;
    setDesk((before) => before && { ...before, conversations: before.conversations.filter((talk) => talk.id !== id) });
    if (id === talkId) startNew();
  };

  const forget = async (id: string) => {
    const { error } = await apiClient.delete(`${ADDRESS}?memory=${id}`);
    if (!error) setDesk((before) => before && { ...before, memories: before.memories.filter((memory) => memory.id !== id) });
  };

  /** Puts words in the field to be finished or sent. */
  const write = (text: string) => {
    setInput(text);
    fieldRef.current?.focus();
  };
  const wordOf = (command: Command) => COMMANDS[command][locale === "vi" ? 0 : 1];
  const typed = /^\/([^\s]*)$/.exec(input)?.[1];
  const commands = typed === undefined ? [] : COMMAND_NAMES.filter((name) => (desk?.can_edit || !FOR_EDITORS.includes(name)) && wordOf(name).startsWith(toPlain(typed)));

  useEffect(() => {
    // What the browser can do is known only in the browser.
    void Promise.resolve().then(() => setEngines(enginesHere(locale)));
  }, [locale]);
  useEffect(() => () => listeningRef.current?.stop(), []);
  // Folded into the bubble, or on another page on a phone, it stops listening: nobody sees that it still hears.
  useEffect(() => {
    if (open) return;
    listeningRef.current?.stop();
    listeningRef.current = null;
  }, [open]);

  const stopHearing = () => {
    listeningRef.current?.stop();
    listeningRef.current = null;
  };
  const hear = async (how: Engine) => {
    keep(VOICE, { how });
    setChoosing(false);
    setProblem(null);
    setHearing("loading");
    const before = input.trim() ? `${input.trim()} ` : "";
    listeningRef.current = await listen(how, locale, {
      onText: ({ text }) => setInput(`${before}${text}`),
      onProgress: (got, total) => setLoaded([got, total]),
      onListening: () => {
        setLoaded(null);
        setHearing("on");
      },
      onEnd: (why) => {
        listeningRef.current = null;
        setHearing(null);
        setLoaded(null);
        if (why) setProblem(t(`voice.problem.${why}`));
        fieldRef.current?.focus();
      },
    });
  };
  const onMic = () => {
    if (hearing) return stopHearing();
    const chosen = kept<{ how?: Engine }>(VOICE, {}).how;
    if (chosen && engines.includes(chosen)) return void hear(chosen);
    if (engines.length === 1) return void hear(engines[0]);
    setChoosing((now) => !now);
  };

  const choosePicture = async (file: File | undefined) => {
    if (pictureRef.current) pictureRef.current.value = "";
    if (!file) return;
    const small = await shrinkPicture(file);
    if (!small) return setProblem(t("problem.PICTURE_UNREADABLE"));
    setProblem(null);
    setPicture(small);
    fieldRef.current?.focus();
  };

  const ask = async (text: string) => {
    const message = text.trim();
    const sent = picture;
    if (hearing) {
      setSendWhenHeard(true);
      return stopHearing();
    }
    if ((!message && !sent) || asking || reading) return;
    const talk = shownRef.current;
    setAsking(true);
    onBusy(true);
    setProblem(null);
    setInput("");
    setPicture(null);
    setMessages((list) => [...list, { role: "user", content: message, proposals: [], ...(sent && { picture: sent }) }]);
    const { data, error } = await askInPieces({ message, conversation_id: talkId, viewing, ...(sent && { picture: sent }) }, (text) => talk === shownRef.current && setDraft(text));
    onBusy(false);
    // The answer is stored with its own talk and can be opened from the list.
    if (talk !== shownRef.current) return void loadTalks();
    setDraft(null);
    setAsking(false);
    if (!openRef.current) onNews();
    if (!data) {
      const known = PROBLEMS.find((code) => code === error?.code);
      setProblem(t(`problem.${known ?? "UNAVAILABLE"}`));
      // Not lost: it can be sent again.
      setMessages((list) => list.slice(0, -1));
      setInput(message);
      setPicture(sent);
      return;
    }
    setMessages((list) => [...list.slice(0, -1), { ...list[list.length - 1], content: data.asked ?? message }, { role: "assistant", content: data.reply, source: data.source, proposals: data.proposals }]);
    if (data.left !== null) setLeft(data.left);
    setTalkId(data.conversation_id);
    // Also what it was just asked to remember.
    void loadTalks();
  };

  // Sent while it was still listening: it is sent once the last words have come.
  useEffect(() => {
    if (hearing || !sendWhenHeard) return;
    void Promise.resolve().then(() => {
      setSendWhenHeard(false);
      void ask(input);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when listening has ended
  }, [hearing, sendWhenHeard]);

  /** Remembered with the talk, so that opening it again does not offer the same change. */
  const finish = (id: string, done: Done) => {
    setMessages((list) => list.map((message) => ({ ...message, proposals: message.proposals.map((proposal) => (proposal.id === id ? { ...proposal, done } : proposal)) })));
    if (talkId) writingRef.current = writingRef.current.then(() => apiClient.patch(`${ADDRESS}/${talkId}`, { proposal_id: id, done }));
  };

  const save = async (list: Proposal[]) => {
    let current = all;
    for (const proposal of list) {
      if (waitingFor(proposal, picks, current)) break;
      setSaving(proposal.id);
      const result = await saveProposal(proposal, picks, current);
      if ("error" in result) {
        const code = (["PLAN_LIMIT", "CONFLICT", "CHANGED", "FORBIDDEN", "UNCHANGED", "TOO_MANY", "LINKED", "LINE", "PARENTS", "GRAVES"] as const).find((known) => known === result.error);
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

  const undo = async (proposal: Extract<Proposal, { kind: "many" }>) => {
    setSaving(proposal.id);
    const result = await undoMany(proposal);
    setErrors(({ [proposal.id]: _before, ...rest }) => ("error" in result ? { ...rest, [proposal.id]: t(`saveError.${result.error === "CHANGED" ? "CHANGED" : "OTHER"}`) } : rest));
    if (!("error" in result)) finish(proposal.id, result);
    setSaving(null);
    router.refresh();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(input);
  };

  const iconButton = "inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800";

  return (
    <div
      hidden={!open}
      data-mode={mode}
      className={`no-export [&[hidden]]:hidden ${full ? "fixed inset-0 z-[90] flex justify-end bg-stone-950/40 lg:left-auto lg:w-md lg:border-l lg:border-stone-200 lg:bg-transparent dark:lg:border-stone-700" : "contents"}`}
      onClick={(event) => full && event.target === event.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal={modal}
        aria-label={t("title")}
        style={full || !wide ? undefined : { right: spot.right, bottom: spot.bottom }}
        className={
          full
            ? "flex h-dvh w-full flex-col bg-stone-50 shadow-2xl sm:max-w-md dark:bg-stone-900"
            : // A sheet from the bottom on a phone; on a computer a window that is moved by its title and sized from its corner.
              "fixed inset-x-0 bottom-0 z-[90] flex h-[75dvh] flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-stone-50 shadow-2xl lg:inset-x-auto lg:h-[min(40rem,calc(100dvh-2rem))] lg:max-h-[calc(100dvh-1rem)] lg:min-h-80 lg:w-[26rem] lg:min-w-80 lg:max-w-[calc(100vw-1rem)] lg:resize lg:rounded-2xl dark:border-stone-700 dark:bg-stone-900"
        }
      >
        <header
          onPointerDown={grab}
          onPointerMove={drag}
          onPointerUp={drop}
          onPointerCancel={drop}
          className={`flex items-center gap-1 border-b border-stone-200 bg-white px-3 py-2 dark:border-stone-700 dark:bg-stone-900 ${!full ? "lg:cursor-move lg:select-none" : ""}`}
        >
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
          <button type="button" onClick={changeMode} aria-label={t(full ? "restore" : "maximize")} title={t(full ? "restore" : "maximize")} aria-pressed={full} className={iconButton}>
            {full ? <ArrowsIn weight="bold" className="size-5" aria-hidden="true" /> : <ArrowsOut weight="bold" className="size-5" aria-hidden="true" />}
          </button>
          <button type="button" onClick={onClose} aria-label={t("close")} title={t("close")} className={iconButton}>
            <Minus weight="bold" className="size-5" aria-hidden="true" />
          </button>
        </header>

        {showTalks ? (
          <div className="flex-1 overflow-y-auto">
          <ul className="divide-y divide-stone-200 dark:divide-stone-800">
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
          <section aria-labelledby="remembered" className="border-t border-stone-200 dark:border-stone-700">
            <h3 id="remembered" className="px-4 pt-4 text-base font-semibold text-stone-900 dark:text-stone-100">{t("remembered")}</h3>
            <p className="px-4 pb-2 pt-1 text-sm text-stone-600 dark:text-stone-300">{t("rememberedHint")}</p>
            <ul className="divide-y divide-stone-200 dark:divide-stone-800">
              {desk?.memories.map((memory) => (
                <li key={memory.id} className="flex items-center pr-2">
                  <p className="min-w-0 flex-1 break-words px-4 py-3 text-base text-stone-800 dark:text-stone-100">{memory.content}</p>
                  <button type="button" onClick={() => void forget(memory.id)} aria-label={t("forget", { content: memory.content })} className={iconButton}>
                    <Trash weight="duotone" className="size-5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
              {messages.length === 0 && (
                <div className="space-y-3 pt-4">
                  <p className="text-base text-stone-700 dark:text-stone-200">{t("intro")}</p>
                  {desk?.suggestions.map(({ kind, name = "", date = "" }) => (
                    <button key={`${kind}${name}`} type="button" onClick={() => write(t(`suggest.${kind}`, { name, date }))} className="block min-h-11 w-full rounded-2xl border border-stone-200 bg-white p-3.5 text-left text-base text-stone-800 hover:border-teal-400 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100">
                      {t(`suggest.${kind}`, { name, date })}
                    </button>
                  ))}
                  <p className="text-sm text-stone-600 dark:text-stone-300">{t("slashHint")}</p>
                </div>
              )}
              {messages.map((message, index) => {
                const open = message.proposals.filter(({ done }) => !done);
                const { words, picture: letters } = message.role === "user" ? splitPicture(message.content) : { words: message.content, picture: null };
                return (
                  <div key={index} className="space-y-3">
                    {message.picture && (
                      // eslint-disable-next-line @next/next/no-img-element -- a picture made in this browser, never on a server
                      <img src={message.picture} alt={t("pictureSent")} className="ml-auto max-h-48 w-auto max-w-[70%] rounded-2xl border border-stone-200 object-contain dark:border-stone-700" />
                    )}
                    {words && (
                      <div className={`w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-base ${message.role === "user" ? "ml-auto bg-teal-700 text-white" : "bg-white text-stone-800 shadow-sm dark:bg-stone-800 dark:text-stone-100"}`}>
                        {words}
                      </div>
                    )}
                    {letters !== null && (
                      <details className="ml-auto w-fit max-w-[88%] rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-base text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200">
                        <summary className="cursor-pointer font-medium">{t("pictureRead")}</summary>
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm">{letters}</p>
                      </details>
                    )}
                    {message.proposals.map((proposal) => (
                      <ProposalCard
                        key={proposal.id}
                        proposal={proposal}
                        all={all}
                        picks={picks}
                        onPick={(key, id) => setPicks((before) => ({ ...before, [key]: id }))}
                        onSave={() => void save([proposal])}
                        onUndo={() => proposal.kind === "many" && void undo(proposal)}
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
              {asking && draft && (
                <div data-testid="assistant-draft" className="w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl bg-white px-4 py-2.5 text-base text-stone-800 shadow-sm dark:bg-stone-800 dark:text-stone-100">
                  {draft}
                  <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-teal-600 align-middle" aria-hidden="true" />
                </div>
              )}
              {asking && !draft && (
                <p className="flex w-fit items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-base text-stone-600 shadow-sm dark:bg-stone-800 dark:text-stone-300">
                  <CircleNotch className="size-5 animate-spin" aria-hidden="true" />
                  {messages[messages.length - 1]?.picture ? t("readingPicture") : t("thinking")}
                </p>
              )}
              {problem && <p role="alert" className="rounded-2xl bg-rose-50 p-3 text-base text-rose-800 dark:bg-rose-900/30 dark:text-rose-200">{problem}</p>}
              <div ref={bottomRef} />
            </div>
            <form onSubmit={submit} className="border-t border-stone-200 bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-stone-700 dark:bg-stone-900">
              {commands.length > 0 && (
                <ul aria-label={t("commands")} className="mb-2 max-h-64 overflow-y-auto rounded-2xl border border-stone-200 dark:border-stone-700">
                  {commands.map((name) => (
                    <li key={name}>
                      <button type="button" onClick={() => write(`/${wordOf(name)} `)} className="flex min-h-11 w-full items-baseline gap-3 px-3 py-2 text-left text-base hover:bg-stone-100 dark:hover:bg-stone-800">
                        <span className="w-20 shrink-0 font-semibold text-teal-700 dark:text-teal-300">/{wordOf(name)}</span>
                        <span className="text-stone-700 dark:text-stone-200">{t(`commandHint.${name}`)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {picture && (
                <div className="relative mb-2 w-fit">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a picture made in this browser, never on a server */}
                  <img src={picture} alt={t("pictureChosen")} className="max-h-28 rounded-xl border border-stone-200 dark:border-stone-700" />
                  <button type="button" onClick={() => setPicture(null)} aria-label={t("pictureRemove")} className="absolute -right-2 -top-2 inline-flex size-8 items-center justify-center rounded-full bg-stone-800 text-white shadow">
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              )}
              {choosing && (
                <div className="mb-2 space-y-2 rounded-2xl border border-stone-200 p-3 dark:border-stone-700">
                  <p className="text-sm font-medium text-stone-800 dark:text-stone-100">{t("voice.choose")}</p>
                  {engines.map((how) => (
                    <button key={how} type="button" onClick={() => void hear(how)} className="block min-h-11 w-full rounded-xl border border-stone-200 p-3 text-left hover:border-teal-400 dark:border-stone-700">
                      <span className="block text-base font-medium text-stone-800 dark:text-stone-100">{t(`voice.${how}`)}</span>
                      <span className="block text-sm text-stone-600 dark:text-stone-300">{t(`voice.${how}Hint`)}</span>
                    </button>
                  ))}
                </div>
              )}
              {hearing && (
                <p className="mb-2 flex items-center gap-2 text-sm text-stone-600 dark:text-stone-300" aria-live="polite">
                  {hearing === "loading" ? <CircleNotch className="size-4 animate-spin" aria-hidden="true" /> : <span className="size-2.5 animate-pulse rounded-full bg-rose-600" aria-hidden="true" />}
                  {hearing === "on" ? t("voice.listening") : loaded && loaded[1] > 0 ? t("voice.downloading", { got: Math.round(loaded[0] / 1e6), total: Math.round(loaded[1] / 1e6) }) : t("voice.starting")}
                  {hearing === "on" && engines.length > 1 && (
                    <button type="button" onClick={() => (stopHearing(), setChoosing(true))} className="ml-auto underline">
                      {t("voice.change")}
                    </button>
                  )}
                </p>
              )}
              <div className="flex items-end gap-2">
                <input ref={pictureRef} type="file" accept="image/*" hidden data-testid="assistant-picture" onChange={(event) => void choosePicture(event.target.files?.[0])} />
                <button type="button" onClick={() => pictureRef.current?.click()} disabled={asking || reading} aria-label={t("pictureAdd")} title={t("pictureAdd")} className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100 disabled:opacity-50 dark:text-stone-300 dark:hover:bg-stone-800">
                  <Camera className="size-6" aria-hidden="true" />
                </button>
                {engines.length > 0 && (
                  <button
                    type="button"
                    onClick={onMic}
                    disabled={asking || reading}
                    aria-label={hearing ? t("voice.stop") : t("voice.start")}
                    aria-pressed={hearing !== null}
                    title={hearing ? t("voice.stop") : t("voice.start")}
                    className={`inline-flex size-12 shrink-0 items-center justify-center rounded-xl disabled:opacity-50 ${hearing ? "bg-rose-600 text-white" : "text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"}`}
                  >
                    {hearing ? <Stop weight="fill" className="size-5" aria-hidden="true" /> : <Microphone className="size-6" aria-hidden="true" />}
                  </button>
                )}
                <textarea
                  ref={fieldRef}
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
                <button type="submit" disabled={asking || reading || (!input.trim() && !picture)} aria-label={t("send")} className="btn-primary size-12 shrink-0 justify-center px-0 disabled:opacity-50">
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
