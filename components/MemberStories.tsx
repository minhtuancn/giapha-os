"use client";

import { useDates } from "@/components/DisplayProvider";
import { useTranslations } from "next-intl";
import { useLoad } from "@/hooks/useLoad";
import { useState, useCallback } from "react";
import {Plus, PencilSimple, Trash, Chat, Clock} from "@phosphor-icons/react"
import { customFetch } from "@/utils/api/fetch";

interface MemberStoriesProps {
  personId: string;
  canEdit: boolean;
  currentUserId?: string;
}

export default function MemberStories({ personId, canEdit, currentUserId }: MemberStoriesProps) {
  const show = useDates();
  const t = useTranslations("memberDetail.stories");
  const [stories, setStories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const fetchStories = useCallback(async () => {
    try {
      const res = await customFetch(`/api/v1/stories?person_id=${personId}`);
      if (res.ok) {
        const data = await res.json();
        setStories(data.stories || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [personId]);

  useLoad(fetchStories);

  const handleSubmit = async () => {
    if (!content.trim()) return;

    try {
      let res;
      if (editingId) {
        res = await customFetch(`/api/v1/stories/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, content }),
        });
      } else {
        res = await customFetch("/api/v1/stories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ person_id: personId, title, content }),
        });
      }

      if (res.ok) {
        setIsAdding(false);
        setEditingId(null);
        setTitle("");
        setContent("");
        fetchStories();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t("confirmDelete"))) return;
    try {
      const res = await customFetch(`/api/v1/stories/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchStories();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEdit = (story: any) => {
    setEditingId(story.id);
    setTitle(story.title || "");
    setContent(story.content);
    setIsAdding(true);
  };

  if (loading) {
    return <div className="animate-pulse h-20 bg-stone-100 dark:bg-stone-700 rounded-lg" />;
  }

  return (
    <div className="space-y-4 mt-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold flex items-center gap-2 text-stone-800 dark:text-stone-100">
          <Chat weight="duotone" className="size-5 text-amber-600 dark:text-amber-400" />
          {t("title")}
        </h3>
        {canEdit && !isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 rounded-lg hover:bg-teal-100 transition-colors dark:hover:bg-teal-900/40"
          >
            <Plus className="size-4" />
            {t("add")}
          </button>
        )}
      </div>

      {isAdding && (
        <div className="bg-white dark:bg-stone-800 p-4 rounded-xl border border-stone-200 dark:border-stone-700 shadow-sm space-y-3">
          <input
            type="text"
            placeholder={t("titlePlaceholder")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <textarea
            placeholder={t("contentPlaceholder")}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={4}
            className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setIsAdding(false);
                setEditingId(null);
                setTitle("");
                setContent("");
              }}
              className="px-4 py-2 text-sm text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-700 rounded-lg transition-colors"
            >
              {t("cancel")}
            </button>
            <button
              onClick={handleSubmit}
              disabled={!content.trim()}
              className="px-4 py-2 text-sm bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors"
            >
              {t("save")}
            </button>
          </div>
        </div>
      )}

      {stories.length === 0 && !isAdding ? (
        <p className="text-sm text-stone-500 dark:text-stone-400 text-center py-6 bg-stone-50 rounded-xl border border-dashed border-stone-200 dark:border-stone-700 dark:bg-stone-800/60">
          {t("empty")}
        </p>
      ) : (
        <div className="space-y-4">
          {stories.map((story) => {
            const isAuthor = story.author_id === currentUserId;
            const canManage = canEdit || isAuthor;

            return (
              <div key={story.id} className="bg-white dark:bg-stone-800 p-4 rounded-xl shadow-sm border border-stone-200 dark:border-stone-700">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    {story.title && (
                      <h4 className="font-semibold text-stone-800 dark:text-stone-100 mb-1">{story.title}</h4>
                    )}
                    <p className="text-stone-600 dark:text-stone-400 text-sm whitespace-pre-wrap">{story.content}</p>
                    <div className="flex items-center gap-2 mt-3 text-xs text-stone-500 dark:text-stone-500">
                      <Clock weight="duotone" className="size-3" />
                      <span>{show.day(story.created_at)}</span>
                      {story.comments?.length > 0 && (
                        <>
                          <span className="w-1 h-1 bg-stone-300 rounded-full mx-1" />
                          <span>{t("commentCount", { count: story.comments[0].count })}</span>
                        </>
                      )}
                    </div>
                  </div>
                  
                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleEdit(story)}
                        className="p-1.5 text-stone-500 dark:text-stone-500 hover:text-teal-600 rounded-md hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors dark:hover:text-teal-400"
                      >
                        <PencilSimple weight="duotone" className="size-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(story.id)}
                        className="p-1.5 text-stone-500 dark:text-stone-500 hover:text-rose-600 rounded-md hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors dark:hover:text-rose-400"
                      >
                        <Trash weight="duotone" className="size-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
