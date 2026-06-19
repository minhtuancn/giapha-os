import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Search, Users } from "lucide-react";

export default async function CommunityPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const db = getDb();

  const { data: families } = await db
    .from("family_public_profiles")
    .select("*")
    .eq("is_listed_public", true)
    .execute();

  const familyCount = families?.length ?? 0;

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-8">
      <div>
        <h1 className="text-3xl font-serif font-bold text-slate-900 dark:text-slate-100">
          Cộng đồng dòng họ
        </h1>
        <p className="text-slate-500 mt-1">
          Khám phá và kết nối với các dòng họ trên toàn quốc
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-slate-400" />
        <input
          type="text"
          placeholder="Tìm kiếm dòng họ..."
          readOnly
          className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all"
        />
        <p className="text-xs text-slate-400 mt-1">Tính năng đang phát triển</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-blue-100 dark:border-slate-700 text-center">
          <div className="text-2xl font-bold text-blue-600">{familyCount}</div>
          <div className="text-xs text-slate-500 mt-1">Dòng họ</div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-blue-100 dark:border-slate-700 text-center">
          <div className="text-2xl font-bold text-blue-600">∞</div>
          <div className="text-xs text-slate-500 mt-1">Thành viên kết nối</div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-blue-100 dark:border-slate-700 text-center col-span-2 sm:col-span-1">
          <div className="text-2xl font-bold text-blue-600">{families?.filter((f: any) => f.founder_name).length ?? 0}</div>
          <div className="text-xs text-slate-500 mt-1">Có người sáng lập</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {families?.map((fam: any) => (
          <div key={fam.family_id} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <div className="h-24 bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-blue-900/20 dark:to-indigo-900/20 flex items-end p-4">
              <div className="size-10 rounded-full bg-white dark:bg-slate-700 shadow-sm flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold">
                {fam.display_name?.charAt(0) || "?"}
              </div>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <div className="font-bold text-slate-800 dark:text-slate-200">{fam.display_name}</div>
                {fam.region && <div className="text-xs text-slate-400">{fam.region}</div>}
              </div>
              {fam.founder_name && (
                <div className="text-xs text-slate-500">Sáng lập: {fam.founder_name}</div>
              )}
              <div className="flex gap-2">
                <button className="flex-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-500 hover:bg-blue-600 rounded-lg transition-colors">
                  Kết nối
                </button>
                <Link
                  href={`/community/${fam.family_id}`}
                  className="flex-1 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-lg transition-colors text-center"
                >
                  Xem
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>

      {(!families || families.length === 0) && (
        <div className="text-center py-12">
          <Users className="size-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-400">Chưa có dòng họ công khai nào.</p>
          <p className="text-xs text-slate-300 mt-1">Hãy kích hoạt &quot;Hiển thị công khai&quot; trong cài đặt dòng họ của bạn.</p>
        </div>
      )}
    </div>
  );
}
