import type { ReactNode } from "react";

interface HeroPanelProps {
  eyebrow?: ReactNode;
  title: string;
  /** Smaller heading levels leave the page's own h1 alone. */
  as?: "h1" | "h2";
  description?: ReactNode;
  /** Large icon behind the text. */
  watermark?: ReactNode;
  children?: ReactNode;
  aside?: ReactNode;
  className?: string;
}

/** Link or button on a HeroPanel: the first one filled, the others outlined. */
export const HERO_ACTION =
  "inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
export const HERO_PRIMARY = `${HERO_ACTION} bg-white text-teal-800 hover:-translate-y-0.5`;
export const HERO_SECONDARY = `${HERO_ACTION} border border-white/40 text-white hover:bg-white/10`;

/** The green panel that opens the main pages. */
export default function HeroPanel({ eyebrow, title, as: Heading = "h1", description, watermark, children, aside, className = "" }: HeroPanelProps) {
  return (
    <section className={`relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-700 p-6 text-white shadow-lg sm:p-8 ${className}`}>
      {watermark && (
        <div className="pointer-events-none absolute -bottom-12 -right-8 text-white/10 [&>svg]:size-60" aria-hidden="true">
          {watermark}
        </div>
      )}
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          {eyebrow && <div className="text-sm font-medium text-teal-100">{eyebrow}</div>}
          <Heading className="mt-1 break-words font-serif text-2xl font-bold sm:text-3xl">{title}</Heading>
          {description && <div className="mt-2 max-w-2xl text-sm leading-relaxed text-teal-50">{description}</div>}
          {children && <div className="mt-5 flex flex-wrap gap-2">{children}</div>}
        </div>
        {aside}
      </div>
    </section>
  );
}
