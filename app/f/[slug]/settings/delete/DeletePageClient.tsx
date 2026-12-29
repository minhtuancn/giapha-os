// apps/web/app/f/[slug]/settings/delete/DeletePageClient.tsx
'use client'

import { useTranslations } from "next-intl";
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { archiveFamily, requestDeleteFamily, restoreFamily } from './actions'
import {Warning, Archive, Trash, ArrowCounterClockwise, FileArrowDown} from "@phosphor-icons/react/ssr"
import Link from 'next/link'
import { FamilyStatus } from '@/types'

interface Props {
  slug: string
  familyName: string
  familyStatus: FamilyStatus
}

export default function DeletePageClient({ slug, familyName, familyStatus }: Props) {
  const t = useTranslations("deleteFamily");
  const router = useRouter()
  const [confirmName, setConfirmName] = useState('')
  const [loading, setLoading] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  async function handleArchive() {
    setLoading('archive')
    setMessage(null)
    const result = await archiveFamily(slug)
    setLoading(null)
    if (result.error) {
      setMessage({ type: 'error', text: result.error })
    } else {
      setMessage({ type: 'success', text: t("archived") })
    }
  }

  async function handleRestore() {
    setLoading('restore')
    setMessage(null)
    const result = await restoreFamily(slug)
    setLoading(null)
    if (result.error) {
      setMessage({ type: 'error', text: result.error })
    } else {
      router.push(`/f/${slug}/dashboard`)
    }
  }

  async function handleDelete() {
    setLoading('delete')
    setMessage(null)
    const result = await requestDeleteFamily(slug, confirmName)
    setLoading(null)
    if (result.error) {
      setMessage({ type: 'error', text: result.error })
    } else {
      router.push('/families')
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-6 sm:p-8">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <Link href={`/f/${slug}/dashboard`} className="text-sm text-stone-500 dark:text-stone-400 hover:text-teal-600 transition-colors dark:hover:text-teal-400">
            ← {t("back")}
          </Link>
          <h1 className="text-2xl font-bold text-stone-800 dark:text-stone-100 mt-3">{t("title")}</h1>
          <p className="text-stone-500 text-sm mt-1 dark:text-stone-400">{t("ownerOnly")}</p>
        </div>

        {message && (
          <div className={`mb-4 px-4 py-3 rounded-lg text-sm ${
            message.type === 'error'
              ? 'bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-400'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
          }`}>
            {message.text}
          </div>
        )}

        {/* Export first */}
        <section className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5 mb-4">
          <h2 className="font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-2 mb-2">
            <FileArrowDown weight="duotone" size={16} className="text-stone-500 dark:text-stone-400" aria-hidden="true" /> {t("export")}
          </h2>
          <p className="text-sm text-stone-500 mb-3 dark:text-stone-400">
            {t("exportDescription")}
          </p>
          <Link
            href="/dashboard/data"
            className="inline-flex items-center gap-2 px-4 py-2 bg-stone-100 dark:bg-stone-700 hover:bg-stone-200 dark:hover:bg-stone-600 text-stone-700 dark:text-stone-200 text-sm rounded-lg transition-colors"
          >
            <FileArrowDown weight="duotone" size={14} aria-hidden="true" /> {t("exportGedcom")}
          </Link>
        </section>

        {/* Archive */}
        <section className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5 mb-4">
          <h2 className="font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-2 mb-2">
            <Archive weight="duotone" size={16} className="text-amber-500" aria-hidden="true" /> {t("archive")}
          </h2>
          <p className="text-sm text-stone-500 mb-4 dark:text-stone-400">
            {t("archiveDescription")}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleArchive}
              disabled={!!loading || familyStatus === 'archived'}
              className="px-4 py-2 bg-amber-100 hover:bg-teal-200 dark:bg-amber-900/30 dark:hover:bg-teal-900/50 text-amber-700 dark:text-amber-400 text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
            >
              {loading === 'archive' ? t("processing") : t("archive")}
            </button>
            {familyStatus === 'archived' && (
              <button
                type="button"
                onClick={handleRestore}
                disabled={!!loading}
                className="flex items-center gap-1.5 px-4 py-2 text-stone-500 hover:text-stone-700 text-sm transition-colors disabled:opacity-50 dark:text-stone-400 dark:hover:text-stone-200"
              >
                <ArrowCounterClockwise weight="duotone" size={14} aria-hidden="true" /> {t("restore")}
              </button>
            )}
          </div>
        </section>

        {/* Permanent delete — only show if archived */}
        {familyStatus === 'archived' && (
          <section className="bg-white dark:bg-stone-800 rounded-xl border border-rose-200 dark:border-rose-900/50 p-5">
            <h2 className="font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-2 mb-2">
              <Warning weight="duotone" size={16} aria-hidden="true" /> {t("deleteTitle")}
            </h2>
            <p className="text-sm text-stone-500 mb-4 dark:text-stone-400">
              {t.rich("deleteDescription", { strong: (chunks) => <strong>{chunks}</strong> })}
            </p>
            <p className="text-sm text-stone-600 dark:text-stone-300 mb-2">
              {t("confirmName")} <strong>{familyName}</strong>
            </p>
            <input
              type="text"
              value={confirmName}
              onChange={e => setConfirmName(e.target.value)}
              placeholder={t("namePlaceholder")}
              className="w-full px-3 py-2 border border-rose-200 dark:border-rose-900/50 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-rose-400 mb-3 text-sm"
            />
            <button
              type="button"
              onClick={handleDelete}
              disabled={!!loading || !confirmName}
              className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Trash weight="duotone" size={14} aria-hidden="true" />
              {loading === 'delete' ? t("processing") : t("delete")}
            </button>
          </section>
        )}
      </div>
    </main>
  )
}
