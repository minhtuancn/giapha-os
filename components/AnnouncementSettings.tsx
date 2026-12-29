"use client";

import { useState } from "react";
import { createAnnouncement, deleteAnnouncement } from "@/app/dashboard/settings/actions";
import AnnouncementManager from "@/components/AnnouncementManager";
import type { Announcement } from "@/types";

/** Notices from the operator to everyone who signs in. */
export default function AnnouncementSettings({ initial }: { initial: Announcement[] }) {
  const [announcements, setAnnouncements] = useState(initial);

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6">
      <AnnouncementManager
        announcements={announcements}
        onCreate={async (data) => {
          const now = new Date().toISOString();
          const added = { ...data, id: await createAnnouncement(data), content: data.content || null, created_by: null, created_at: now, updated_at: now };
          setAnnouncements((all) => (data.is_pinned ? [added, ...all] : [...all, added]));
        }}
        onDelete={async (id) => {
          await deleteAnnouncement(id);
          setAnnouncements((all) => all.filter((one) => one.id !== id));
        }}
      />
    </div>
  );
}
