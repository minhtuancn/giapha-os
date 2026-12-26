"use client";

import { apiClient } from "@/utils/api/client";
import {Robot, CircleNotch, PaperPlane, X} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface AIChatModalProps {
  open: boolean;
  onClose: () => void;
  contextName?: string;
}

/** Every opening starts a new conversation. */
export default function AIChatModal({ open, ...props }: AIChatModalProps) {
  return open ? <AIChat {...props} /> : null;
}

function AIChat({ onClose, contextName }: Omit<AIChatModalProps, "open">) {
  const t = useTranslations("dashboardWorkflow");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;
    setLoading(true);
    setError(null);
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");

    try {
      const res = await apiClient.post("/api/v1/ai/chat", { message: text, history: messages });
      if (res.error) throw new Error(res.error.message || "Chat failed");
      const data = res.data as { reply: string };
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("unexpectedError"));
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: t("assistantUnavailable") },
      ]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, t]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-white dark:bg-stone-800 rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-700 w-full max-w-lg h-[80vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100 dark:border-stone-700">
          <div className="flex items-center gap-2">
            <Robot weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
            <span className="font-semibold text-stone-800 dark:text-stone-100">
              {t("assistantTitle")}
            </span>
            {contextName && (
              <span className="text-xs text-stone-400">· {contextName}</span>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-600 transition-colors dark:hover:text-stone-300"
            aria-label={t("closeDialog")}
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {messages.length === 0 && !loading && (
            <div className="text-center text-stone-400 text-sm py-10">
              {t("assistantPrompt")}
            </div>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${
                  m.role === "user"
                    ? "bg-teal-600 text-white rounded-br-sm"
                    : "bg-stone-100 dark:bg-stone-700 text-stone-800 dark:text-stone-100 rounded-bl-sm"
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-stone-100 dark:bg-stone-700 rounded-2xl rounded-bl-sm px-3 py-2">
                <CircleNotch className="size-4 animate-spin text-stone-500 dark:text-stone-400" />
              </div>
            </div>
          )}
          {error && (
            <p className="text-xs text-rose-500 text-center">{error}</p>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-stone-100 dark:border-stone-700 p-3">
          <div className="flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder={t("askQuestion")}
              className="flex-1 px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none"
            />
            <button
              onClick={handleSend}
              disabled={loading || !input.trim()}
              className="p-2 rounded-xl bg-teal-600 text-white hover:bg-teal-700 transition-colors disabled:opacity-50"
              aria-label={t("sendMessage")}
            >
              <PaperPlane weight="duotone" className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
