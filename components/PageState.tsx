"use client";

/** While the contents of a page are fetched. */
export function PageLoading({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-12 text-base text-stone-600 dark:text-stone-300">
      <span className="size-8 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" aria-hidden="true" />
      {label}
    </div>
  );
}

/** When they could not be fetched. */
export function PageFailed({ message, retry, onRetry }: { message: string; retry: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-800 dark:bg-rose-900/30">
      <p className="text-base text-rose-800 dark:text-rose-200">{message}</p>
      <button type="button" onClick={onRetry ?? (() => window.location.reload())} className="btn mt-3 min-h-11">
        {retry}
      </button>
    </div>
  );
}
