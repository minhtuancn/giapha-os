import { ActivityFeedItem } from "@/types";
import {CalendarDots, FlowerTulip, UserPlus, Pencil, StarFour, Star} from "@phosphor-icons/react/ssr"

const ACTIVITY_ICONS: Record<string, React.ElementType> = {
  member_added: UserPlus,
  member_updated: Pencil,
  member_deceased_marked: FlowerTulip,
  family_event_created: CalendarDots,
  grave_added: Star,
  grave_updated: Pencil,
};

const ACTIVITY_COLORS: Record<string, string> = {
  member_added: "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400",
  member_updated: "bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400",
  member_deceased_marked: "bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400",
  family_event_created: "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
  grave_added: "bg-stone-50 text-stone-500 dark:bg-stone-800/60 dark:text-stone-400",
  grave_updated: "bg-stone-50 text-stone-500 dark:bg-stone-800/60 dark:text-stone-400",
};

interface ActivityFeedProps {
  items: ActivityFeedItem[];
}

export default function ActivityFeed({ items }: ActivityFeedProps) {
  if (items.length === 0) return null;

  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const Icon = ACTIVITY_ICONS[item.activity_type] ?? StarFour;
        const colorCls = ACTIVITY_COLORS[item.activity_type] ?? "bg-stone-50 text-stone-500 dark:bg-stone-800/60 dark:text-stone-400";
        const date = new Date(item.created_at);

        return (
          <li
            key={item.id}
            className="flex items-start gap-3 p-3.5 bg-white dark:bg-stone-800 rounded-xl border border-stone-100 dark:border-stone-700 shadow-sm hover:border-stone-200 dark:hover:border-stone-600 transition-colors"
          >
            <div className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${colorCls}`}>
              <Icon className="size-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-stone-800 dark:text-stone-100">{item.message}</p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                {date.toLocaleDateString("vi-VN", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
