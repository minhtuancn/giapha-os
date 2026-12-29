// apps/web/app/families/new/WizardClient.tsx
'use client'

import { useState, useEffect } from 'react'
import { useHydrated } from '@/hooks/useClientValue'
import { useRouter } from 'next/navigation'
import { createFamily, checkSlugAvailable } from './actions'
import { WizardData, WIZARD_DRAFT_KEY, getDefaultFamilyName, validateStep } from './wizardHelpers'
import { selectFamily } from '@/utils/family/selection'
import { slugify } from '@/utils/slugify'
import {ArrowLeft, ArrowRight, Check, CircleNotch} from "@phosphor-icons/react/ssr"
import { useTranslations } from 'next-intl'

const EMPTY_DATA: WizardData = {
  type: '',
  name: '',
  slug: '',
  description: '',
  founderName: '',
  founderGender: '',
  founderBirthYear: '',
  founderDeathYear: '',
  inviteEmails: '',
}

function readDraft(): WizardData {
  try {
    const saved = localStorage.getItem(WIZARD_DRAFT_KEY)
    if (saved) return { ...EMPTY_DATA, ...JSON.parse(saved) }
  } catch {}
  return EMPTY_DATA
}

/** The draft is in localStorage, so the form exists only in the browser. */
export default function WizardClient({ userName }: { userName: string }) {
  return useHydrated() ? <Wizard userName={userName} /> : null
}

function Wizard({ userName }: { userName: string }) {
  const t = useTranslations('families.create')
  const typeOptions = [
    { value: 'noi', label: t('typeNoi'), desc: t('typeNoiDescription') },
    { value: 'ngoai', label: t('typeNgoai'), desc: t('typeNgoaiDescription') },
    { value: 'vo_chong', label: t('typeSpouse'), desc: t('typeSpouseDescription') },
    { value: 'custom', label: t('typeCustom'), desc: t('typeCustomDescription') },
  ]
  const stepLabels = [t('stepType'), t('stepDetails'), t('stepFounder'), t('stepInvite')]
  const router = useRouter()
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [data, setData] = useState<WizardData>(readDraft)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checked, setChecked] = useState<{ slug: string; free: boolean } | null>(null)
  const slugStatus = !data.slug
    ? 'idle'
    : checked?.slug !== data.slug
      ? 'checking'
      : checked.free ? 'free' : 'taken'

  // Save draft to localStorage on every change
  useEffect(() => {
    try {
      localStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify(data))
    } catch {}
  }, [data])

  // Check slug availability with debounce
  useEffect(() => {
     
    const slug = data.slug
    if (!slug) return
    const timer = setTimeout(async () => {
      const free = await checkSlugAvailable(slug)
      setChecked({ slug, free })
    }, 500)
    return () => clearTimeout(timer)
  }, [data.slug])

  function update(field: keyof WizardData, value: string) {
    setData(d => {
      const next = { ...d, [field]: value }
      // Auto-sync slug when name changes (only if slug hasn't been manually edited)
      if (field === 'name' && d.slug === slugify(d.name)) {
        next.slug = slugify(value)
      }
      // Suggest a name for the chosen type until there is one
      if (field === 'type' && d.name === '') {
        const suggested = getDefaultFamilyName(next.type, userName, {
          noi: t('typeNoi'),
          ngoai: t('typeNgoai'),
          vo_chong: t('typeSpouse'),
        })
        if (suggested) return { ...next, name: suggested, slug: slugify(suggested) }
      }
      return next
    })
    setError('')
  }

  function goNext() {
    const err = validateStep(step, data)
    if (err) { setError(t(err)); return }
    if (step === 2 && slugStatus === 'taken') { setError(t('urlTaken')); return }
    setError('')
    setStep(s => (s + 1) as typeof step)
  }

  function goBack() {
    setError('')
    setStep(s => (s - 1) as typeof step)
  }

  async function handleSubmit(withInvitations: boolean) {
    const err = validateStep(step, data)
    if (err) { setError(t(err)); return }
    if (slugStatus === 'taken') { setError(t('urlTaken')); return }
    if (slugStatus === 'checking') { setError(t('urlCheckingError')); return }

    setLoading(true)
    const result = await createFamily({
      name: data.name,
      slug: data.slug || slugify(data.name),
      description: data.description,
      founder: {
        name: data.founderName,
        gender: data.founderGender,
        birthYear: data.founderBirthYear,
        deathYear: data.founderDeathYear,
      },
      inviteEmails: withInvitations ? data.inviteEmails : '',
    })
    setLoading(false)

    if (result.error || !result.familyId) { setError(result.error ?? ''); return }

    localStorage.removeItem(WIZARD_DRAFT_KEY)
    selectFamily(result.familyId)
    // Invitation links are shared by hand, so show them right away
    router.push(result.invited ? '/dashboard/settings/invitations' : `/f/${result.slug}/dashboard`)
  }

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Progress */}
        <div className="flex items-center gap-2 mb-8">
          {stepLabels.map((label, i) => (
            <div key={label} className="flex items-center gap-2 flex-1">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                step > i + 1 ? 'bg-emerald-500 text-white' :
                step === i + 1 ? 'bg-teal-600 text-white' :
                'bg-stone-200 dark:bg-stone-700 text-stone-500 dark:text-stone-400'
              }`}>
                {step > i + 1 ? <Check size={12} /> : i + 1}
              </div>
              <span className={`text-xs hidden sm:block ${step === i + 1 ? 'text-stone-700 dark:text-stone-200 font-medium' : 'text-stone-500'}`}>
                {label}
              </span>
              {i < 3 && <div className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />}
            </div>
          ))}
        </div>

        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-6 shadow-sm">
          {/* Step 1 */}
          {step === 1 && (
            <div>
              <h1 className="text-xl font-bold text-stone-800 dark:text-stone-100 mb-1">{t('typeTitle')}</h1>
              <p className="text-sm text-stone-500 mb-6 dark:text-stone-400">{t('typeDescription')}</p>
              <div className="grid grid-cols-2 gap-3">
                {typeOptions.map(opt => (
                  <button
                    type="button"
                    key={opt.value}
                    onClick={() => update('type', opt.value)}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      data.type === opt.value
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20'
                        : 'border-stone-200 dark:border-stone-600 hover:border-teal-300 dark:hover:border-teal-800'
                    }`}
                  >
                    <div className="font-semibold text-sm text-stone-800 dark:text-stone-100">{opt.label}</div>
                    <div className="text-xs text-stone-500 mt-1 dark:text-stone-400">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <div>
              <h1 className="text-xl font-bold text-stone-800 dark:text-stone-100 mb-1">{t('detailsTitle')}</h1>
              <p className="text-sm text-stone-500 mb-6 dark:text-stone-400">{t('detailsDescription')}</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">{t('name')}</label>
                  <input
                    type="text"
                    value={data.name}
                    onChange={e => update('name', e.target.value)}
                    placeholder={t('namePlaceholder')}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">
                    {t('url')}
                    {slugStatus === 'checking' && <span className="ml-2 text-xs text-stone-500 dark:text-stone-400">{t('urlChecking')}</span>}
                    {slugStatus === 'free' && <span className="ml-2 text-xs text-emerald-600">{t('urlAvailable')}</span>}
                    {slugStatus === 'taken' && <span className="ml-2 text-xs text-rose-500">{t('urlUsed')}</span>}
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-sm text-stone-500 dark:text-stone-400 shrink-0">/f/</span>
                    <input
                      type="text"
                      value={data.slug}
                      onChange={e => update('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                      className="flex-1 px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">{t('shortDescription')}</label>
                  <textarea
                    value={data.description}
                    onChange={e => update('description', e.target.value)}
                    rows={2}
                    placeholder={t('descriptionPlaceholder')}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 3 */}
          {step === 3 && (
            <div>
              <h1 className="text-xl font-bold text-stone-800 dark:text-stone-100 mb-1">{t('founderTitle')}</h1>
              <p className="text-sm text-stone-500 mb-6 dark:text-stone-400">{t('founderDescription')}</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">{t('fullName')}</label>
                  <input
                    type="text"
                    value={data.founderName}
                    onChange={e => update('founderName', e.target.value)}
                    placeholder={t('founderPlaceholder')}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">{t('gender')}</label>
                    <select
                      value={data.founderGender}
                      onChange={e => update('founderGender', e.target.value)}
                      className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      <option value="">--</option>
                      <option value="male">{t('male')}</option>
                      <option value="female">{t('female')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">{t('birthYear')}</label>
                    <input
                      type="number"
                      value={data.founderBirthYear}
                      onChange={e => update('founderBirthYear', e.target.value)}
                      placeholder="VD: 1920"
                      min="1000" max={new Date().getFullYear()}
                      className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">{t('deathYear')}</label>
                    <input
                      type="number"
                      value={data.founderDeathYear}
                      onChange={e => update('founderDeathYear', e.target.value)}
                      placeholder="VD: 1990"
                      min="1000" max={new Date().getFullYear()}
                      className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4 */}
          {step === 4 && (
            <div>
              <h1 className="text-xl font-bold text-stone-800 dark:text-stone-100 mb-1">{t('inviteTitle')}</h1>
              <p className="text-sm text-stone-500 mb-6 dark:text-stone-400">{t('inviteDescription')}</p>
              <div>
                <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">
                  {t('emails')}
                </label>
                <textarea
                  value={data.inviteEmails}
                  onChange={e => update('inviteEmails', e.target.value)}
                  rows={4}
                  placeholder={"nguyen.van.a@example.com\ntran.thi.b@example.com"}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none font-mono text-sm"
                />
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-2">
                {t('inviteHelp')}
              </p>
            </div>
          )}

          {/* Error */}
          {error && (
            <p className="mt-4 text-sm text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-stone-100 dark:border-stone-700">
            <button
              type="button"
              onClick={step === 1 ? () => router.push('/families') : goBack}
              className="flex min-h-11 items-center gap-2 text-sm text-stone-500 hover:text-stone-700 dark:hover:text-stone-200 transition-colors dark:text-stone-400"
            >
              <ArrowLeft weight="bold" size={16} />
              {step === 1 ? t('cancel') : t('back')}
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={goNext}
                className="flex items-center gap-2 px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {t('next')} <ArrowRight weight="bold" size={16} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                disabled={loading || slugStatus === 'taken' || slugStatus === 'checking'}
                className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {loading ? <CircleNotch size={16} className="animate-spin" /> : <Check size={16} />}
                {loading ? t('creating') : t('submit')}
              </button>
            )}
          </div>

          {/* Skip step 3/4 */}
          {(step === 3 || step === 4) && (
            <div className="text-center mt-3">
              <button
                type="button"
                onClick={step === 4 ? () => handleSubmit(false) : goNext}
                className="text-xs text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 underline"
              >
                {step === 4 ? t('skipAndCreate') : t('skip')}
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
