import Link from "next/link";
import { useTranslations } from "next-intl";

/** The map of the family, or that of the whole country. */
export default function MapScope({ current }: { current: "family" | "country" }) {
  const t = useTranslations("graveCare");
  const choices = [
    { id: "family", href: "/dashboard/cemetery-map", label: t("mapFamily") },
    { id: "country", href: "/dashboard/cemetery-map/country", label: t("mapCountry") },
  ];
  return (
    <div className="flex shrink-0 self-start rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-700 dark:bg-stone-900">
      {choices.map(({ id, href, label }) => (
        <Link
          key={id}
          href={href}
          aria-current={id === current ? "page" : undefined}
          className={`flex min-h-11 items-center rounded-lg px-4 text-sm font-medium ${
            id === current ? "bg-teal-600 text-white" : "text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
          }`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}
