import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Save,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import {
  StoreSettings,
  ThemePreference,
  UserProfile,
  UserRole,
  Warehouse,
  WarehouseMember,
} from '../types/inventory';
import { PageHeader } from './PageHeader';
import SquishSwitch from './reactbits/SquishSwitch';

interface SettingsViewProps {
  settings: StoreSettings;
  currentUser: UserProfile;
  warehouses: Warehouse[];
  teamProfiles: UserProfile[];
  teamWarehouseMembers: WarehouseMember[];
  isDark: boolean;
  refreshing?: boolean;
  onUpdateLocalPreferences: (
    patch: Partial<
      Pick<
        StoreSettings,
        'theme' | 'lowStockEmailAlerts' | 'dailyDigestSummary' | 'compactTableDensity'
      >
    >
  ) => void;
  onUpdateOwnName: (fullName: string) => Promise<void>;
  onSaveOrganizationSettings: (input: {
    storeName: string;
    campusLocation: string;
    defaultReorderMultiplier: number;
  }) => Promise<void>;
  onToggleWarehouseMember: (
    userId: string,
    warehouseId: string,
    currentlyAssigned: boolean
  ) => Promise<void>;
  onUpdateMemberProfile: (
    userId: string,
    patch: { role?: UserRole; isActive?: boolean }
  ) => Promise<void>;
  onRefreshData: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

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
  currentUser,
  warehouses,
  teamProfiles,
  teamWarehouseMembers,
  isDark,
  refreshing = false,
  onUpdateLocalPreferences,
  onUpdateOwnName,
  onSaveOrganizationSettings,
  onToggleWarehouseMember,
  onUpdateMemberProfile,
  onRefreshData,
  onSignOut,
}: SettingsViewProps) {
  const isAdmin = currentUser.role === 'admin';

  const [fullNameInput, setFullNameInput] = useState(currentUser.fullName);
  const [storeNameInput, setStoreNameInput] = useState(settings.storeName);
  const [campusLocationInput, setCampusLocationInput] = useState(settings.campusLocation);
  const [multiplierInput, setMultiplierInput] = useState(
    String(settings.defaultReorderMultiplier)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [memberBusyKey, setMemberBusyKey] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    setFullNameInput(currentUser.fullName);
  }, [currentUser.fullName]);

  useEffect(() => {
    setStoreNameInput(settings.storeName);
    setCampusLocationInput(settings.campusLocation);
    setMultiplierInput(String(settings.defaultReorderMultiplier));
  }, [settings.storeName, settings.campusLocation, settings.defaultReorderMultiplier]);

  const initials = (currentUser.fullName || currentUser.email || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(null);
    setErrorBanner(null);

    const nextErrors: Record<string, string> = {};
    if (!fullNameInput.trim()) {
      nextErrors.fullName = 'Operator name is required.';
    }
    if (isAdmin) {
      if (!storeNameInput.trim()) {
        nextErrors.storeName = 'Organization name is required.';
      }
      const mult = Number(multiplierInput);
      if (!Number.isInteger(mult) || mult < 1 || mult > 5) {
        nextErrors.defaultReorderMultiplier = 'Multiplier must be a whole number between 1 and 5.';
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      if (fullNameInput.trim() !== currentUser.fullName) {
        await onUpdateOwnName(fullNameInput.trim());
      }
      if (isAdmin) {
        await onSaveOrganizationSettings({
          storeName: storeNameInput.trim(),
          campusLocation: campusLocationInput.trim(),
          defaultReorderMultiplier: Number(multiplierInput),
        });
      }
      setSavedNotice('Settings saved to Supabase PostgreSQL.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleMembershipToggle = async (
    userId: string,
    warehouseId: string,
    currentlyAssigned: boolean
  ) => {
    const key = `${userId}:${warehouseId}`;
    setErrorBanner(null);
    setSavedNotice(null);
    setMemberBusyKey(key);
    try {
      await onToggleWarehouseMember(userId, warehouseId, currentlyAssigned);
      setSavedNotice('Warehouse access updated.');
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to update warehouse membership.'
      );
    } finally {
      setMemberBusyKey(null);
    }
  };

  const handleProfileUpdate = async (
    userId: string,
    patch: { role?: UserRole; isActive?: boolean }
  ) => {
    setErrorBanner(null);
    setSavedNotice(null);
    setMemberBusyKey(`profile:${userId}`);
    try {
      await onUpdateMemberProfile(userId, patch);
      setSavedNotice('Team member permissions updated.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to update member permissions.');
    } finally {
      setMemberBusyKey(null);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Settings"
        subtitle="Account profile, workspace appearance, organization configuration, and warehouse access control."
        rightSlot={
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => {
                void onRefreshData();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Sync Supabase</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void onSignOut();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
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

      {errorBanner && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm text-red-900 dark:text-red-200"
        >
          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* Theme Selector (Local UI Preference) */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Appearance Theme
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choose Light, Dark, or follow your operating system preference
            </p>
          </div>

          <div
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            role="radiogroup"
            aria-label="Appearance theme"
          >
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = settings.theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onUpdateLocalPreferences({ theme: opt.id })}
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

        {/* Operator Profile & Organization Settings */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-4 pb-5 border-b border-slate-200/80 dark:border-slate-800">
            <div className="w-12 h-12 rounded-full bg-blue-600 text-white font-semibold flex items-center justify-center shrink-0">
              {initials || 'U'}
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Operator Profile & Organization
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Authenticated via Supabase Auth · Role enforced by PostgreSQL RLS
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-manager-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Operator Full Name
              </label>
              <input
                id="settings-manager-name"
                type="text"
                value={fullNameInput}
                onChange={(e) => setFullNameInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.fullName ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.fullName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-manager-email"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Account Email & Role
              </label>
              <input
                id="settings-manager-email"
                type="text"
                readOnly
                disabled
                value={`${currentUser.email} (${isAdmin ? 'Admin' : 'Warehouse Staff'})`}
                className="w-full px-3 py-2 text-sm bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>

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
                disabled={!isAdmin}
                value={storeNameInput}
                onChange={(e) => setStoreNameInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 dark:disabled:bg-slate-800/60 disabled:text-slate-500 ${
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
                disabled={!isAdmin}
                value={campusLocationInput}
                onChange={(e) => setCampusLocationInput(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 dark:disabled:bg-slate-800/60 disabled:text-slate-500"
              />
            </div>
          </div>
        </section>

        {/* Application Preferences */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5">
          <div className="pb-4 border-b border-slate-200/80 dark:border-slate-800">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Restock Rules & UI Preferences
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Organization multiplier is persisted in PostgreSQL; display toggles apply to your
              browser workspace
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
                disabled={!isAdmin}
                value={multiplierInput}
                onChange={(e) => setMultiplierInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 dark:disabled:bg-slate-800/60 disabled:text-slate-500 ${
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
                Organization Currency
              </label>
              <input
                id="settings-currency"
                type="text"
                readOnly
                disabled
                value={`INR (${settings.currencySymbol}) · Indian Number Grouping`}
                className="w-full px-3 py-2 text-sm bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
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
                checked={settings.lowStockEmailAlerts}
                onChange={(checked) =>
                  onUpdateLocalPreferences({ lowStockEmailAlerts: checked })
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
                  Local workspace summary preference across active warehouse hubs
                </span>
              </label>
              <SquishSwitch
                id="pref-daily-digest"
                checked={settings.dailyDigestSummary}
                onChange={(checked) =>
                  onUpdateLocalPreferences({ dailyDigestSummary: checked })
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
                checked={settings.compactTableDensity}
                onChange={(checked) =>
                  onUpdateLocalPreferences({ compactTableDensity: checked })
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
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        </section>
      </form>

      {/* Admin-Only Team & Warehouse Access Management */}
      {isAdmin && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Team & Warehouse Access (Admin Only)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Assign registered staff accounts to specific warehouses and manage account roles
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>RLS Enforced</span>
            </span>
          </div>

          {teamProfiles.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No registered user profiles loaded.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {teamProfiles.map((member) => {
                const isSelf = member.id === currentUser.id;
                const assignedIds = new Set(
                  teamWarehouseMembers
                    .filter((wm) => wm.userId === member.id)
                    .map((wm) => wm.warehouseId)
                );

                return (
                  <div key={member.id} className="py-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {member.fullName || 'Unnamed User'}
                          </span>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                              You
                            </span>
                          )}
                          {!member.isActive && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300">
                              Inactive
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                          {member.email}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Role for ${member.email}`}
                          value={member.role}
                          disabled={isSelf || memberBusyKey === `profile:${member.id}`}
                          onChange={(e) =>
                            void handleProfileUpdate(member.id, {
                              role: e.target.value as UserRole,
                            })
                          }
                          className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 disabled:opacity-60"
                        >
                          <option value="admin">Admin</option>
                          <option value="warehouse_staff">Warehouse Staff</option>
                        </select>

                        <button
                          type="button"
                          disabled={isSelf || memberBusyKey === `profile:${member.id}`}
                          onClick={() =>
                            void handleProfileUpdate(member.id, { isActive: !member.isActive })
                          }
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors disabled:opacity-50 ${
                            member.isActive
                              ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                              : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {member.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                        Assigned Warehouses:
                      </span>
                      {warehouses.map((wh) => {
                        const checked = assignedIds.has(wh.id);
                        const busy = memberBusyKey === `${member.id}:${wh.id}`;
                        return (
                          <label
                            key={wh.id}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'bg-blue-50/70 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200'
                                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            } ${busy ? 'opacity-60' : ''}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={busy}
                              onChange={() => void handleMembershipToggle(member.id, wh.id, checked)}
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                            />
                            <span className="font-mono text-[11px]">{wh.code}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
