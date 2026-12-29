"use client";

import { Person } from "@/types";
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslations } from "next-intl";
import {CheckCircle, Copy, DotsThreeVertical, CircleNotch} from "@phosphor-icons/react"
import Image from "next/image";
import { useState } from "react";
import DefaultAvatar from "./DefaultAvatar";
import { customFetch } from "@/utils/api/fetch";
import { readableError } from "@/utils/readableError";

interface ChildReorderListProps {
  parentId: string;
  items: Person[];
  /** Called after successful reorder to update parent state */
  onReordered?: (newOrder: Person[]) => void;
}

interface SortableChildItemProps {
  child: Person;
  index: number;
  dragHandleLabel: string;
  orderPrefix: string;
}

function SortableChildItem({ child, index, dragHandleLabel, orderPrefix }: SortableChildItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: child.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : "auto",
  };

  const t = useTranslations("childReorder");
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 p-3 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 shadow-sm transition-all ${
        isDragging ? "shadow-lg ring-2 ring-amber-400 opacity-90" : "hover:shadow"
      }`}
    >
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-stone-300 hover:text-stone-500 touch-none flex items-center dark:hover:text-stone-400"
        aria-label={dragHandleLabel}
      >
        <DotsThreeVertical weight="duotone" className="size-4" />
      </button>

      {/* Order badge */}
      <span className="shrink-0 whitespace-nowrap rounded-full bg-teal-100 px-2 py-0.5 text-teal-700 flex items-center justify-center text-xs font-bold dark:bg-teal-900/40 dark:text-teal-300">
        {orderPrefix}{index + 1}
      </span>

      {/* Avatar */}
      <div
        className={`h-8 w-8 rounded-full flex items-center justify-center text-xs text-white overflow-hidden shrink-0 ${
          child.gender === "male"
            ? "bg-sky-700"
            : child.gender === "female"
              ? "bg-rose-700"
              : "bg-stone-500"
        }`}
      >
        {child.avatar_url ? (
          <Image
            unoptimized
            src={child.avatar_url}
            alt={child.full_name}
            className="h-full w-full object-cover"
            width={32}
            height={32}
          />
        ) : (
          <DefaultAvatar gender={child.gender} />
        )}
      </div>

      {/* Name + info */}
      <div className="flex-1 min-w-0">
        <span className="text-stone-900 font-medium text-sm truncate dark:text-stone-100">{child.full_name}</span>
        <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
          {child.birth_year && <span>{t("born", { year: String(child.birth_year) })}</span>}
          {child.is_deceased && <span>· {t("deceased")}</span>}
        </div>
      </div>
    </div>
  );
}

export default function ChildReorderList({ parentId, items: initItems, onReordered }: ChildReorderListProps) {
  const t = useTranslations("childReorder");
  const [items, setItems] = useState<Person[]>(initItems);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync external updates
  if (initItems.length !== items.length) {
    setItems(initItems);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    setItems((prev) => {
      const oldIndex = prev.findIndex((p) => p.id === active.id);
      const newIndex = prev.findIndex((p) => p.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await customFetch(`/api/v1/persons/${parentId}/birth-order`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ childIds: items.map((p) => p.id) }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `HTTP ${res.status}`);
      }

      const result = await res.json();
      setSaved(true);
      if (onReordered) onReordered(items);
      setTimeout(() => setSaved(false), 3000);
      void result;
    } catch (err) {
      setError(readableError(err, t("failed")));
      setTimeout(() => setError(null), 5000);
    } finally {
      setSaving(false);
    }
  };

  const hasChanged = items.some((p, i) => p.id !== initItems[i]?.id);

  if (items.length < 2) {
    return (
      <p className="text-xs text-stone-500 dark:text-stone-400 italic">
        {t("minChildren")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-stone-500 flex items-center gap-1.5 dark:text-stone-400">
          <DotsThreeVertical weight="duotone" className="size-3.5" />
          {t("description")}
        </p>
        {hasChanged && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-xs font-medium hover:bg-teal-100 transition-colors disabled:opacity-50 dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-800 dark:hover:bg-teal-900/40"
          >
            {saving ? (
              <CircleNotch className="size-3.5 animate-spin" />
            ) : saved ? (
              <CheckCircle weight="duotone" className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="size-3.5" />
            )}
            {saving ? t("saving") : saved ? t("saved") : t("saveButton")}
          </button>
        )}
      </div>

      {error && (
        <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-2 dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
          {t("error", { error })}
        </p>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={items.map((p) => p.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {items.map((child, index) => (
              <SortableChildItem
                key={child.id}
                child={child}
                index={index}
                dragHandleLabel={t("dragHandle")}
                orderPrefix={t("orderPrefix")}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}