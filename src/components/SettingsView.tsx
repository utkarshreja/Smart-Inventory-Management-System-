import React, { useEffect, useState } from 'react';
import { CheckCircle2, Monitor, Moon, RotateCcw, Save, Sun } from 'lucide-react';
import { StoreSettings, ThemePreference } from '../types/inventory';
import { PageHeader } from './PageHeader';
import SquishSwitch from './reactbits/SquishSwitch';

interface SettingsViewProps {
  settings: StoreSettings;
  isDark: boolean;
  onSaveSettings: (updated: StoreSettings) => void;
  onResetPrototypeData: () => void;
}

const AVATAR_URL = '/src/assets/images/store_manager_avatar_1796795685355.jpg';

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'light', label: 'Light', description: 'Crisp light surfaces', icon: Sun },
  { id: 'dark', label: 'Dark', description: 'Low-glare dark workspace', icon: Moon },
  { id: 'system', label: 'System', description: 'Follow OS preference', icon: Monitor },
];

export function SettingsView({
  settings,
  isDark,
  onSaveSettings,
  onResetPrototypeData,
}: SettingsViewProps) {
  const [formState, setFormState] = useState<StoreSettings>(settings);
  const [multiplierInput, setMultiplierInput] = useState(
    String(settings.defaultReorderMultiplier)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setFormState(settings);
    setMultiplierInput(String(settings.defaultReorderMultiplier));
  }, [settings]);

  const handleThemeSelect = (theme: ThemePreference) => {
    const next = { ...formState, theme };
    setFormState(next);
    onSaveSettings({ ...settings, theme });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(null);

    const nextErrors: Record<string, string> = {};
    if (!formState.storeName.trim()) {
      nextErrors.storeName = 'Network / store name is required.';
    }
    if (!formState.managerName.trim()) {
      nextErrors.managerName = 'Manager name is required.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formState.managerEmail.trim())) {
      nextErrors.managerEmail = 'Please enter a valid email address.';
    }

    const mult = Number(multiplierInput);
    if (!Number.isInteger(mult) || mult < 1 || mult > 5) {
      nextErrors.defaultReorderMultiplier = 'Multiplier must be a whole number between 1 and 5.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSaveSettings({
      ...formState,
      storeName: formState.storeName.trim(),
      campusLocation: formState.campusLocation.trim(),
      managerName: formState.managerName.trim(),
      managerRole: formState.managerRole.trim() || 'Operations Manager',
      managerEmail: formState.managerEmail.trim(),
      defaultReorderMultiplier: mult,
    });
    setSavedNotice('Preferences updated for the current prototype browser session.');
  };

  const handleReset = () => {
    onResetPrototypeData();
    setSavedNotice('Sample warehouses, catalog, transfers, and default preferences restored.');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Settings"
        subtitle="Workspace theme, multi-warehouse profile, and restock calculation preferences."
        rightSlot={
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Sample Data</span>
          </button>
        }
      />

      {savedNotice && (
        <div
          role="status"
          className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm text-emerald-900 dark:text-emerald-200"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* Theme Selector */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Appearance Theme
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choose Light, Dark, or follow your operating system preference
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Appearance theme">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = formState.theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleThemeSelect(opt.id)}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100 ring-1 ring-blue-600'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="block text-sm font-semibold">{opt.label}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.description}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Store & Profile Card */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-4 pb-5 border-b border-slate-200/80 dark:border-slate-800">
            {!imgError ? (
              <img
                src={AVATAR_URL}
                alt={formState.managerName}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-slate-700 ring-2 ring-slate-100 dark:ring-slate-800 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-slate-900 dark:bg-blue-600 text-white font-semibold flex items-center justify-center shrink-0">
                SJ
              </div>
            )}
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Network & Operator Profile
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Displayed in the workspace header, transfers, and movement attribution logs
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-store-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Organization / Network Name
              </label>
              <input
                id="settings-store-name"
                type="text"
                value={formState.storeName}
                onChange={(e) => setFormState({ ...formState, storeName: e.target.value })}
                className={`w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.storeName ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.storeName && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.storeName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-location"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Primary Region
              </label>
              <input
                id="settings-location"
                type="text"
                value={formState.campusLocation}
                onChange={(e) => setFormState({ ...formState, campusLocation: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="settings-manager-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Operator Name
              </label>
              <input
                id="settings-manager-name"
                type="text"
                value={formState.managerName}
                onChange={(e) => setFormState({ ...formState, managerName: e.target.value })}
                className={`w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.managerName ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.managerName && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.managerName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-manager-role"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Role Title
              </label>
              <input
                id="settings-manager-role"
                type="text"
                value={formState.managerRole}
                onChange={(e) => setFormState({ ...formState, managerRole: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="settings-manager-email"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Contact Email
              </label>
              <input
                id="settings-manager-email"
                type="email"
                value={formState.managerEmail}
                onChange={(e) => setFormState({ ...formState, managerEmail: e.target.value })}
                className={`w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.managerEmail ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.managerEmail && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.managerEmail}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Application Preferences */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5">
          <div className="pb-4 border-b border-slate-200/80 dark:border-slate-800">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Application Preferences
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Configure restock calculation rules, alerts, and table display density
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-multiplier"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Suggested Restock Target Multiplier
              </label>
              <input
                id="settings-multiplier"
                type="number"
                min={1}
                max={5}
                step={1}
                value={multiplierInput}
                onChange={(e) => setMultiplierInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.defaultReorderMultiplier
                    ? 'border-red-500'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Targets N × Reorder Level when suggesting restock quantities.
              </p>
              {errors.defaultReorderMultiplier && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.defaultReorderMultiplier}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-currency"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Display Currency
              </label>
              <select
                id="settings-currency"
                value={formState.currencySymbol}
                onChange={(e) => setFormState({ ...formState, currencySymbol: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="$">USD ($)</option>
                <option value="₹">INR (₹)</option>
                <option value="£">GBP (£)</option>
                <option value="€">EUR (€)</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <label htmlFor="pref-low-stock-alerts" className="cursor-pointer flex-1 min-w-0">
                <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                  Low Stock Alert Notifications
                </span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  Highlight products at or below reorder threshold in sidebar navigation
                </span>
              </label>
              <SquishSwitch
                id="pref-low-stock-alerts"
                checked={formState.lowStockEmailAlerts}
                onChange={(checked) =>
                  setFormState({ ...formState, lowStockEmailAlerts: checked })
                }
                trackColor={isDark ? '#334155' : '#cbd5e1'}
                trackOnColor="#2563eb"
                thumbColor="#ffffff"
                thumbOnColor="#ffffff"
                width={48}
                height={26}
                radius={13}
                stretch={28}
                ariaLabel="Low Stock Alert Notifications"
                className="shrink-0"
              />
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <label htmlFor="pref-daily-digest" className="cursor-pointer flex-1 min-w-0">
                <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                  Daily Multi-Warehouse Digest
                </span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  Frontend summary preference across active warehouse hubs
                </span>
              </label>
              <SquishSwitch
                id="pref-daily-digest"
                checked={formState.dailyDigestSummary}
                onChange={(checked) =>
                  setFormState({ ...formState, dailyDigestSummary: checked })
                }
                trackColor={isDark ? '#334155' : '#cbd5e1'}
                trackOnColor="#2563eb"
                thumbColor="#ffffff"
                thumbOnColor="#ffffff"
                width={48}
                height={26}
                radius={13}
                stretch={28}
                ariaLabel="Daily Multi-Warehouse Digest"
                className="shrink-0"
              />
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <label htmlFor="pref-compact-density" className="cursor-pointer flex-1 min-w-0">
                <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                  Compact Table Row Density
                </span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  Reduce vertical row padding in Products and Movement History tables
                </span>
              </label>
              <SquishSwitch
                id="pref-compact-density"
                checked={formState.compactTableDensity}
                onChange={(checked) =>
                  setFormState({ ...formState, compactTableDensity: checked })
                }
                trackColor={isDark ? '#334155' : '#cbd5e1'}
                trackOnColor="#2563eb"
                thumbColor="#ffffff"
                thumbOnColor="#ffffff"
                width={48}
                height={26}
                radius={13}
                stretch={28}
                ariaLabel="Compact Table Row Density"
                className="shrink-0"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Save className="w-4 h-4" />
              <span>Save Preferences</span>
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
