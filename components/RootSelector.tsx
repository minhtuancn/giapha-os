"use client";

import { Person } from "@/types";
import { useDashboard } from "./DashboardContext";
import PersonSelector from "./PersonSelector";
import { useTranslations } from "next-intl";

export default function RootSelector({
  persons,
  currentRootId,
}: {
  persons: Person[];
  currentRootId: string;
}) {
  const t = useTranslations("featureUi");
  const { setRootId } = useDashboard();

  return (
    <PersonSelector
      persons={persons}
      selectedId={currentRootId}
      onSelect={(id) => {
        if (id) setRootId(id);
      }}
      placeholder={t("rootSelectorPlaceholder")}
      label={t("rootSelectorLabel")}
      className="w-full sm:w-72"
    />
  );
}
