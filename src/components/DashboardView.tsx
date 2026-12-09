import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  Bot,
  Boxes,
  Building2,
  History,
  IndianRupee,
  Lock,
  Package,
  Plus,
} from 'lucide-react';
import {
  DashboardMetrics,
  NavigationPage,
  Product,
  StockMovement,
  StockValuationSummary,
  UserRole,
  Warehouse,
  WarehouseStock,
} from '../types/inventory';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import {
  buildActivityChartSeries,
  computeStockValuation,
  computeWarehouseSummaries,
  getLowStockProducts,
  getStockHealthStatus,
  resolveWarehouseProductItems,
} from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';
import CountUp from './reactbits/CountUp';
import SpotlightCard from './reactbits/SpotlightCard';

interface DashboardViewProps {
  warehouses: Warehouse[];
  products: Product[];
  warehouseStocks: WarehouseStock[];
  movements: StockMovement[];
  metrics: DashboardMetrics;
  valuationSummary?: StockValuationSummary | null;
  selectedWarehouseId: string;
  currencySymbol?: string;
  userRole: UserRole;
  isDark: boolean;
  onSelectWarehouse: (warehouseId: string) => void;
  onNavigate: (page: NavigationPage) => void;
  onOpenAddProduct: () => void;
  onRestockProduct: (warehouseId: string, productId: string) => void;
}

export function DashboardView({
  warehouses,
  products,
  warehouseStocks,
  movements,
  metrics,
  valuationSummary,
  selectedWarehouseId,
  currencySymbol = '₹',
  userRole,
  isDark,
  onSelectWarehouse,
  onNavigate,
  onOpenAddProduct,
  onRestockProduct,
}: DashboardViewProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const isAdmin = userRole === 'admin';

  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === 'Active'),
    [warehouses]
  );

  const selectedWarehouse = useMemo(
    () => warehouses.find((w) => w.id === selectedWarehouseId) ?? null,
    [warehouses, selectedWarehouseId]
  );

  const isAllMode = selectedWarehouseId === 'ALL' || !selectedWarehouse;

  const scopedMovements = useMemo(
    () =>
      isAllMode
        ? movements
        : movements.filter((m) => m.warehouseId === selectedWarehouseId),
    [movements, isAllMode, selectedWarehouseId]
  );

  const scopedItems = useMemo(
    () =>
      resolveWarehouseProductItems(
        products,
        warehouseStocks,
        warehouses,
        isAllMode ? 'ALL' : selectedWarehouseId
      ),
    [products, warehouseStocks, warehouses, isAllMode, selectedWarehouseId]
  );

  const warehouseSummaries = useMemo(
    () => computeWarehouseSummaries(activeWarehouses, products, warehouseStocks, movements),
    [activeWarehouses, products, warehouseStocks, movements]
  );

  const activitySeries = useMemo(
    () => buildActivityChartSeries(scopedMovements, 6),
    [scopedMovements]
  );
  const lowStockItems = useMemo(
    () => getLowStockProducts(scopedItems).slice(0, 4),
    [scopedItems]
  );
  const recentTransactions = useMemo(
    () => scopedMovements.slice(0, 6),
    [scopedMovements]
  );

  const valuation = useMemo(() => {
    if (isAllMode && valuationSummary) {
      return valuationSummary;
    }
    return computeStockValuation(scopedItems, isAllMode ? products : undefined);
  }, [isAllMode, valuationSummary, scopedItems, products]);

  const maxActivityValue = useMemo(() => {
    const maxVal = activitySeries.reduce(
      (max, pt) => Math.max(max, pt.stockIn, pt.stockOut),
      0
    );
    const ceiling = Math.max(maxVal, 20);
    return Math.ceil(ceiling / 10) * 10;
  }, [activitySeries]);

  const maxWhUnits = useMemo(
    () => Math.max(1, ...warehouseSummaries.map((s) => s.totalStockUnits)),
    [warehouseSummaries]
  );

  const periodTotals = useMemo(
    () =>
      activitySeries.reduce(
        (acc, pt) => ({
          inTotal: acc.inTotal + pt.stockIn,
          outTotal: acc.outTotal + pt.stockOut,
        }),
        { inTotal: 0, outTotal: 0 }
      ),
    [activitySeries]
  );

  const hoveredPoint = activitySeries.find((pt) => pt.dateKey === hoveredDay) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        contextLabel={
          isAllMode
            ? `All Accessible Warehouses · ${activeWarehouses.length} Active`
            : `${selectedWarehouse.code} · ${selectedWarehouse.location}`
        }
        title={isAllMode ? 'Consolidated Network Overview' : selectedWarehouse.name}
        subtitle={
          isAllMode
            ? 'Live multi-warehouse inventory, stock distribution, and recent movements synced with Supabase.'
            : `Isolated warehouse metrics, shelf stock alerts, and movements strictly for ${selectedWarehouse.name}.`
        }
        rightSlot={
          <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {isAdmin ? 'Admin Role · Full Network' : 'Warehouse Staff · RLS Scoped'}
          </p>
        }
      />

      {activeWarehouses.length === 0 && (
        <div
          role="status"
          className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-4 text-sm text-amber-950 dark:text-amber-200"
        >
          <p className="font-semibold">No warehouses assigned to your account yet</p>
          <p className="text-xs mt-1 text-amber-800 dark:text-amber-300">
            Your Supabase profile is active, but PostgreSQL Row Level Security scopes inventory by
            warehouse membership. Ask an Admin to assign you to one or more warehouses.
          </p>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <section
        aria-label="Inventory key metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {isAllMode ? (
          <SpotlightCard
            theme={isDark ? 'dark' : 'light'}
            spotlightColor="#2563EB"
            intensity={0.18}
            borderGlow={0.55}
            spotlightSize={220}
            proximity={60}
            className="rounded-xl! p-0! transition-transform duration-150 hover:-translate-y-0.5"
          >
            <button
              type="button"
              onClick={() => onNavigate('warehouses')}
              className="group w-full h-full text-left p-5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-inset"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  Total Warehouses
                </span>
                <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                  <Building2 className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight tabular-nums">
                <CountUp
                  from={activeWarehouses.length}
                  to={activeWarehouses.length}
                  trigger="load"
                  duration={0.45}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{activeWarehouses.length} active network hubs & stores</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
            </button>
          </SpotlightCard>
        ) : (
          <SpotlightCard
            theme={isDark ? 'dark' : 'light'}
            spotlightColor="#2563EB"
            intensity={0.18}
            borderGlow={0.55}
            spotlightSize={220}
            proximity={60}
            className="rounded-xl! p-0! transition-transform duration-150 hover:-translate-y-0.5"
          >
            <button
              type="button"
              onClick={() => onNavigate('movement-history')}
              className="group w-full h-full text-left p-5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-inset"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  Warehouse Movements
                </span>
                <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                  <History className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight tabular-nums">
                <CountUp to={metrics.recentMovementsCount} trigger="load" duration={0.8} separator="," />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>
                  +{metrics.totalStockInUnits} IN · -{metrics.totalStockOutUnits} OUT
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
            </button>
          </SpotlightCard>
        )}

        <SpotlightCard
          theme={isDark ? 'dark' : 'light'}
          spotlightColor="#2563EB"
          intensity={0.18}
          borderGlow={0.55}
          spotlightSize={220}
          proximity={60}
          className="rounded-xl! p-0! transition-transform duration-150 hover:-translate-y-0.5"
        >
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="group w-full h-full text-left p-5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-inset"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {isAllMode ? 'Total Unique Products' : 'Stocked SKUs'}
              </span>
              <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                <Package className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight tabular-nums">
              <CountUp to={metrics.totalProducts} trigger="load" duration={0.8} separator="," />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                {isAllMode
                  ? 'Deduplicated catalog SKUs'
                  : `Tracked inside ${selectedWarehouse.code}`}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>
        </SpotlightCard>

        <SpotlightCard
          theme={isDark ? 'dark' : 'light'}
          spotlightColor="#2563EB"
          intensity={0.18}
          borderGlow={0.55}
          spotlightSize={220}
          proximity={60}
          className="rounded-xl! p-0! transition-transform duration-150 hover:-translate-y-0.5"
        >
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="group w-full h-full text-left p-5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-inset"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {isAllMode ? 'Combined Stock Quantity' : 'Warehouse Stock Units'}
              </span>
              <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                <Boxes className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight tabular-nums">
              <CountUp to={metrics.totalStockUnits} trigger="load" duration={0.95} separator="," />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                {isAllMode ? 'Units across accessible warehouses' : 'On-hand units in this location'}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>
        </SpotlightCard>

        <SpotlightCard
          theme={isDark ? 'dark' : 'light'}
          spotlightColor={metrics.lowStockCount > 0 ? '#D97706' : '#059669'}
          intensity={0.18}
          borderGlow={0.55}
          spotlightSize={220}
          proximity={60}
          className="rounded-xl! p-0! transition-transform duration-150 hover:-translate-y-0.5"
        >
          <button
            type="button"
            onClick={() => onNavigate('low-stock-alerts')}
            className="group w-full h-full text-left p-5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-inset"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Low Stock Alerts
              </span>
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                  metrics.lowStockCount > 0
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </span>
            </div>
            <div
              className={`mt-3 font-display text-3xl font-semibold tracking-tight tabular-nums ${
                metrics.lowStockCount > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-50'
              }`}
            >
              <CountUp to={metrics.lowStockCount} trigger="load" duration={0.75} />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                {metrics.outOfStockCount > 0
                  ? `${metrics.outOfStockCount} out of stock · ${metrics.lowStockCount} flagged`
                  : metrics.lowStockCount > 0
                    ? 'At or below reorder threshold'
                    : 'All items above reorder threshold'}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>
        </SpotlightCard>
      </section>

      {/* Total Stock Value Card (Strictly Admin-Only Confirmed Purchase Cost × Available Stock) */}
      <section
        aria-label="Total stock value summary"
        className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        {!isAdmin ? (
          <div className="flex items-start gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Total Stock Value (Purchase Cost Basis)
                </h3>
                <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  Admin-Only
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Purchase costs and inventory valuation metrics are restricted to Administrators via
                PostgreSQL Row Level Security. You can still view selling prices and stock
                quantities for your assigned warehouses.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-3.5 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <IndianRupee className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Total Stock Value
                  </span>
                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    Confirmed Purchase Cost × Available Stock
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-medium rounded-md ${
                      valuation.unconfirmedSkuCount > 0
                        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800'
                        : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800'
                    }`}
                  >
                    {valuation.confirmedSkuCount} / {valuation.totalSkuCount} SKUs Confirmed
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                  <span className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight tabular-nums">
                    {formatCurrency(valuation.totalConfirmedValue, currencySymbol)}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {valuation.unconfirmedSkuCount > 0
                      ? 'Valuation requires confirmed purchase costs. Unconfirmed SKUs are excluded from totals.'
                      : 'All SKUs in scope have confirmed purchase costs persisted in PostgreSQL.'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 self-start lg:self-auto shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200/80 dark:border-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>
                  {valuation.unconfirmedSkuCount > 0
                    ? 'Confirm Purchase Costs'
                    : 'Review Purchase Costs'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-6 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4 sm:mb-5">
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Inventory Activity Chart
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Daily units received (Stock IN) vs. issued (Stock OUT){' '}
                {isAllMode ? 'across accessible warehouses' : `in ${selectedWarehouse.name}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-5 text-xs text-slate-600 dark:text-slate-300 shrink-0">
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                <span>Stock IN</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  +{periodTotals.inTotal}
                </span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-700 dark:bg-slate-400 inline-block" />
                <span>Stock OUT</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  -{periodTotals.outTotal}
                </span>
              </span>
            </div>
          </div>

          {activitySeries.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
              No movement records available to plot for this scope.
            </div>
          ) : (
            <div className="w-full min-w-0">
              <div className="relative h-56 sm:h-64 w-full flex items-end pt-8 border-b border-slate-200 dark:border-slate-800">
                <div className="absolute inset-x-0 top-8 bottom-0 flex flex-col justify-between pointer-events-none">
                  {[1, 0.5, 0].map((ratio, idx) => (
                    <div key={ratio} className="flex items-center w-full">
                      <span
                        className={`text-[10px] sm:text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 w-7 sm:w-9 text-right pr-1.5 sm:pr-2 shrink-0 ${
                          idx === 2 ? '-translate-y-1.5' : ''
                        }`}
                      >
                        {Math.round(maxActivityValue * ratio)}
                      </span>
                      <div
                        className={`flex-1 ${
                          idx === 2
                            ? ''
                            : 'border-t border-dashed border-slate-200/80 dark:border-slate-800'
                        }`}
                      />
                    </div>
                  ))}
                </div>

                <div className="relative z-10 flex-1 min-w-0 pl-7 sm:pl-9 h-full flex items-end justify-between sm:justify-around gap-1 sm:gap-3">
                  {activitySeries.map((point, idx) => {
                    const inPct = Math.max(
                      point.stockIn > 0 ? 6 : 0,
                      Math.round((point.stockIn / maxActivityValue) * 100)
                    );
                    const outPct = Math.max(
                      point.stockOut > 0 ? 6 : 0,
                      Math.round((point.stockOut / maxActivityValue) * 100)
                    );
                    const isHovered = hoveredDay === point.dateKey;
                    const tooltipAlign =
                      idx === 0
                        ? 'left-0'
                        : idx === activitySeries.length - 1
                          ? 'right-0'
                          : 'left-1/2 -translate-x-1/2';

                    return (
                      <div
                        key={point.dateKey}
                        onMouseEnter={() => setHoveredDay(point.dateKey)}
                        onMouseLeave={() => setHoveredDay(null)}
                        onClick={() =>
                          setHoveredDay((prev) => (prev === point.dateKey ? null : point.dateKey))
                        }
                        className={`relative flex-1 min-w-0 max-w-[78px] h-full flex flex-col justify-end items-center rounded-t-lg px-0.5 sm:px-1 transition-colors cursor-pointer ${
                          isHovered
                            ? 'bg-blue-50/60 dark:bg-blue-950/40'
                            : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        {isHovered && (
                          <div
                            className={`pointer-events-none absolute -top-7 z-20 ${tooltipAlign} bg-slate-900 dark:bg-slate-800 text-white rounded-md px-2 py-1 shadow-md text-[10px] sm:text-[11px] font-mono tabular-nums whitespace-nowrap`}
                          >
                            <span className="text-blue-300">+{point.stockIn}</span>
                            <span className="text-slate-400 mx-1">/</span>
                            <span className="text-slate-200">-{point.stockOut}</span>
                          </div>
                        )}

                        <div className="w-full h-full flex items-end justify-center gap-0.5 sm:gap-1.5 pt-2">
                          <div
                            title={`${point.label} Stock IN: ${point.stockIn} units`}
                            style={{ height: `${inPct}%` }}
                            className={`w-2.5 sm:w-4 md:w-5 shrink-0 rounded-t-sm transition-all duration-200 ${
                              isHovered
                                ? 'bg-blue-500 shadow-[0_-2px_8px_rgba(37,99,235,0.28)]'
                                : 'bg-blue-600'
                            }`}
                          />
                          <div
                            title={`${point.label} Stock OUT: ${point.stockOut} units`}
                            style={{ height: `${outPct}%` }}
                            className={`w-2.5 sm:w-4 md:w-5 shrink-0 rounded-t-sm transition-all duration-200 ${
                              isHovered
                                ? 'bg-slate-800 dark:bg-slate-300'
                                : 'bg-slate-700 dark:bg-slate-400'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pl-7 sm:pl-9 pt-2.5 flex items-center justify-between sm:justify-around gap-1 sm:gap-3">
                {activitySeries.map((point) => {
                  const isHovered = hoveredDay === point.dateKey;
                  return (
                    <div key={point.dateKey} className="flex-1 min-w-0 max-w-[78px] text-center">
                      <span
                        className={`block text-[10px] sm:text-xs font-mono tabular-nums whitespace-nowrap transition-colors ${
                          isHovered
                            ? 'text-blue-700 dark:text-blue-400 font-semibold'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {point.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                {hoveredPoint ? (
                  <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                    {hoveredPoint.label}:{' '}
                    <span className="text-blue-700 dark:text-blue-400">
                      +{hoveredPoint.stockIn} units IN
                    </span>{' '}
                    · <span>-{hoveredPoint.stockOut} units OUT</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="font-mono">
                      Net {hoveredPoint.stockIn - hoveredPoint.stockOut >= 0 ? '+' : ''}
                      {hoveredPoint.stockIn - hoveredPoint.stockOut}
                    </span>
                  </span>
                ) : (
                  <span>Select or hover any date column to inspect daily IN/OUT unit totals.</span>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('movement-history')}
                  className="text-blue-600 dark:text-blue-400 hover:underline font-medium inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Full movement log</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-6 flex flex-col justify-between gap-6">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Quick Actions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Daily workflows across warehouses
            </p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2.5">
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAddProduct}
                  className="group w-full flex items-center justify-between p-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-[0_1px_3px_rgba(37,99,235,0.28)] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <Plus className="w-4 h-4" />
                    </span>
                    <span className="truncate">Add New Product</span>
                  </span>
                  <ArrowRight className="w-4 h-4 opacity-80 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate('stock-movement')}
                className="group w-full flex items-center justify-between p-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 rounded-xl transition-all duration-150"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                  <span className="truncate">Record Stock IN / OUT</span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('stock-transfer')}
                className="group w-full flex items-center justify-between p-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50/50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700 hover:border-blue-200 dark:hover:border-blue-800 rounded-xl transition-all duration-150"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <ArrowRightLeft className="w-4 h-4" />
                  </span>
                  <span className="truncate">
                    {isAdmin ? 'Transfer Between Warehouses' : 'Request Stock Transfer'}
                  </span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('ai-assistant')}
                className="group w-full flex items-center justify-between p-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50/50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700 hover:border-blue-200 dark:hover:border-blue-800 rounded-xl transition-all duration-150"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </span>
                  <span className="truncate">Ask Inventory Assistant</span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </button>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Needs Attention
              </h4>
              <button
                type="button"
                onClick={() => onNavigate('low-stock-alerts')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                View all ({metrics.lowStockCount})
              </button>
            </div>

            {lowStockItems.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No products are currently below their reorder level in this view.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {lowStockItems.map((item) => {
                  const status = getStockHealthStatus(item.availableStock, item.reorderLevel);
                  const ratioPct =
                    item.reorderLevel > 0
                      ? Math.min(100, Math.round((item.availableStock / item.reorderLevel) * 100))
                      : 0;
                  return (
                    <li
                      key={item.stockRecordId}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.name}
                        </p>
                        {isAllMode && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.warehouseName} ({item.warehouseCode})
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {item.availableStock} / {item.reorderLevel} min ·{' '}
                          <span
                            className={
                              status === 'Out of Stock'
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {status}
                          </span>
                        </p>
                        <div className="mt-1.5 w-full max-w-[140px] h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            style={{
                              width: `${Math.max(item.availableStock === 0 ? 0 : 12, ratioPct)}%`,
                            }}
                            className={`h-full rounded-full ${
                              status === 'Out of Stock' ? 'bg-red-500' : 'bg-amber-500'
                            }`}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRestockProduct(item.warehouseId, item.id)}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 px-2.5 py-1 rounded-md bg-blue-50/70 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors whitespace-nowrap shrink-0"
                      >
                        Restock
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      {isAllMode && warehouseSummaries.length > 0 && (
        <section className="min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-6 overflow-hidden space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Warehouse-Wise Stock Distribution & Comparison
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click any warehouse to switch into its isolated operational dashboard
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              <span>Open full reports</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {warehouseSummaries.map((s) => {
              const barPct = Math.max(8, Math.round((s.totalStockUnits / maxWhUnits) * 100));
              const sharePct =
                metrics.totalStockUnits > 0
                  ? Math.round((s.totalStockUnits / metrics.totalStockUnits) * 100)
                  : 0;
              return (
                <button
                  key={s.warehouse.id}
                  type="button"
                  onClick={() => onSelectWarehouse(s.warehouse.id)}
                  className="text-left p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 hover:border-blue-300 dark:hover:border-blue-800 transition-all space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {s.warehouse.name}
                      </p>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {s.warehouse.code}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                      {sharePct}%
                    </span>
                  </div>

                  <div className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                    <div
                      style={{ width: `${barPct}%` }}
                      className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    <span>{s.totalStockUnits.toLocaleString()} units</span>
                    <span>{s.totalProducts} SKUs</span>
                    <span
                      className={
                        s.lowStockCount > 0
                          ? 'text-amber-700 dark:text-amber-400 font-semibold'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }
                    >
                      {s.lowStockCount} alerts
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent Transactions Table */}
      <section className="min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Transactions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAllMode
                ? 'Latest stock movements across accessible active warehouses'
                : `Latest stock movements in ${selectedWarehouse.name}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('movement-history')}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap self-start sm:self-auto"
          >
            <span>Open Movement History</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[720px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 sm:px-6">Product</th>
                <th className="py-3 px-4">Warehouse</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Quantity</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4 sm:px-6 text-right">Date & Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {recentTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No stock movements recorded yet for this warehouse scope.
                  </td>
                </tr>
              ) : (
                recentTransactions.map((mov) => (
                  <tr
                    key={mov.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 sm:px-6">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {mov.productName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {mov.sku}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {mov.warehouseName}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {mov.type === 'IN' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                          <span>Stock IN</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          <span>Stock OUT</span>
                        </span>
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        mov.type === 'IN'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {mov.type === 'IN' ? `+${mov.quantity}` : `-${mov.quantity}`}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {mov.reference}
                    </td>
                    <td className="py-3 px-4 sm:px-6 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(mov.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
