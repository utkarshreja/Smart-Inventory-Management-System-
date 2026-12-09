import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Package,
  PanelLeft,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  UserCheck,
} from 'lucide-react';
import {
  NavigationPage,
  Product,
  StoreSettings,
  ThemePreference,
  UserRole,
  WarehouseProductItem,
  WarehouseSummaryMetrics,
} from '../types/inventory';
import { getStockHealthStatus } from '../utils/inventoryLogic';
import Magnet from './reactbits/Magnet';
import { WarehouseSelector } from './WarehouseSelector';

interface TopBarProps {
  activePage: NavigationPage;
  onOpenMobileMenu: () => void;
  onToggleDesktopSidebar?: () => void;
  sidebarCollapsed?: boolean;
  onNavigate: (page: NavigationPage) => void;
  settings: StoreSettings;
  selectedWarehouseId: string;
  onSelectWarehouse: (warehouseId: string) => void;
  warehouseSummaries: WarehouseSummaryMetrics[];
  totalUniqueProducts: number;
  combinedStockUnits: number;
  userRole: UserRole;
  userFullName: string;
  userEmail: string;
  onRefreshData?: () => void;
  refreshing?: boolean;
  onSignOut: () => void;
  onCycleTheme: () => void;
  products?: Product[];
  lowStockItems?: WarehouseProductItem[];
  onRestockProduct?: (warehouseId: string, productId: string) => void;
}

const PAGE_TITLES: Record<NavigationPage, string> = {
  dashboard: 'Dashboard',
  warehouses: 'Warehouses',
  products: 'Products',
  'stock-movement': 'Stock Movement',
  'stock-transfer': 'Stock Transfer',
  'low-stock-alerts': 'Low Stock Alerts',
  'movement-history': 'Movement History',
  reports: 'Warehouse Reports',
  'ai-assistant': 'AI Inventory Assistant',
  settings: 'Settings',
};

const QUICK_ROUTES: { id: NavigationPage; label: string; keywords: string }[] = [
  { id: 'dashboard', label: 'Dashboard', keywords: 'overview home summary kpi' },
  { id: 'warehouses', label: 'Warehouses', keywords: 'locations hubs branches stores' },
  { id: 'products', label: 'Products', keywords: 'catalog sku inventory items' },
  { id: 'stock-movement', label: 'Stock Movement', keywords: 'in out adjust restock' },
  { id: 'stock-transfer', label: 'Stock Transfer', keywords: 'transfer move inter-warehouse' },
  { id: 'low-stock-alerts', label: 'Low Stock Alerts', keywords: 'alerts reorder critical out' },
  { id: 'movement-history', label: 'Movement History', keywords: 'audit log transactions' },
  { id: 'reports', label: 'Reports', keywords: 'analytics charts comparison' },
  { id: 'ai-assistant', label: 'AI Inventory Assistant', keywords: 'assistant prompt insights' },
  { id: 'settings', label: 'Settings', keywords: 'preferences theme profile account' },
];

const THEME_LABELS: Record<ThemePreference, string> = {
  light: 'Light theme',
  dark: 'Dark theme',
  system: 'System theme',
};

export function TopBar({
  activePage,
  onOpenMobileMenu,
  onToggleDesktopSidebar,
  sidebarCollapsed = false,
  onNavigate,
  settings,
  selectedWarehouseId,
  onSelectWarehouse,
  warehouseSummaries,
  totalUniqueProducts,
  combinedStockUnits,
  userRole,
  userFullName,
  userEmail,
  onRefreshData,
  refreshing = false,
  onSignOut,
  onCycleTheme,
  products = [],
  lowStockItems = [],
  onRestockProduct,
}: TopBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const alertsContainerRef = useRef<HTMLDivElement | null>(null);

  const displayName = userFullName || userEmail || 'User';
  const roleLabel = userRole === 'admin' ? 'Admin' : 'Warehouse Staff';

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('');

  const ThemeIcon =
    settings.theme === 'dark' ? Moon : settings.theme === 'system' ? Monitor : Sun;

  const activeWarehouses = useMemo(
    () => warehouseSummaries.filter((s) => s.warehouse.status === 'Active'),
    [warehouseSummaries]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { pages: [], warehouses: [], products: [] };

    return {
      pages: QUICK_ROUTES.filter(
        (r) => r.label.toLowerCase().includes(q) || r.keywords.includes(q)
      ).slice(0, 3),
      warehouses: activeWarehouses
        .filter(
          (w) =>
            w.warehouse.name.toLowerCase().includes(q) ||
            w.warehouse.code.toLowerCase().includes(q) ||
            w.warehouse.location.toLowerCase().includes(q)
        )
        .slice(0, 3),
      products: products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [searchQuery, activeWarehouses, products]);

  const hasSearchResults =
    searchResults.pages.length > 0 ||
    searchResults.warehouses.length > 0 ||
    searchResults.products.length > 0;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setAlertsOpen(false);
        setSearchOpen(true);
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setAlertsOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (alertsContainerRef.current && !alertsContainerRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const visibleLowStockCount = settings.lowStockEmailAlerts ? lowStockItems.length : 0;

  return (
    <header className="h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-[#E1E8F2] dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-30">
      {/* Left Zone: Sidebar toggles + Global Warehouse Selector + Breadcrumb */}
      <div className="flex-1 flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-[10px] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-[#EEF4FC] dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        {onToggleDesktopSidebar && (
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-[10px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-[#EEF4FC] dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-[18px] h-[18px]" />
            ) : (
              <PanelLeft className="w-[18px] h-[18px]" />
            )}
          </button>
        )}

        <WarehouseSelector
          selectedWarehouseId={selectedWarehouseId}
          onSelectWarehouse={onSelectWarehouse}
          warehouseSummaries={warehouseSummaries}
          totalUniqueProducts={totalUniqueProducts}
          combinedStockUnits={combinedStockUnits}
          userRole={userRole}
          onManageWarehouses={() => onNavigate('warehouses')}
        />

        <div className="hidden md:flex items-center gap-2 min-w-0 text-sm overflow-hidden">
          <span className="text-slate-300 dark:text-slate-700 shrink-0" aria-hidden="true">
            /
          </span>
          <h1 className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">
            {PAGE_TITLES[activePage]}
          </h1>
        </div>
      </div>

      {/* Right Zone: Search + Quick Action + Role Badge + Refresh + Theme + Bell + Profile + Sign Out */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div ref={searchContainerRef} className="relative hidden lg:block">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <label htmlFor="topbar-global-search" className="sr-only">
              Search products, warehouses, or pages
            </label>
            <input
              ref={searchInputRef}
              id="topbar-global-search"
              type="search"
              value={searchQuery}
              onFocus={() => {
                setAlertsOpen(false);
                if (searchQuery.trim()) setSearchOpen(true);
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(e.target.value.trim().length > 0);
              }}
              placeholder="Search SKU or page..."
              className="w-44 xl:w-52 pl-9 pr-11 py-1.5 h-[38px] text-[13px] bg-[#F6F9FE] dark:bg-slate-800/80 border border-[#E1E8F2] dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 rounded-[10px] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition-colors"
            />
            <span
              className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-400 dark:text-slate-500 border border-[#E1E8F2] dark:border-slate-700 bg-white dark:bg-slate-900 rounded-md absolute right-2 pointer-events-none"
              aria-hidden="true"
            >
              ⌘K
            </span>
          </div>

          {searchOpen && searchQuery.trim().length > 0 && (
            <div
              role="region"
              aria-label="Quick search results"
              className="absolute right-0 top-full mt-2 w-80 sm:w-96 z-50 bg-white dark:bg-slate-900 border border-[#E1E8F2] dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden"
            >
              <div className="max-h-80 overflow-y-auto p-2 space-y-2">
                {!hasSearchResults ? (
                  <p className="px-3 py-5 text-xs text-center text-slate-500 dark:text-slate-400">
                    No matching products, warehouses, or pages for "{searchQuery}".
                  </p>
                ) : (
                  <>
                    {searchResults.products.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Products
                        </p>
                        {searchResults.products.map((product) => (
                          <button
                            key={product.id}
                            type="button"
                            onClick={() => {
                              onNavigate('products');
                              setSearchOpen(false);
                              setSearchQuery('');
                            }}
                            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-[#EEF4FC] dark:hover:bg-slate-800 transition-colors"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Package className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                              <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                                {product.name}
                              </span>
                            </span>
                            <span className="text-[11px] font-mono text-slate-400 shrink-0">
                              {product.sku}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.warehouses.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Warehouses
                        </p>
                        {searchResults.warehouses.map((summary) => (
                          <button
                            key={summary.warehouse.id}
                            type="button"
                            onClick={() => {
                              onSelectWarehouse(summary.warehouse.id);
                              setSearchOpen(false);
                              setSearchQuery('');
                            }}
                            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-[#EEF4FC] dark:hover:bg-slate-800 transition-colors"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Building2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                              <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                                {summary.warehouse.name}
                              </span>
                            </span>
                            <span className="text-[11px] font-mono text-slate-400 shrink-0">
                              {summary.warehouse.code}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.pages.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Navigation
                        </p>
                        {searchResults.pages.map((route) => (
                          <button
                            key={route.id}
                            type="button"
                            onClick={() => {
                              onNavigate(route.id);
                              setSearchOpen(false);
                              setSearchQuery('');
                            }}
                            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-[#EEF4FC] dark:hover:bg-slate-800 transition-colors"
                          >
                            <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                              {route.label}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <Magnet padding={24} magnetStrength={5} maxOffset={2} scale={1.015}>
          <button
            type="button"
            onClick={() =>
              onNavigate(activePage === 'stock-movement' ? 'stock-transfer' : 'stock-movement')
            }
            aria-label={
              activePage === 'stock-movement'
                ? 'Transfer Stock Between Warehouses'
                : 'Record Stock Movement'
            }
            title={
              activePage === 'stock-movement' ? 'Transfer Stock' : 'Record Stock Movement'
            }
            className="group inline-flex items-center justify-center gap-1.5 h-[38px] px-2.5 sm:px-3.5 text-xs sm:text-[13px] font-semibold text-white bg-blue-600 rounded-[10px] shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 hover:shadow-[0_4px_12px_rgba(37,99,235,0.26)] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            <Plus className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:rotate-90" />
            <span className="hidden sm:inline">
              {activePage === 'stock-movement' ? 'Transfer Stock' : 'Record Movement'}
            </span>
          </button>
        </Magnet>

        {/* Authenticated Role Badge */}
        <span
          title={`Authenticated role: ${roleLabel}`}
          className={`hidden sm:inline-flex items-center gap-1.5 h-[38px] px-2.5 rounded-[10px] border text-xs font-medium shrink-0 ${
            userRole === 'admin'
              ? 'border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
              : 'border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
          }`}
        >
          {userRole === 'admin' ? (
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <UserCheck className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="hidden xl:inline whitespace-nowrap">{roleLabel}</span>
        </span>

        {onRefreshData && (
          <button
            type="button"
            onClick={onRefreshData}
            disabled={refreshing}
            title="Sync data from Supabase"
            aria-label="Sync data from Supabase"
            className="w-[38px] h-[38px] flex items-center justify-center rounded-[10px] border border-[#E1E8F2] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-[#F6F9FE] dark:hover:bg-slate-700/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        )}

        <button
          type="button"
          onClick={onCycleTheme}
          title={`${THEME_LABELS[settings.theme]} (click to switch)`}
          aria-label={`Switch appearance theme. Active: ${THEME_LABELS[settings.theme]}`}
          className="w-[38px] h-[38px] flex items-center justify-center rounded-[10px] border border-[#E1E8F2] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-[#F6F9FE] dark:hover:bg-slate-700/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
        >
          <ThemeIcon className="w-4 h-4" />
        </button>

        <div ref={alertsContainerRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setAlertsOpen((prev) => !prev);
            }}
            aria-expanded={alertsOpen}
            aria-label={`Low stock notifications (${visibleLowStockCount} active alerts)`}
            title="Low stock alerts"
            className="relative w-[38px] h-[38px] flex items-center justify-center rounded-[10px] border border-[#E1E8F2] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-[#F6F9FE] dark:hover:bg-slate-700/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
          >
            <Bell className="w-4 h-4" />
            {visibleLowStockCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-mono font-bold tabular-nums flex items-center justify-center shadow-xs">
                {visibleLowStockCount > 99 ? '99+' : visibleLowStockCount}
              </span>
            )}
          </button>

          {alertsOpen && (
            <div
              role="dialog"
              aria-label="Low stock alert notifications"
              className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 z-50 bg-white dark:bg-slate-900 border border-[#E1E8F2] dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Low Stock Alerts
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {visibleLowStockCount} items in current warehouse scope
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAlertsOpen(false);
                    onNavigate('low-stock-alerts');
                  }}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  View all
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {visibleLowStockCount === 0 ? (
                  <p className="px-4 py-6 text-xs text-center text-slate-500 dark:text-slate-400">
                    All inventory levels in this scope are above reorder thresholds.
                  </p>
                ) : (
                  lowStockItems.slice(0, 5).map((item) => {
                    const status = getStockHealthStatus(item.availableStock, item.reorderLevel);
                    return (
                      <div
                        key={`${item.warehouseId}-${item.id}`}
                        className="px-4 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[#F6F9FE] dark:hover:bg-slate-800/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.warehouseCode} · {item.availableStock}/{item.reorderLevel} ({status})
                          </p>
                        </div>
                        {onRestockProduct ? (
                          <button
                            type="button"
                            onClick={() => {
                              setAlertsOpen(false);
                              onRestockProduct(item.warehouseId, item.id);
                            }}
                            className="px-2 py-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md shrink-0 transition-colors"
                          >
                            Restock
                          </button>
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          aria-label={`Open settings for ${displayName}`}
          className="group flex items-center gap-2 pl-1.5 sm:pl-2 border-l border-[#E1E8F2] dark:border-slate-800 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg shrink-0"
        >
          <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {initials || 'U'}
          </div>
          <div className="hidden 2xl:block text-left">
            <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap max-w-[140px] truncate">
              {displayName}
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-tight whitespace-nowrap">
              {roleLabel}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          title="Sign out"
          aria-label="Sign out"
          className="w-[38px] h-[38px] flex items-center justify-center rounded-[10px] border border-[#E1E8F2] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50/70 dark:hover:bg-red-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
