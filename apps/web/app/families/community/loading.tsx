// apps/web/app/families/community/loading.tsx
export default function Loading() {
  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-6 sm:p-8">
      <div className="max-w-5xl mx-auto animate-pulse">
        <div className="mb-8">
          <div className="h-8 w-56 bg-stone-200 dark:bg-stone-700 rounded mb-2" />
          <div className="h-4 w-80 bg-stone-200 dark:bg-stone-700 rounded" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5 h-36" />
          ))}
        </div>
      </div>
    </main>
  )
}
