import type { ReactNode } from "react";

/** How wide the contents are: a column to read or fill in, a list, or as wide as the screen helps. */
const WIDTHS = { reading: "max-w-3xl", list: "max-w-5xl", wide: "max-w-7xl" } as const;

interface PageFrameProps {
  title: string;
  description?: ReactNode;
  width?: keyof typeof WIDTHS;
  /** Buttons beside the title. */
  actions?: ReactNode;
  children: ReactNode;
}

/** The frame of every page in the app: one title, the same space around, and contents that begin at the same edge whatever their width. */
export default function PageFrame({ title, description, width = "wide", actions, children }: PageFrameProps) {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className={`space-y-6 ${WIDTHS[width]}`}>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="title break-words">{title}</h1>
            {description && <div className="mt-1 max-w-prose text-base text-stone-600 dark:text-stone-300">{description}</div>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
        {children}
      </div>
    </main>
  );
}

/** A part of a page, with its own heading. */
export function PageSection({ id, title, description, children }: { id?: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="card-base scroll-mt-24 p-4 sm:p-6">
      <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{title}</h2>
      {description && <p className="mt-1 max-w-prose text-base text-stone-600 dark:text-stone-300">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
