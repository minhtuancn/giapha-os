"use client";

import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 dark:bg-stone-900">
      <div className="text-center space-y-4 px-4">
        <h1 className="text-6xl font-bold text-stone-300 dark:text-stone-600">404</h1>
        <h2 className="text-xl font-semibold text-stone-700 dark:text-stone-300">
          Không tìm thấy trang
        </h2>
        <p className="text-stone-500 dark:text-stone-400">
          Trang bạn tìm không tồn tại hoặc đã bị di chuyển.
        </p>
        <Link
          href="/dashboard"
          className="inline-block mt-4 px-6 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors"
        >
          Về trang chủ
        </Link>
      </div>
    </div>
  );
}
