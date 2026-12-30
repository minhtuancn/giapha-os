import { Cpu } from "@phosphor-icons/react/ssr";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import AIUsage from "@/components/admin/AIUsage";
import PlatformAIForm from "@/components/PlatformAIForm";
import { modelsOn, viewModel } from "@/lib/assistant/platform";
import { planLimits } from "@/lib/assistant/quota";
import { usageOf } from "@/lib/assistant/usage";
import { getIsSuperAdmin } from "@/utils/auth/queries";

export default async function AdminAISettingsPage() {
  if (!(await getIsSuperAdmin())) redirect("/dashboard");
  const [t, limits, local, platform, on, usage] = await Promise.all([getTranslations("admin.aiSettings"), planLimits(), viewModel("local"), viewModel("platform"), modelsOn(), usageOf()]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex items-center gap-3">
        <Cpu weight="duotone" className="size-6 text-amber-600 dark:text-amber-400" />
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">{t("title")}</h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-300">{t("description")}</p>
        </div>
      </div>
      <AIUsage usage={usage} />
      <PlatformAIForm local={local} platform={platform} limits={limits} on={on} />
    </div>
  );
}
