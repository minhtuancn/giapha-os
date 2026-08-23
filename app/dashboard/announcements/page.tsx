import Link from "next/link";
import { getDefaultFamily } from "@/lib/family/default";
import { redirect } from "next/navigation";
import { ArrowRight } from "@phosphor-icons/react/ssr";

export default async function announcementsIndexPage() {
  const family = await getDefaultFamily();
  if (!family) redirect("/families");
  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto space-y-4">
        <h1 className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">Thông báo</h1>
        <p className="text-sm text-stone-500 dark:text-stone-400">Mở dashboard gia phả để xem thông báo dòng họ.</p>
        <Link href={`/f/${family.slug}/dashboard`} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition-colors">
          Mở gia phả <ArrowRight weight="duotone" className="size-4" />
        </Link>
      </div>
    </main>
  );
}
