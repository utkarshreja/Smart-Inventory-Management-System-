/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AlertCircle, Loader2, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import { AiAssistantView } from './components/AiAssistantView';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { LowStockAlertsView } from './components/LowStockAlertsView';
import { MovementHistoryView } from './components/MovementHistoryView';
import { ProductModal } from './components/ProductModal';
import { ProductsView } from './components/ProductsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { StockMovementView } from './components/StockMovementView';
import { StockTransferView } from './components/StockTransferView';
import { TopBar } from './components/TopBar';
import { WarehousesView } from './components/WarehousesView';
import { isSupabaseConfigured } from './lib/supabaseClient';
import { authService } from './services/authService';
import { inventoryService } from './services/inventoryService';
import {
  NavigationPage,
  Product,
  ProductFormValues,
  StockMovement,
  StockMovementInput,
  StockTransfer,
  StockTransferInput,
  StockValuationSummary,
  StoreSettings,
  ThemePreference,
  TransferDestinationOption,
  UserProfile,
  UserRole,
  Warehouse,
  WarehouseFormValues,
  WarehouseMember,
  WarehouseStock,
} from './types/inventory';
import {
  computeDashboardMetrics,
  computeWarehouseSummaries,
  getLowStockProducts,
  getSuggestedRestockQuantity,
  resolveWarehouseProductItems,
} from './utils/inventoryLogic';
import { resolveAllowedSelectedWarehouse } from './utils/supabaseMappers';

const LOCAL_PREFS_STORAGE_KEY = 'invento_ui_prefs_v1';

interface LocalUiPreferences {
  theme: ThemePreference;
  lowStockEmailAlerts: boolean;
  dailyDigestSummary: boolean;
  compactTableDensity: boolean;
}

const DEFAULT_LOCAL_PREFS: LocalUiPreferences = {
  theme: 'light',
  lowStockEmailAlerts: true,
  dailyDigestSummary: true,
  compactTableDensity: false,
};

const DEFAULT_ORG_SETTINGS = {
  storeName: 'INVENTO',
  campusLocation: 'India Multi-Warehouse Network',
  defaultReorderMultiplier: 2,
  currencyCode: 'INR',
  currencySymbol: '₹',
};

function loadLocalPreferences(): LocalUiPreferences {
  if (typeof window === 'undefined') return DEFAULT_LOCAL_PREFS;
  try {
    const raw = window.localStorage.getItem(LOCAL_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_LOCAL_PREFS;
    const parsed = JSON.parse(raw) as Partial<LocalUiPreferences>;
    return {
      theme:
        parsed.theme === 'dark' || parsed.theme === 'system' || parsed.theme === 'light'
          ? parsed.theme
          : DEFAULT_LOCAL_PREFS.theme,
      lowStockEmailAlerts:
        typeof parsed.lowStockEmailAlerts === 'boolean'
          ? parsed.lowStockEmailAlerts
          : DEFAULT_LOCAL_PREFS.lowStockEmailAlerts,
      dailyDigestSummary:
        typeof parsed.dailyDigestSummary === 'boolean'
          ? parsed.dailyDigestSummary
          : DEFAULT_LOCAL_PREFS.dailyDigestSummary,
      compactTableDensity:
        typeof parsed.compactTableDensity === 'boolean'
          ? parsed.compactTableDensity
          : DEFAULT_LOCAL_PREFS.compactTableDensity,
    };
  } catch {
    return DEFAULT_LOCAL_PREFS;
  }
}

export default function App() {
  const [localPrefs, setLocalPrefs] = useState<LocalUiPreferences>(() => loadLocalPreferences());

  // Supabase Auth & Profile state
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Live PostgreSQL inventory state
  const [dataLoading, setDataLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [hasLoadedSnapshot, setHasLoadedSnapshot] = useState(false);

  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [transferDestinations, setTransferDestinations] = useState<TransferDestinationOption[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouseStocks, setWarehouseStocks] = useState<WarehouseStock[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [orgSettings, setOrgSettings] = useState(DEFAULT_ORG_SETTINGS);
  const [valuationSummary, setValuationSummary] = useState<StockValuationSummary | null>(null);
  const [teamProfiles, setTeamProfiles] = useState<UserProfile[]>([]);
  const [teamWarehouseMembers, setTeamWarehouseMembers] = useState<WarehouseMember[]>([]);

  // Navigation & UI state
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('ALL');
  const [activePage, setActivePage] = useState<NavigationPage>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Add/Edit Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingWarehouseId, setEditingWarehouseId] = useState<string | null>(null);

  // Pre-filled restock target when jumping from Low Stock Alerts / Dashboard / Warehouse Details
  const [restockTarget, setRestockTarget] = useState<{
    warehouseId: string | null;
    productId: string | null;
    quantity: number | null;
  }>({ warehouseId: null, productId: null, quantity: null });

  const activeUserIdRef = useRef<string | null>(null);

  // Persist local UI preferences
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_PREFS_STORAGE_KEY, JSON.stringify(localPrefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [localPrefs]);

  // System dark media query tracking
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemPrefersDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isDark =
    localPrefs.theme === 'dark' || (localPrefs.theme === 'system' && systemPrefersDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const resetInventoryState = useCallback(() => {
    setWarehouses([]);
    setTransferDestinations([]);
    setProducts([]);
    setWarehouseStocks([]);
    setMovements([]);
    setTransfers([]);
    setOrgSettings(DEFAULT_ORG_SETTINGS);
    setValuationSummary(null);
    setTeamProfiles([]);
    setTeamWarehouseMembers([]);
    setHasLoadedSnapshot(false);
    setDataError(null);
    setSelectedWarehouseId('ALL');
    setRestockTarget({ warehouseId: null, productId: null, quantity: null });
    setProductModalOpen(false);
  }, []);

  const loadProfileForSession = useCallback(
    async (nextSession: Session | null) => {
      if (!nextSession) {
        activeUserIdRef.current = null;
        setSession(null);
        setCurrentUser(null);
        resetInventoryState();
        return;
      }

      activeUserIdRef.current = nextSession.user.id;
      setSession(nextSession);
      setAuthError(null);

      try {
        const { profile } = await authService.fetchUserProfileAndMemberships(
          nextSession.user.id
        );
        if (activeUserIdRef.current !== nextSession.user.id) return;
        setCurrentUser(profile);
        if (!profile) {
          setAuthError(
            'Your authentication account exists, but no row was found in public.profiles. Contact an Administrator.'
          );
        }
      } catch (err) {
        if (activeUserIdRef.current !== nextSession.user.id) return;
        setCurrentUser(null);
        setAuthError(
          err instanceof Error ? err.message : 'Unable to load user profile from PostgreSQL.'
        );
      }
    },
    [resetInventoryState]
  );

  // Restore session on mount & subscribe to auth state changes
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;

    const initAuth = async () => {
      try {
        const existingSession = await authService.getSession();
        if (cancelled) return;
        await loadProfileForSession(existingSession);
      } catch (err) {
        if (cancelled) return;
        setAuthError(err instanceof Error ? err.message : 'Unable to restore session.');
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    };

    void initAuth();

    const subscription = authService.onAuthStateChange((event, nextSession) => {
      if (cancelled) return;
      if (event === 'INITIAL_SESSION') return;

      if (event === 'SIGNED_OUT' || !nextSession) {
        void loadProfileForSession(null);
        setAuthLoading(false);
        return;
      }

      if (
        event === 'SIGNED_IN' ||
        event === 'USER_UPDATED' ||
        (event === 'TOKEN_REFRESHED' && activeUserIdRef.current !== nextSession.user.id)
      ) {
        void loadProfileForSession(nextSession).finally(() => {
          if (!cancelled) setAuthLoading(false);
        });
      } else {
        setSession(nextSession);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [loadProfileForSession]);

  const refreshSnapshot = useCallback(
    async (options?: { initial?: boolean }) => {
      if (!currentUser || !currentUser.isActive) return;

      const isInitial = options?.initial ?? false;
      if (isInitial) {
        setDataLoading(true);
      } else {
        setRefreshing(true);
      }
      setDataError(null);

      try {
        const snapshot = await inventoryService.fetchInventorySnapshot(currentUser.role);
        setWarehouses(snapshot.warehouses);
        setTransferDestinations(snapshot.transferDestinations);
        setProducts(snapshot.products);
        setWarehouseStocks(snapshot.warehouseStocks);
        setMovements(snapshot.movements);
        setTransfers(snapshot.transfers);
        setOrgSettings(snapshot.organizationSettings ?? DEFAULT_ORG_SETTINGS);
        setValuationSummary(snapshot.valuationSummary);
        setTeamProfiles(snapshot.teamProfiles);
        setTeamWarehouseMembers(snapshot.teamWarehouseMembers);
        setHasLoadedSnapshot(true);
      } catch (err) {
        setDataError(
          err instanceof Error ? err.message : 'Unable to load inventory data from Supabase.'
        );
      } finally {
        setDataLoading(false);
        setRefreshing(false);
      }
    },
    [currentUser]
  );

  // Load inventory snapshot when an active profile is available
  useEffect(() => {
    if (!currentUser || !currentUser.isActive) return;
    void refreshSnapshot({ initial: true });
  }, [currentUser?.id, currentUser?.role, currentUser?.isActive, refreshSnapshot]);

  // Keep selectedWarehouseId valid for the user's role & active warehouses
  useEffect(() => {
    if (!currentUser) return;
    setSelectedWarehouseId((prev) =>
      resolveAllowedSelectedWarehouse(prev, currentUser.role, warehouses)
    );
  }, [currentUser, warehouses]);

  const settings: StoreSettings = useMemo(
    () => ({
      storeName: orgSettings.storeName,
      campusLocation: orgSettings.campusLocation,
      managerName: currentUser?.fullName || currentUser?.email || 'Authenticated User',
      managerRole: currentUser?.role === 'admin' ? 'Administrator' : 'Warehouse Staff',
      managerEmail: currentUser?.email || '',
      defaultReorderMultiplier: orgSettings.defaultReorderMultiplier,
      lowStockEmailAlerts: localPrefs.lowStockEmailAlerts,
      dailyDigestSummary: localPrefs.dailyDigestSummary,
      compactTableDensity: localPrefs.compactTableDensity,
      currencySymbol: orgSettings.currencySymbol || '₹',
      theme: localPrefs.theme,
    }),
    [orgSettings, currentUser, localPrefs]
  );

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(
        products,
        movements,
        warehouseStocks,
        warehouses,
        selectedWarehouseId || 'ALL'
      ),
    [products, movements, warehouseStocks, warehouses, selectedWarehouseId]
  );

  const allMetrics = useMemo(
    () => computeDashboardMetrics(products, movements, warehouseStocks, warehouses, 'ALL'),
    [products, movements, warehouseStocks, warehouses]
  );

  const warehouseSummaries = useMemo(
    () => computeWarehouseSummaries(warehouses, products, warehouseStocks, movements),
    [warehouses, products, warehouseStocks, movements]
  );

  const scopedLowStockItems = useMemo(
    () =>
      getLowStockProducts(
        resolveWarehouseProductItems(
          products,
          warehouseStocks,
          warehouses,
          selectedWarehouseId || 'ALL'
        )
      ),
    [products, warehouseStocks, warehouses, selectedWarehouseId]
  );

  // Auth handlers
  const handleSignIn = async (email: string, password: string) => {
    setAuthError(null);
    const nextSession = await authService.signInWithPassword(email, password);
    await loadProfileForSession(nextSession);
  };

  const handleSignUp = async (email: string, password: string, fullName: string) => {
    setAuthError(null);
    const res = await authService.signUp(email, password, fullName);
    if (res.session) {
      await loadProfileForSession(res.session);
    }
    return { needsEmailConfirmation: res.needsEmailConfirmation };
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await authService.signOut();
    } finally {
      activeUserIdRef.current = null;
      setSession(null);
      setCurrentUser(null);
      resetInventoryState();
      setActivePage('dashboard');
    }
  };

  // UI Handlers
  const handleSelectWarehouse = (warehouseId: string) => {
    if (!currentUser) return;
    setSelectedWarehouseId(
      resolveAllowedSelectedWarehouse(warehouseId, currentUser.role, warehouses)
    );
  };

  const handleUpdateLocalPreferences = (
    patch: Partial<
      Pick<
        StoreSettings,
        'theme' | 'lowStockEmailAlerts' | 'dailyDigestSummary' | 'compactTableDensity'
      >
    >
  ) => {
    setLocalPrefs((prev) => ({
      ...prev,
      ...patch,
    }));
  };

  const handleCycleTheme = () => {
    const order: ThemePreference[] = ['light', 'dark', 'system'];
    const nextTheme = order[(order.indexOf(localPrefs.theme) + 1) % order.length];
    handleUpdateLocalPreferences({ theme: nextTheme });
  };

  const handleOpenAddProduct = () => {
    if (currentUser?.role !== 'admin') return;
    setEditingProduct(null);
    setEditingWarehouseId(
      selectedWarehouseId && selectedWarehouseId !== 'ALL' ? selectedWarehouseId : null
    );
    setProductModalOpen(true);
  };

  const handleOpenEditProduct = (product: Product, warehouseId?: string) => {
    if (currentUser?.role !== 'admin') return;
    setEditingProduct(product);
    setEditingWarehouseId(
      warehouseId ??
        (selectedWarehouseId && selectedWarehouseId !== 'ALL' ? selectedWarehouseId : null)
    );
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (values: ProductFormValues, editingId?: string) => {
    if (currentUser?.role !== 'admin') {
      throw new Error('Only Administrators can create or edit catalog products.');
    }

    const editingTarget = editingId
      ? products.find((p) => p.id === editingId) ?? editingProduct
      : null;

    const hasExistingWarehouseAllocation = Boolean(
      editingTarget &&
        values.warehouseId &&
        warehouseStocks.some(
          (ws) => ws.warehouseId === values.warehouseId && ws.productId === editingTarget.id
        )
    );

    await inventoryService.saveProductAdmin({
      values,
      editingProduct: editingTarget,
      hasExistingWarehouseAllocation,
    });
    await refreshSnapshot();
    setEditingProduct(null);
    setEditingWarehouseId(null);
  };

  const handleSaveWarehouse = async (values: WarehouseFormValues, editingId?: string) => {
    if (currentUser?.role !== 'admin') {
      throw new Error('Only Administrators can manage warehouses.');
    }
    if (editingId) {
      await inventoryService.updateWarehouse(editingId, values);
    } else {
      await inventoryService.createWarehouse(values);
    }
    await refreshSnapshot();
  };

  const handleToggleArchiveWarehouse = async (warehouseId: string) => {
    if (currentUser?.role !== 'admin') {
      throw new Error('Only Administrators can archive or restore warehouses.');
    }
    const target = warehouses.find((w) => w.id === warehouseId);
    if (!target) return;
    const nextStatus = target.status === 'Active' ? 'Archived' : 'Active';
    await inventoryService.toggleWarehouseStatus(warehouseId, nextStatus);
    await refreshSnapshot();
  };

  const handleRecordMovement = async (input: StockMovementInput): Promise<StockMovement> => {
    const movement = await inventoryService.recordStockMovement(input);
    await refreshSnapshot();
    return movement;
  };

  const handleExecuteTransfer = async (input: StockTransferInput): Promise<StockTransfer> => {
    if (currentUser?.role === 'admin') {
      const requested = await inventoryService.requestStockTransfer(input);
      try {
        const approved = await inventoryService.approveStockTransfer(requested.id);
        await refreshSnapshot();
        return approved;
      } catch (err) {
        await refreshSnapshot().catch(() => {});
        throw err;
      }
    }

    const pending = await inventoryService.requestStockTransfer(input);
    await refreshSnapshot();
    return pending;
  };

  const handleApprovePendingTransfer = async (transferId: string): Promise<StockTransfer> => {
    const approved = await inventoryService.approveStockTransfer(transferId);
    await refreshSnapshot();
    return approved;
  };

  const handleRejectPendingTransfer = async (
    transferId: string,
    reason?: string
  ): Promise<StockTransfer> => {
    const rejected = await inventoryService.rejectStockTransfer(transferId, reason);
    await refreshSnapshot();
    return rejected;
  };

  const handleUpdateOwnName = async (fullName: string) => {
    if (!currentUser) return;
    const updated = await authService.updateOwnProfileName(currentUser.id, fullName);
    setCurrentUser(updated);
    await refreshSnapshot();
  };

  const handleSaveOrganizationSettings = async (input: {
    storeName: string;
    campusLocation: string;
    defaultReorderMultiplier: number;
  }) => {
    await inventoryService.updateOrganizationSettings(input);
    await refreshSnapshot();
  };

  const handleToggleWarehouseMember = async (
    userId: string,
    warehouseId: string,
    currentlyAssigned: boolean
  ) => {
    if (!currentUser || currentUser.role !== 'admin') {
      throw new Error('Only Administrators can update warehouse memberships.');
    }
    if (currentlyAssigned) {
      await inventoryService.removeWarehouseMember(userId, warehouseId);
    } else {
      await inventoryService.assignWarehouseMember(userId, warehouseId, currentUser.id);
    }
    await refreshSnapshot();
  };

  const handleUpdateMemberProfile = async (
    userId: string,
    patch: { role?: UserRole; isActive?: boolean }
  ) => {
    if (!currentUser || currentUser.role !== 'admin') {
      throw new Error('Only Administrators can update user roles or status.');
    }
    await inventoryService.updateUserProfileAdmin(userId, patch);
    await refreshSnapshot();
  };

  const handleRestockShortcut = (
    warehouseId: string,
    productId: string,
    suggestedQuantity?: number
  ) => {
    const whRecord = warehouseStocks.find(
      (ws) => ws.warehouseId === warehouseId && ws.productId === productId
    );
    const catalogProd = products.find((p) => p.id === productId);
    const target = whRecord ?? catalogProd;
    const qty =
      suggestedQuantity ??
      (target ? getSuggestedRestockQuantity(target, settings.defaultReorderMultiplier) : 10);
    setRestockTarget({ warehouseId, productId, quantity: qty });
    setActivePage('stock-movement');
  };

  // Gate 1: Restoring session
  if (authLoading) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-[#F5F8FD] dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
          <div className="bg-white dark:bg-slate-900 border border-[#E1E8F2] dark:border-slate-800 rounded-2xl p-6 shadow-sm flex items-center gap-3 text-sm font-medium">
            <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
            <span>Restoring Invento session...</span>
          </div>
        </div>
      </MotionConfig>
    );
  }

  // Gate 2: Unauthenticated -> AuthView
  if (!session) {
    return (
      <MotionConfig reducedMotion="user">
        <AuthView onSignIn={handleSignIn} onSignUp={handleSignUp} authError={authError} />
      </MotionConfig>
    );
  }

  // Gate 3: Session active, profile missing or failed to load
  if (!currentUser) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-[#F5F8FD] dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-[#E1E8F2] dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            {authError ? (
              <>
                <div className="flex items-start gap-3 text-red-700 dark:text-red-400">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      Unable to Load Account Profile
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{authError}</p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadProfileForSession(session)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3 text-sm font-medium">
                <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                <span>Loading user profile and warehouse permissions...</span>
              </div>
            )}
          </div>
        </div>
      </MotionConfig>
    );
  }

  // Gate 4: Deactivated account
  if (!currentUser.isActive) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-[#F5F8FD] dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-[#E1E8F2] dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Account Deactivated
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Your account ({currentUser.email}) is currently marked inactive in{' '}
                  <code className="font-mono">public.profiles</code>. Ask an Administrator to
                  reactivate your access.
                </p>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </MotionConfig>
    );
  }

  // Gate 5: Initial data fetch from Supabase PostgreSQL
  if (!hasLoadedSnapshot && dataLoading) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-[#F5F8FD] dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
          <div className="bg-white dark:bg-slate-900 border border-[#E1E8F2] dark:border-slate-800 rounded-2xl p-6 shadow-sm flex items-center gap-3 text-sm font-medium">
            <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
            <span>Loading live PostgreSQL inventory...</span>
          </div>
        </div>
      </MotionConfig>
    );
  }

  if (!hasLoadedSnapshot && dataError) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-[#F5F8FD] dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-[#E1E8F2] dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-start gap-3 text-red-700 dark:text-red-400">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Failed to Load Inventory Data
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{dataError}</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
              <button
                type="button"
                onClick={() => void refreshSnapshot({ initial: true })}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Sync</span>
              </button>
            </div>
          </div>
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="h-screen supports-[height:100dvh]:h-dvh bg-[#F5F8FD] dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 flex">
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          lowStockCount={settings.lowStockEmailAlerts ? metrics.lowStockCount : 0}
          storeName={settings.storeName}
          userFullName={currentUser.fullName || currentUser.email}
          userRole={currentUser.role}
          onSignOut={() => void handleSignOut()}
        />

        <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full">
          <TopBar
            activePage={activePage}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onToggleDesktopSidebar={() => setSidebarCollapsed((c) => !c)}
            sidebarCollapsed={sidebarCollapsed}
            onNavigate={setActivePage}
            settings={settings}
            selectedWarehouseId={selectedWarehouseId}
            onSelectWarehouse={handleSelectWarehouse}
            warehouseSummaries={warehouseSummaries}
            totalUniqueProducts={allMetrics.totalProducts}
            combinedStockUnits={allMetrics.totalStockUnits}
            userRole={currentUser.role}
            userFullName={currentUser.fullName}
            userEmail={currentUser.email}
            onRefreshData={() => void refreshSnapshot()}
            refreshing={refreshing}
            onSignOut={() => void handleSignOut()}
            onCycleTheme={handleCycleTheme}
            products={products}
            lowStockItems={scopedLowStockItems}
            onRestockProduct={(whId, prodId) => handleRestockShortcut(whId, prodId)}
          />

          <main className="flex-1 min-w-0 min-h-0 overflow-y-auto">
            <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0">
              {dataError && (
                <div
                  role="alert"
                  className="mb-5 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-sm text-red-900 dark:text-red-200"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                    <span>{dataError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void refreshSnapshot()}
                    className="text-xs font-semibold text-red-800 dark:text-red-300 hover:underline shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              <motion.div
                key={`${activePage}-${selectedWarehouseId}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                className="min-w-0"
              >
                {activePage === 'dashboard' && (
                  <DashboardView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    movements={movements}
                    metrics={metrics}
                    valuationSummary={valuationSummary}
                    selectedWarehouseId={selectedWarehouseId}
                    currencySymbol={settings.currencySymbol}
                    userRole={currentUser.role}
                    isDark={isDark}
                    onSelectWarehouse={handleSelectWarehouse}
                    onNavigate={setActivePage}
                    onOpenAddProduct={handleOpenAddProduct}
                    onRestockProduct={(whId, prodId) => handleRestockShortcut(whId, prodId)}
                  />
                )}

                {activePage === 'warehouses' && (
                  <WarehousesView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    movements={movements}
                    transfers={transfers}
                    settings={settings}
                    userRole={currentUser.role}
                    isDark={isDark}
                    onSaveWarehouse={handleSaveWarehouse}
                    onToggleArchiveWarehouse={handleToggleArchiveWarehouse}
                    onSelectWarehouseScope={handleSelectWarehouse}
                    onNavigate={setActivePage}
                    onRestockItem={(whId, prodId) => handleRestockShortcut(whId, prodId)}
                  />
                )}

                {activePage === 'products' && (
                  <ProductsView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    settings={settings}
                    selectedWarehouseId={selectedWarehouseId}
                    userRole={currentUser.role}
                    onSelectWarehouse={handleSelectWarehouse}
                    onOpenAddModal={handleOpenAddProduct}
                    onOpenEditModal={handleOpenEditProduct}
                    onQuickRestock={(whId, prodId) => handleRestockShortcut(whId, prodId)}
                  />
                )}

                {activePage === 'stock-movement' && (
                  <StockMovementView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    selectedWarehouseId={selectedWarehouseId}
                    preselectedWarehouseId={restockTarget.warehouseId}
                    preselectedProductId={restockTarget.productId}
                    preselectedQuantity={restockTarget.quantity}
                    onSubmitMovement={handleRecordMovement}
                    onNavigate={setActivePage}
                  />
                )}

                {activePage === 'stock-transfer' && (
                  <StockTransferView
                    warehouses={warehouses}
                    transferDestinations={transferDestinations}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    transfers={transfers}
                    selectedWarehouseId={selectedWarehouseId}
                    userRole={currentUser.role}
                    onExecuteTransfer={handleExecuteTransfer}
                    onApprovePendingTransfer={handleApprovePendingTransfer}
                    onRejectPendingTransfer={handleRejectPendingTransfer}
                  />
                )}

                {activePage === 'low-stock-alerts' && (
                  <LowStockAlertsView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    settings={settings}
                    selectedWarehouseId={selectedWarehouseId}
                    userRole={currentUser.role}
                    onSelectWarehouse={handleSelectWarehouse}
                    onRestockProduct={(whId, prodId, qty) =>
                      handleRestockShortcut(whId, prodId, qty)
                    }
                  />
                )}

                {activePage === 'movement-history' && (
                  <MovementHistoryView
                    movements={movements}
                    warehouses={warehouses}
                    settings={settings}
                    selectedWarehouseId={selectedWarehouseId}
                    userRole={currentUser.role}
                    onSelectWarehouse={handleSelectWarehouse}
                  />
                )}

                {activePage === 'reports' && (
                  <ReportsView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    movements={movements}
                    transfers={transfers}
                    valuationSummary={valuationSummary}
                    settings={settings}
                    selectedWarehouseId={selectedWarehouseId}
                    userRole={currentUser.role}
                    onSelectWarehouse={handleSelectWarehouse}
                    isDark={isDark}
                  />
                )}

                {activePage === 'ai-assistant' && (
                  <AiAssistantView
                    products={products}
                    movements={movements}
                    warehouses={warehouses}
                    warehouseStocks={warehouseStocks}
                    selectedWarehouseId={selectedWarehouseId}
                    isDark={isDark}
                  />
                )}

                {activePage === 'settings' && (
                  <SettingsView
                    settings={settings}
                    currentUser={currentUser}
                    warehouses={warehouses}
                    teamProfiles={teamProfiles}
                    teamWarehouseMembers={teamWarehouseMembers}
                    isDark={isDark}
                    refreshing={refreshing}
                    onUpdateLocalPreferences={handleUpdateLocalPreferences}
                    onUpdateOwnName={handleUpdateOwnName}
                    onSaveOrganizationSettings={handleSaveOrganizationSettings}
                    onToggleWarehouseMember={handleToggleWarehouseMember}
                    onUpdateMemberProfile={handleUpdateMemberProfile}
                    onRefreshData={() => refreshSnapshot()}
                    onSignOut={handleSignOut}
                  />
                )}
              </motion.div>
            </div>
          </main>
        </div>

        <ProductModal
          isOpen={productModalOpen}
          editingProduct={editingProduct}
          editingWarehouseId={editingWarehouseId}
          existingProducts={products}
          warehouses={warehouses}
          warehouseStocks={warehouseStocks}
          selectedWarehouseId={selectedWarehouseId}
          currencySymbol={settings.currencySymbol}
          userRole={currentUser.role}
          onClose={() => {
            setProductModalOpen(false);
            setEditingProduct(null);
            setEditingWarehouseId(null);
          }}
          onSave={handleSaveProduct}
        />
      </div>
    </MotionConfig>
  );
}
