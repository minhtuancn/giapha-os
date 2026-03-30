// apps/web/app/families/loading.tsx
export default function Loading() {
  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-6 sm:p-8">
      <div className="max-w-5xl mx-auto animate-pulse">
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="h-8 w-48 bg-stone-200 dark:bg-stone-700 rounded mb-2" />
            <div className="h-4 w-32 bg-stone-200 dark:bg-stone-700 rounded" />
          </div>
          <div className="h-9 w-36 bg-stone-200 dark:bg-stone-700 rounded-lg" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5 h-28" />
          ))}
        </div>
      </div>
    </main>
  )
}
