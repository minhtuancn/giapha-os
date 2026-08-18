import type { ReactNode } from "react";

/**
 * ToolCard — shared card frame for tool pages (tu vi, feng shui, calendar).
 * Standardized heritage-modern styling with clear borders and hover polish.
 */
export default function ToolCard({
  icon,
  title,
  desc,
  children,
  className = "",
}: {
  icon?: ReactNode;
  title?: string;
  desc?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 shadow-sm hover:shadow-md transition-shadow p-5 sm:p-6 ${className}`}>
      {(title || icon) && (
        <div className="mb-4 flex items-start gap-3">
          {icon && (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-300">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            {title && (
              <h2 className="font-serif text-base font-bold text-stone-800 dark:text-stone-100 leading-tight">
                {title}
              </h2>
            )}
            {desc && (
              <p className="mt-0.5 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                {desc}
              </p>
            )}
          </div>
        </div>
      )}
      {children}
    </section>
  );
}
