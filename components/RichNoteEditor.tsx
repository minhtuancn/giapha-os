"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";

interface RichNoteEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export default function RichNoteEditor({
  value,
  onChange,
  placeholder,
}: RichNoteEditorProps) {
  const t = useTranslations("featureUi");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resolvedPlaceholder = placeholder ?? t("richNotePlaceholder");

  function insertAtCursor(before: string, after: string, defaultText: string) {
    const ta = textareaRef.current;
    if (!ta) return;

    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = value.slice(start, end) || defaultText;
    const newValue =
      value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(newValue);

    requestAnimationFrame(() => {
      ta.focus();
      const cursorPos =
        selected === defaultText
          ? start + before.length
          : start + before.length + selected.length + after.length;
      if (selected === defaultText) {
        ta.setSelectionRange(
          start + before.length,
          start + before.length + defaultText.length
        );
      } else {
        ta.setSelectionRange(cursorPos, cursorPos);
      }
    });
  }

  function insertListItem() {
    const ta = textareaRef.current;
    if (!ta) return;

    const start = ta.selectionStart;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const prefix = value.slice(lineStart, start).startsWith("- ") ? "" : "- ";

    if (prefix) {
      const newValue = value.slice(0, lineStart) + "- " + value.slice(lineStart);
      onChange(newValue);
      requestAnimationFrame(() => {
        ta.focus();
        ta.setSelectionRange(start + 2, start + 2);
      });
    } else {
      const newValue = value.slice(0, start) + "\n- " + value.slice(start);
      onChange(newValue);
      requestAnimationFrame(() => {
        ta.focus();
        ta.setSelectionRange(start + 3, start + 3);
      });
    }
  }

  const toolbarBtn =
    "px-2.5 py-1 text-sm rounded-lg border border-stone-300 bg-white dark:bg-stone-800 hover:bg-teal-50 hover:border-teal-400 text-stone-700 dark:text-stone-200 transition-colors font-medium leading-none select-none cursor-pointer dark:border-stone-600 dark:hover:bg-teal-900/30";

  return (
    <div className="flex flex-col gap-0 rounded-xl border border-stone-300 shadow-sm focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 bg-white dark:bg-stone-800 overflow-hidden transition-all dark:border-stone-600">
      {/* Toolbar */}
      <div className="flex items-center gap-1.5 px-3 py-2 border-b border-stone-200 dark:border-stone-700 bg-stone-50/80 dark:bg-stone-800/60">
        <button
          type="button"
          title={t("richNoteBoldTitle")}
          className={toolbarBtn}
          onMouseDown={(e) => {
            e.preventDefault();
            insertAtCursor("**", "**", t("richNoteBoldDefault"));
          }}
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          title={t("richNoteItalicTitle")}
          className={toolbarBtn}
          onMouseDown={(e) => {
            e.preventDefault();
            insertAtCursor("*", "*", t("richNoteItalicDefault"));
          }}
        >
          <em>I</em>
        </button>
        <button
          type="button"
          title={t("richNoteListTitle")}
          className={toolbarBtn}
          onMouseDown={(e) => {
            e.preventDefault();
            insertListItem();
          }}
        >
          • {t("richNoteList")}
        </button>
        <span className="ml-auto text-xs text-stone-500 dark:text-stone-400 leading-none">
          {t("richNoteMarkdownHelp")}
        </span>
      </div>

      {/* Textarea */}
      <textarea
        ref={textareaRef}
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={resolvedPlaceholder}
        aria-label={placeholder ?? t("richNoteAriaLabel")}
        className="w-full resize-none bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-500 dark:placeholder-stone-400 text-sm px-4 py-3 outline-none!"
      />

      {/* Footer: character count */}
      <div className="flex justify-end px-3 py-1.5 border-t border-stone-100 bg-stone-50/50 dark:border-stone-700 dark:bg-stone-800/60">
        <span className="text-xs text-stone-500 dark:text-stone-400">{t("characterCount", { count: value.length })}</span>
      </div>
    </div>
  );
}
