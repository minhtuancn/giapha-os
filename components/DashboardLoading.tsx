import { useTranslations } from "next-intl";
export default function DashboardLoading() {
  const t = useTranslations("common");
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="flex flex-col items-center gap-3">
        <div className="size-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-stone-500 dark:text-stone-400">{t("loading")}</p>
      </div>
    </div>
  );
}
