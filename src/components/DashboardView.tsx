import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Boxes,
  History,
  Package,
  Plus,
} from 'lucide-react';
import {
  DashboardMetrics,
  NavigationPage,
  Product,
  StockMovement,
} from '../types/inventory';
import { formatDateTime } from '../utils/formatters';
import {
  buildActivityChartSeries,
  getLowStockProducts,
  getStockHealthStatus,
} from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';
import CountUp from './reactbits/CountUp';
import SpotlightCard from './reactbits/SpotlightCard';

interface DashboardViewProps {
  products: Product[];
  movements: StockMovement[];
  metrics: DashboardMetrics;
  onNavigate: (page: NavigationPage) => void;
  onOpenAddProduct: () => void;
  onRestockProduct: (productId: string) => void;
}

export function DashboardView({
  products,
  movements,
  metrics,
  onNavigate,
  onOpenAddProduct,
  onRestockProduct,
}: DashboardViewProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const activitySeries = useMemo(() => buildActivityChartSeries(movements, 6), [movements]);
  const lowStockItems = useMemo(() => getLowStockProducts(products).slice(0, 4), [products]);
  const recentTransactions = useMemo(() => movements.slice(0, 6), [movements]);

  const maxActivityValue = useMemo(() => {
    const maxVal = activitySeries.reduce(
      (max, pt) => Math.max(max, pt.stockIn, pt.stockOut),
      0
    );
    const ceiling = Math.max(maxVal, 20);
    // Round up cleanly to nearest multiple of 10 for crisp axis ticks
    return Math.ceil(ceiling / 10) * 10;
  }, [activitySeries]);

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
      {/* Page Header with React Bits BlurText */}
      <PageHeader
        title="Store Overview"
        subtitle="Campus stationery inventory health, daily stock activity, and recent transactions."
        rightSlot={
          <p className="text-xs text-slate-500 whitespace-nowrap">
            Prototype view · Sample store dataset
          </p>
        }
      />

      {/* 4 KPI Summary Cards with React Bits SpotlightCard & CountUp */}
      <section aria-label="Inventory key metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SpotlightCard
          theme="light"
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
              <span className="text-sm font-medium text-slate-600">Total Products</span>
              <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                <Package className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-3xl font-semibold text-slate-900 tracking-tight tabular-nums">
              <CountUp to={metrics.totalProducts} trigger="load" duration={0.8} separator="," />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Active catalog SKUs · Sample data</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>
        </SpotlightCard>

        <SpotlightCard
          theme="light"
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
              <span className="text-sm font-medium text-slate-600">Total Stock Units</span>
              <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                <Boxes className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-3xl font-semibold text-slate-900 tracking-tight tabular-nums">
              <CountUp to={metrics.totalStockUnits} trigger="load" duration={0.95} separator="," />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>On-hand units across all shelves</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>
        </SpotlightCard>

        <SpotlightCard
          theme="light"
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
              <span className="text-sm font-medium text-slate-600">Low Stock Products</span>
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                  metrics.lowStockCount > 0
                    ? 'bg-amber-50 text-amber-600'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </span>
            </div>
            <div
              className={`mt-3 font-display text-3xl font-semibold tracking-tight tabular-nums ${
                metrics.lowStockCount > 0 ? 'text-amber-700' : 'text-slate-900'
              }`}
            >
              <CountUp to={metrics.lowStockCount} trigger="load" duration={0.75} />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>
                {metrics.lowStockCount > 0
                  ? 'At or below reorder threshold'
                  : 'All items above reorder threshold'}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>
        </SpotlightCard>

        <SpotlightCard
          theme="light"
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
              <span className="text-sm font-medium text-slate-600">Recent Stock Movements</span>
              <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                <History className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-3xl font-semibold text-slate-900 tracking-tight tabular-nums">
              <CountUp to={metrics.recentMovementsCount} trigger="load" duration={0.85} separator="," />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 tabular-nums">
              <span>
                +{metrics.totalStockInUnits} IN · -{metrics.totalStockOutUnits} OUT
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>
        </SpotlightCard>
      </section>

      {/* Main Content Grid: Redesigned Activity Chart + Quick Actions & Attention Items */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Inventory Activity Chart */}
        <section className="xl:col-span-2 min-w-0 w-full bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-6 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4 sm:mb-5">
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Inventory Activity Chart
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily units received (Stock IN) vs. issued (Stock OUT)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-5 text-xs text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                <span>Stock IN</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  +{periodTotals.inTotal}
                </span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-700 inline-block" />
                <span>Stock OUT</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  -{periodTotals.outTotal}
                </span>
              </span>
            </div>
          </div>

          {activitySeries.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
              No movement records available to plot.
            </div>
          ) : (
            <div className="w-full min-w-0">
              <div className="relative h-56 sm:h-64 w-full flex items-end pt-8 border-b border-slate-200">
                {/* Dashed horizontal grid reference lines */}
                <div className="absolute inset-x-0 top-8 bottom-0 flex flex-col justify-between pointer-events-none">
                  {[1, 0.5, 0].map((ratio, idx) => (
                    <div key={ratio} className="flex items-center w-full">
                      <span
                        className={`text-[10px] sm:text-[11px] font-mono tabular-nums text-slate-400 w-7 sm:w-9 text-right pr-1.5 sm:pr-2 shrink-0 ${
                          idx === 2 ? '-translate-y-1.5' : ''
                        }`}
                      >
                        {Math.round(maxActivityValue * ratio)}
                      </span>
                      <div
                        className={`flex-1 ${
                          idx === 2 ? '' : 'border-t border-dashed border-slate-200/80'
                        }`}
                      />
                    </div>
                  ))}
                </div>

                {/* Bar Groups with edge-safe floating tooltip */}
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
                          isHovered ? 'bg-blue-50/60' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        {/* Floating Tooltip */}
                        {isHovered && (
                          <div
                            className={`pointer-events-none absolute -top-7 z-20 ${tooltipAlign} bg-slate-900 text-white rounded-md px-2 py-1 shadow-md text-[10px] sm:text-[11px] font-mono tabular-nums whitespace-nowrap`}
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
                              isHovered ? 'bg-blue-500 shadow-[0_-2px_8px_rgba(37,99,235,0.28)]' : 'bg-blue-600'
                            }`}
                          />
                          <div
                            title={`${point.label} Stock OUT: ${point.stockOut} units`}
                            style={{ height: `${outPct}%` }}
                            className={`w-2.5 sm:w-4 md:w-5 shrink-0 rounded-t-sm transition-all duration-200 ${
                              isHovered ? 'bg-slate-800' : 'bg-slate-700'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* X-Axis Labels */}
              <div className="pl-7 sm:pl-9 pt-2.5 flex items-center justify-between sm:justify-around gap-1 sm:gap-3">
                {activitySeries.map((point) => {
                  const isHovered = hoveredDay === point.dateKey;
                  return (
                    <div key={point.dateKey} className="flex-1 min-w-0 max-w-[78px] text-center">
                      <span
                        className={`block text-[10px] sm:text-xs font-mono tabular-nums whitespace-nowrap transition-colors ${
                          isHovered ? 'text-blue-700 font-semibold' : 'text-slate-600'
                        }`}
                      >
                        {point.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Hover / Tap Readout */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                {hoveredPoint ? (
                  <span className="font-medium text-slate-800 tabular-nums">
                    {hoveredPoint.label}:{' '}
                    <span className="text-blue-700">+{hoveredPoint.stockIn} units IN</span> ·{' '}
                    <span className="text-slate-800">-{hoveredPoint.stockOut} units OUT</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="font-mono text-slate-700">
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
                  className="text-blue-600 hover:text-blue-700 font-medium inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Full movement log</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Quick Actions & Low Stock Watchlist */}
        <section className="min-w-0 bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-6 flex flex-col justify-between gap-6">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">Quick Actions</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Common daily workflows for store staff
            </p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={onOpenAddProduct}
                className="group w-full flex items-center justify-between p-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-[0_1px_3px_rgba(37,99,235,0.28)] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                    <Plus className="w-4 h-4" />
                  </span>
                  <span className="truncate">Add New Product</span>
                </span>
                <ArrowRight className="w-4 h-4 opacity-80 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('stock-movement')}
                className="group w-full flex items-center justify-between p-2.5 text-sm font-medium text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                  <span className="truncate">Record Stock IN / OUT</span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-slate-600" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('ai-assistant')}
                className="group w-full flex items-center justify-between p-2.5 text-sm font-medium text-slate-800 bg-white hover:bg-blue-50/50 border border-slate-200 hover:border-blue-200 rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </span>
                  <span className="truncate">Ask AI Assistant (Demo)</span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </button>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200/80">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold text-slate-900">Needs Attention</h4>
              <button
                type="button"
                onClick={() => onNavigate('low-stock-alerts')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                View all ({metrics.lowStockCount})
              </button>
            </div>

            {lowStockItems.length === 0 ? (
              <p className="text-xs text-slate-500">
                No products are currently below their reorder level.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {lowStockItems.map((item) => {
                  const status = getStockHealthStatus(item.availableStock, item.reorderLevel);
                  const ratioPct =
                    item.reorderLevel > 0
                      ? Math.min(100, Math.round((item.availableStock / item.reorderLevel) * 100))
                      : 0;
                  return (
                    <li key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-slate-900 truncate">{item.name}</p>
                        <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                          {item.availableStock} / {item.reorderLevel} min ·{' '}
                          <span
                            className={
                              status === 'Out of Stock' ? 'text-red-600 font-medium' : 'text-amber-700'
                            }
                          >
                            {status}
                          </span>
                        </p>
                        <div className="mt-1.5 w-full max-w-[140px] h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            style={{ width: `${Math.max(item.availableStock === 0 ? 0 : 12, ratioPct)}%` }}
                            className={`h-full rounded-full ${
                              status === 'Out of Stock' ? 'bg-red-500' : 'bg-amber-500'
                            }`}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRestockProduct(item.id)}
                        className="text-xs font-medium text-blue-600 hover:text-blue-700 px-2.5 py-1 rounded-md bg-blue-50/70 hover:bg-blue-100/80 transition-colors whitespace-nowrap shrink-0"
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

      {/* Recent Transactions Table */}
      <section className="min-w-0 w-full bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Recent Transactions
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest simulated stock receipts and counter issues
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('movement-history')}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap self-start sm:self-auto"
          >
            <span>Open Movement History</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[660px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-medium text-slate-500">
                <th className="py-3 px-4 sm:px-6">Product</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Quantity</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4 sm:px-6 text-right">Date & Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {recentTransactions.map((mov) => (
                <tr key={mov.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 sm:px-6">
                    <div className="font-medium text-slate-900">{mov.productName}</div>
                    <div className="text-xs text-slate-500 font-mono">{mov.sku}</div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {mov.type === 'IN' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                        <span>Stock IN</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        <span>Stock OUT</span>
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                    {mov.type === 'IN' ? `+${mov.quantity}` : `-${mov.quantity}`}
                  </td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs truncate">{mov.reference}</td>
                  <td className="py-3 px-4 sm:px-6 text-right text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
                    {formatDateTime(mov.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
