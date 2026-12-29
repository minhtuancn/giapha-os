"use client";

import { useState } from "react";
import type { SystemSettingsConfig } from "@/types";
import ThemeSettings from "./ThemeSettings";
import LocalizationSettings from "./LocalizationSettings";
import CalendarSettings from "./CalendarSettings";
import { updatePlanLimit, setFamilyTemplate } from "@/app/admin/system-settings/actions";
import {FloppyDisk, CircleNotch, Trash, ArrowSquareOut} from "@phosphor-icons/react"
import Link from "next/link";
import { useTranslations } from "next-intl";
import { apiClient } from "@/utils/api/client";

type PlanLimits = { free: number | null; pro: number | null; enterprise: number | null };
type TemplateFamilySummary = { id: string; name: string; slug: string; memberCount: number };

const TABS = ['general', 'localization', 'calendar', 'platform', 'limits', 'community'] as const;

type TabKey = typeof TABS[number];

interface SystemSettingsFormProps {
  initialSettings: SystemSettingsConfig;
  planLimits: PlanLimits;
  templateFamilies: TemplateFamilySummary[];
}

export default function SystemSettingsForm({
  initialSettings,
  planLimits,
  templateFamilies,
}: SystemSettingsFormProps) {
  const t = useTranslations("dashboardWorkflow");
  const [activeTab, setActiveTab] = useState<TabKey>('general');
  const [settings, setSettings] = useState(initialSettings);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'success' | 'error' | null>(null);

  const updateSetting = async (category: string, field: string, value: any) => {
    const newSettings = {
      ...settings,
      [category]: { ...(settings as any)[category], [field]: value },
    };
    setSettings(newSettings as SystemSettingsConfig);

    // Sync theme changes immediately (not just DB save)
    if (category === 'general' && field === 'theme') {
      if (value === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.classList.toggle('dark', prefersDark);
        localStorage.removeItem('theme');
      } else {
        const isDark = value === 'dark';
        document.documentElement.classList.toggle('dark', isDark);
        localStorage.setItem('theme', value);
      }
      // Dispatch custom event so ThemeProvider can sync its state
      window.dispatchEvent(new Event('themechange'));
    }

    setSaving(true);
    setStatus(null);
    try {
      const res = await apiClient.put('/api/v1/settings', {
        category,
        values: { [field]: value },
      });
      if (res.error) throw new Error(res.error.message);
      setStatus('success');
      setTimeout(() => setStatus(null), 3000);
    } catch {
      setStatus('error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex flex-wrap gap-1 bg-stone-100 dark:bg-stone-800 rounded-xl p-1">
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`flex-1 min-w-[100px] px-2.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all ${
              activeTab === key
                ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-sm'
                : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 dark:text-stone-400'
            }`}
          >
            {t(`systemSettings.tabs.${key}`)}
          </button>
        ))}
      </div>

      {/* General Tab */}
      {activeTab === 'general' && (
        <div className="bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-6 space-y-4">
          <h3 className="font-semibold text-stone-800 dark:text-stone-100">{t("systemSettings.generalTitle")}</h3>
          <div>
            <label className="text-xs font-medium text-stone-500 dark:text-stone-400 uppercase tracking-wider">{t("systemSettings.siteName")}</label>
            <input
              type="text"
              value={settings.general.site_name}
              onChange={(e) => updateSetting('general', 'site_name', e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm bg-white dark:bg-stone-800 dark:border-stone-700 dark:text-stone-200"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-stone-500 dark:text-stone-400 uppercase tracking-wider">{t("theme")}</label>
            <ThemeSettings
              value={settings.general.theme}
              onChange={(v) => updateSetting('general', 'theme', v)}
            />
          </div>
        </div>
      )}

      {/* Localization Tab */}
      {activeTab === 'localization' && (
        <div className="bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-6 space-y-4">
          <h3 className="font-semibold text-stone-800 dark:text-stone-100">{t("languageAndFormat")}</h3>
          <LocalizationSettings
            locale={settings.localization.locale}
            dateFormat={settings.localization.date_format}
            numberFormat={settings.localization.number_format}
            onChange={(field, value) => updateSetting('localization', field, value)}
          />
        </div>
      )}

      {/* Calendar Tab */}
      {activeTab === 'calendar' && (
        <div className="bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-6 space-y-4">
          <h3 className="font-semibold text-stone-800 dark:text-stone-100">{t("calendarAndDates")}</h3>
          <CalendarSettings
            defaultView={settings.calendar.default_view}
            lunarEnabled={settings.calendar.lunar_enabled}
            lunarRegion={settings.calendar.lunar_region}
            onChange={(field, value) => updateSetting('calendar', field, value)}
          />
        </div>
      )}

      {/* Platform Tab — registration + feature flags */}
      {activeTab === 'platform' && (
        <div className="bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-6 space-y-4">
          <h3 className="font-semibold text-stone-800 dark:text-stone-100">{t('systemSettings.platformTitle')}</h3>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t('systemSettings.platformDescription')}</p>
          <ToggleRow
            label={t('systemSettings.registrationEnabled')}
            checked={settings.platform?.registration_enabled ?? true}
            onChange={(v) => updateSetting('platform', 'registration_enabled', v)}
          />
          <ToggleRow
            label={t('systemSettings.featureWeather')}
            checked={settings.platform?.feature_weather ?? true}
            onChange={(v) => updateSetting('platform', 'feature_weather', v)}
          />
          <ToggleRow
            label={t('systemSettings.featureNotifications')}
            checked={settings.platform?.feature_notifications ?? true}
            onChange={(v) => updateSetting('platform', 'feature_notifications', v)}
          />
          <ToggleRow
            label={t('systemSettings.featureFavorites')}
            checked={settings.platform?.feature_favorites ?? true}
            onChange={(v) => updateSetting('platform', 'feature_favorites', v)}
          />
        </div>
      )}

      {/* Limits Tab */}
      {activeTab === 'limits' && (
        <PlanLimitsTab initialLimits={planLimits} />
      )}

      {/* Community Tab */}
      {activeTab === 'community' && (
        <CommunityFamiliesTab families={templateFamilies} />
      )}

      {activeTab !== 'limits' && activeTab !== 'community' && (saving || status) && (
        <p className={`text-sm text-center ${status === 'error' ? 'text-rose-500' : 'text-stone-500 dark:text-stone-400'}`}>
          {saving ? t("saving") : status === 'success' ? t("savedSettings") : t("saveSettingsError")}
        </p>
      )}
    </div>
  );
}

// ── Tab 4: Plan Limits ────────────────────────────────────────────────────────

function PlanLimitsTab({ initialLimits }: { initialLimits: PlanLimits }) {
  const t = useTranslations("dashboardWorkflow");
  const planLabels: Record<'free' | 'pro' | 'enterprise', string> = {
    free: 'Free',
    pro: 'Pro',
    enterprise: 'Enterprise',
  };
  const [limits, setLimits] = useState({
    free: initialLimits.free?.toString() ?? '',
    pro: initialLimits.pro?.toString() ?? '',
    enterprise: initialLimits.enterprise?.toString() ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  async function handleSave() {
    setSaving(true);
    setMessage(null);

    const plans: Array<'free' | 'pro' | 'enterprise'> = ['free', 'pro', 'enterprise'];
    for (const plan of plans) {
      const raw = limits[plan].trim();
      const count = raw === '' ? null : parseInt(raw, 10);
      if (raw !== '' && (isNaN(count!) || count! < 0)) {
        setMessage({ type: 'error', text: t("systemSettings.invalidPlanLimit", { plan }) });
        setSaving(false);
        return;
      }
      const result = await updatePlanLimit(plan, count);
      if (result.error) {
        setMessage({ type: 'error', text: result.error });
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    setMessage({ type: 'success', text: t("systemSettings.planLimitSaved") });
  }

  return (
    <div className="bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-6 space-y-4">
      <h3 className="font-semibold text-stone-800 dark:text-stone-100">{t("systemSettings.planLimits")}</h3>
      <p className="text-sm text-stone-500 dark:text-stone-400">
        {t("systemSettings.planLimitsDescription")}
      </p>

      {message && (
        <div className={`px-4 py-2 rounded-lg text-sm ${
          message.type === 'error'
            ? 'bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-400'
            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
        }`}>
          {message.text}
        </div>
      )}

      <div className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 divide-y divide-stone-100 dark:divide-stone-700">
        {(['free', 'pro', 'enterprise'] as const).map(plan => (
          <div key={plan} className="flex items-center gap-4 p-4">
            <span className="w-24 text-sm font-medium text-stone-700 dark:text-stone-300">
              {planLabels[plan]}
            </span>
            <input
              type="number"
              min="1"
              value={limits[plan]}
              onChange={e => setLimits(l => ({ ...l, [plan]: e.target.value }))}
              placeholder={t("systemSettings.unlimited")}
              className="w-36 px-3 py-1.5 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
      >
        {saving ? <CircleNotch size={14} className="animate-spin" /> : <FloppyDisk weight="duotone" size={14} aria-hidden="true" />}
        {saving ? t("saving") : t("systemSettings.saveSettings")}
      </button>
    </div>
  );
}

// ── Tab 5: Community Families ─────────────────────────────────────────────────

function CommunityFamiliesTab({ families: initialFamilies }: { families: TemplateFamilySummary[] }) {
  const t = useTranslations("dashboardWorkflow");
  const [families, setFamilies] = useState(initialFamilies);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function handleRemoveTemplate(familyId: string) {
    setRemoving(familyId);
    setError('');
    const result = await setFamilyTemplate(familyId, false);
    setRemoving(null);
    if (result.error) { setError(result.error); return; }
    setFamilies(f => f.filter(x => x.id !== familyId));
  }

  return (
    <div className="bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-6 space-y-4">
      <h3 className="font-semibold text-stone-800 dark:text-stone-100">{t("systemSettings.communityFamilies")}</h3>
      <p className="text-sm text-stone-500 dark:text-stone-400">
        {t("systemSettings.communityDescription")} (<code className="text-xs">/families/community</code>).
        {t("systemSettings.communityInstructions")}{' '}
        <code className="text-xs">is_template</code>.
      </p>

      {error && (
        <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
      )}

      {families.length === 0 ? (
        <p className="text-stone-500 dark:text-stone-400 text-sm py-4">{t("systemSettings.noCommunityFamilies")}</p>
      ) : (
        <div className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 divide-y divide-stone-100 dark:divide-stone-700">
          {families.map(f => (
            <div key={f.id} className="flex items-center gap-3 p-4">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-stone-800 dark:text-stone-100 text-sm truncate">{f.name}</p>
                <p className="text-xs text-stone-500 dark:text-stone-400">/f/{f.slug} · {t("membersCount", { count: f.memberCount })}</p>
              </div>
              <Link
                href={`/f/${f.slug}/dashboard`}
                className="p-1.5 text-stone-500 dark:text-stone-400 hover:text-teal-600 transition-colors dark:hover:text-teal-400"
                title={t("systemSettings.openDashboard")}
              >
                <ArrowSquareOut weight="duotone" size={14} aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => handleRemoveTemplate(f.id)}
                disabled={removing === f.id}
                title={t("systemSettings.removeFromCommunity")}
                className="flex items-center gap-1 px-2.5 py-1 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 hover:bg-rose-100 dark:hover:bg-rose-900/40 rounded-lg transition-colors disabled:opacity-50"
              >
                {removing === f.id ? <CircleNotch size={12} className="animate-spin" /> : <Trash weight="duotone" size={12} aria-hidden="true" />}
                {t("systemSettings.removeFromCommunity")}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-4 py-1">
      <span className="text-sm font-medium text-stone-700 dark:text-stone-200">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-teal-600' : 'bg-stone-300 dark:bg-stone-600'}`}
      >
        <span
          className={`inline-block size-4 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`}
        />
      </button>
    </label>
  );
}
