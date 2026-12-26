import { getDb } from "@/lib/db";
import { notFound } from "next/navigation";
import { Tree } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { decodeSlug } from "@/utils/slugify";
// We need to reuse the D3 tree component. It currently fetches from API, so we might need a special fetch logic or pass initialData.
// For the MVP, we just render a placeholder or a very basic view if the real PersonTree requires auth.
// Let's create a read-only container.

export default async function PublicFamilyTreePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = getDb();

  const { data: family } = await db
    .from("families")
    .select("id, name, description")
    .eq("slug", decodeSlug(slug))
    .eq("is_demo", true)
    .single();

  if (!family) {
    notFound();
  }

  // To properly render the D3 tree we would normally use `<PersonTree canEdit={false} />`.
  // However, the Tree component makes client-side API requests to /api/v1/persons which are protected by JWT.
  // Full public read-only tree requires opening up the API (which we started in Task C1 for families, but not persons/relationships yet).
  // For now, we display a beautiful coming-soon screen for the actual tree data.

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 dark:bg-stone-900">
      <header className="bg-white dark:bg-stone-800 border-b border-stone-200 dark:border-stone-700 px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/gia-pha-cong-khai" className="text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200">
            ← Quay lại
          </Link>
          <h1 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            {family.name}
          </h1>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 flex flex-col">
        <div className="flex-1 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-2xl flex items-center justify-center p-8 text-center">
          <div className="max-w-md">
            <div className="inline-flex items-center justify-center size-16 rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400 mb-6">
              <Tree weight="duotone" className="size-8" />
            </div>
            <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100 mb-4">
              Cây gia phả (Mẫu)
            </h2>
            <p className="text-stone-500 dark:text-stone-400 mb-8">
              {family.description || "Giao diện cây gia phả công khai đang được hoàn thiện. Hãy đăng ký tài khoản miễn phí để tự tạo gia phả của riêng bạn với đầy đủ tính năng tương tác."}
            </p>
            <Link 
              href="/login" 
              className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-xl text-white bg-amber-600 hover:bg-amber-700 transition-colors"
            >
              Tạo gia phả miễn phí
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
