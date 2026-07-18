import Image from "next/image";
import Link from "next/link";
import type { MouseEventHandler } from "react";

export type BrandLogoVariant = "public" | "dashboard" | "compact";

interface BrandLogoProps {
  readonly variant: BrandLogoVariant;
  readonly siteName?: string;
  readonly className?: string;
  readonly onClick?: MouseEventHandler<HTMLAnchorElement>;
}

const textClassByVariant = {
  public:
    "hidden min-[376px]:inline font-serif text-lg font-bold leading-tight text-stone-800 transition-colors group-hover:text-amber-700 dark:text-stone-200 dark:group-hover:text-amber-400",
  dashboard:
    "hidden sm:inline font-serif text-xl font-bold leading-tight text-stone-800 transition-colors group-hover:text-amber-700 dark:text-stone-100 dark:group-hover:text-amber-400 sm:text-2xl",
} as const;

export default function BrandLogo({
  variant,
  siteName = "Gia Phả OS",
  className = "",
  onClick,
}: BrandLogoProps) {
  const showText = variant !== "compact";
  const textClass = showText ? textClassByVariant[variant] : "";

  return (
    <Link
      href="/"
      aria-label={siteName}
      className={`group inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-stone-900 ${className}`}
      onClick={onClick}
    >
      <Image
        src="/icon.png"
        alt={`Biểu trưng ${siteName}`}
        width={32}
        height={32}
        sizes="32px"
        className="size-8 shrink-0 object-contain"
      />
      {showText ? <span className={textClass}>{siteName}</span> : null}
    </Link>
  );
}
