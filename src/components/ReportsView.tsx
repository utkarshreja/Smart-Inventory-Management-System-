import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BarChart3,
  Boxes,
  Calendar,
  TrendingUp,
} from 'lucide-react';
import {
  Product,
  StockMovement,
  StockTransfer,
  StockValuationSummary,
  StoreSettings,
  UserRole,
  Warehouse,
  WarehouseStock,
} from '../types/inventory';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import {
  computeStockValuation,
  computeWarehouseSummaries,
  resolveWarehouseProductItems,
} from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';
import CountUp from './reactbits/CountUp';
import SpotlightCard from './reactbits/SpotlightCard';

interface ReportsViewProps {
  warehouses: Warehouse[];
  products: Product[];
  warehouseStocks: WarehouseStock[];
  movements: StockMovement[];
  transfers: StockTransfer[];
  valuationSummary?: StockValuationSummary | null;
  settings: StoreSettings;
  selectedWarehouseId: string;
  userRole: UserRole;
  onSelectWarehouse: (warehouseId: string) => void;
  isDark: boolean;
}

type DateRangePreset = 'ALL' | '3D' | '7D' | 'CUSTOM';

export function ReportsView({
  warehouses,
  products,
  warehouseStocks,
  movements,
  transfers,
  valuationSummary,
  settings,
  selectedWarehouseId,
  userRole,
  onSelectWarehouse,
  isDark,
}: ReportsViewProps) {
  const isAdmin = userRole === 'admin';
  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === 'Active'),
    [warehouses]
  );

  const allowAllOption = isAdmin || activeWarehouses.length > 1;
  const [warehouseFilter, setWarehouseFilter] = useState<string>(
    selectedWarehouseId === 'ALL' && !allowAllOption
      ? activeWarehouses[0]?.id ?? 'ALL'
      : selectedWarehouseId
  );
  const [datePreset, setDatePreset] = useState<DateRangePreset>('ALL');

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const thirtyDaysAgoIso = useMemo(() => {
    const d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  }, []);

  const [fromDate, setFromDate] = useState(thirtyDaysAgoIso);
  const [toDate, setToDate] = useState(todayIso);

  useEffect(() => {
    if (selectedWarehouseId === 'ALL' && !allowAllOption) {
      setWarehouseFilter(activeWarehouses[0]?.id ?? 'ALL');
    } else {
      setWarehouseFilter(selectedWarehouseId);
    }
  }, [selectedWarehouseId, allowAllOption, activeWarehouses]);

  const filteredMovements = useMemo(() => {
    const anchorMs = Date.now();
    return movements.filter((m) => {
      if (warehouseFilter !== 'ALL' && m.warehouseId !== warehouseFilter) return false;
      const dateStr = m.createdAt.slice(0, 10);
      if (datePreset === '3D') {
        const ms = new Date(m.createdAt).getTime();
        return anchorMs - ms <= 3 * 24 * 60 * 60 * 1000;
      }
      if (datePreset === '7D') {
        const ms = new Date(m.createdAt).getTime();
        return anchorMs - ms <= 7 * 24 * 60 * 60 * 1000;
      }
      if (datePreset === 'CUSTOM') {
        if (fromDate && dateStr < fromDate) return false;
        if (toDate && dateStr > toDate) return false;
      }
      return true;
    });
  }, [movements, warehouseFilter, datePreset, fromDate, toDate]);

  const filteredTransfers = useMemo(() => {
    const anchorMs = Date.now();
    return transfers.filter((t) => {
      if (
        warehouseFilter !== 'ALL' &&
        t.sourceWarehouseId !== warehouseFilter &&
        t.destinationWarehouseId !== warehouseFilter
      ) {
        return false;
      }
      const dateStr = t.createdAt.slice(0, 10);
      if (datePreset === '3D') {
        const ms = new Date(t.createdAt).getTime();
        return anchorMs - ms <= 3 * 24 * 60 * 60 * 1000;
      }
      if (datePreset === '7D') {
        const ms = new Date(t.createdAt).getTime();
        return anchorMs - ms <= 7 * 24 * 60 * 60 * 1000;
      }
      if (datePreset === 'CUSTOM') {
        if (fromDate && dateStr < fromDate) return false;
        if (toDate && dateStr > toDate) return false;
      }
      return true;
    });
  }, [transfers, warehouseFilter, datePreset, fromDate, toDate]);

  const warehouseSummaries = useMemo(
    () =>
      computeWarehouseSummaries(
        warehouseFilter === 'ALL'
          ? activeWarehouses
          : activeWarehouses.filter((w) => w.id === warehouseFilter),
        products,
        warehouseStocks,
        filteredMovements
      ),
    [activeWarehouses, warehouseFilter, products, warehouseStocks, filteredMovements]
  );

  const scopedItems = useMemo(
    () => resolveWarehouseProductItems(products, warehouseStocks, warehouses, warehouseFilter),
    [products, warehouseStocks, warehouses, warehouseFilter]
  );

  const totalUnits = warehouseSummaries.reduce((sum, s) => sum + s.totalStockUnits, 0);
  const totalIn = filteredMovements
    .filter((m) => m.type === 'IN')
    .reduce((sum, m) => sum + m.quantity, 0);
  const totalOut = filteredMovements
    .filter((m) => m.type === 'OUT')
    .reduce((sum, m) => sum + m.quantity, 0);

  const valuation = useMemo(() => {
    if (warehouseFilter === 'ALL' && valuationSummary) {
      return valuationSummary;
    }
    return computeStockValuation(
      scopedItems,
      warehouseFilter === 'ALL' ? products : undefined
    );
  }, [warehouseFilter, valuationSummary, scopedItems, products]);

  const maxWhUnits = Math.max(1, ...warehouseSummaries.map((s) => s.totalStockUnits));
  const maxFlowUnits = Math.max(
    10,
    ...warehouseSummaries.map((s) => Math.max(s.stockInUnits, s.stockOutUnits))
  );

  const handleWarehouseChange = (id: string) => {
    setWarehouseFilter(id);
    onSelectWarehouse(id);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Warehouse Analytics & Reports"
        subtitle="Cross-warehouse stock distribution, Stock IN vs OUT flow, low-stock comparisons, and transfer audit metrics."
        rightSlot={
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Live analytics · {filteredMovements.length} movements matched
          </span>
        }
      />

      {/* Warehouse & Date-Range Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 min-w-0 w-full lg:w-auto">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0 w-full sm:w-auto">
            <label
              htmlFor="reports-warehouse-filter"
              className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
            >
              Warehouse:
            </label>
            <select
              id="reports-warehouse-filter"
              value={warehouseFilter}
              onChange={(e) => handleWarehouseChange(e.target.value)}
              disabled={!isAdmin && activeWarehouses.length <= 1}
              className="w-full sm:w-auto max-w-full min-w-0 px-3 py-1.5 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-75"
            >
              {allowAllOption && (
                <option value="ALL">All Active Warehouses ({activeWarehouses.length})</option>
              )}
              {activeWarehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label="Date range filter"
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            {(
              [
                { id: 'ALL', label: 'All Dates' },
                { id: '3D', label: 'Last 3 Days' },
                { id: '7D', label: 'Last 7 Days' },
                { id: 'CUSTOM', label: 'Custom' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDatePreset(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                  datePreset === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {datePreset === 'CUSTOM' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-slate-400" />
            <label htmlFor="report-from-date" className="text-slate-500 dark:text-slate-400">
              From
            </label>
            <input
              id="report-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
            />
            <label htmlFor="report-to-date" className="text-slate-500 dark:text-slate-400">
              To
            </label>
            <input
              id="report-to-date"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
            />
          </div>
        )}
      </div>

      {/* Report KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SpotlightCard
          theme={isDark ? 'dark' : 'light'}
          spotlightColor="#2563EB"
          intensity={0.16}
          className="rounded-xl! p-5!"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Total Stock On Hand
            </span>
            <Boxes className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-3 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            <CountUp to={totalUnits} trigger="load" duration={0.8} separator="," />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {!isAdmin
              ? 'Stock valuation is restricted to Administrators'
              : `Confirmed value ${formatCurrency(
                  valuation.totalConfirmedValue,
                  settings.currencySymbol
                )} (${valuation.confirmedSkuCount}/${valuation.totalSkuCount} SKUs confirmed)`}
          </p>
        </SpotlightCard>

        <SpotlightCard
          theme={isDark ? 'dark' : 'light'}
          spotlightColor="#059669"
          intensity={0.16}
          className="rounded-xl! p-5!"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Period Stock IN
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-3 font-display text-3xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            +<CountUp to={totalIn} trigger="load" duration={0.8} separator="," />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Units received across selected range
          </p>
        </SpotlightCard>

        <SpotlightCard
          theme={isDark ? 'dark' : 'light'}
          spotlightColor="#2563EB"
          intensity={0.16}
          className="rounded-xl! p-5!"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Period Stock OUT
            </span>
            <BarChart3 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
          </div>
          <div className="mt-3 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            -<CountUp to={totalOut} trigger="load" duration={0.8} separator="," />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Units issued or dispatched
          </p>
        </SpotlightCard>

        <SpotlightCard
          theme={isDark ? 'dark' : 'light'}
          spotlightColor="#2563EB"
          intensity={0.16}
          className="rounded-xl! p-5!"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Inter-Warehouse Transfers
            </span>
            <ArrowRightLeft className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-3 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            <CountUp to={filteredTransfers.length} trigger="load" duration={0.7} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {filteredTransfers
              .filter((t) => t.status === 'approved')
              .reduce((sum, t) => sum + t.quantity, 0)}{' '}
            approved units transferred
          </p>
        </SpotlightCard>
      </section>

      {/* Responsive Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 sm:p-6 overflow-hidden space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Warehouse Stock Distribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Share of total inventory units and capacity utilization per location
            </p>
          </div>

          <div className="space-y-4">
            {warehouseSummaries.map((s) => {
              const sharePct = totalUnits > 0 ? Math.round((s.totalStockUnits / totalUnits) * 100) : 0;
              const barPct = Math.max(6, Math.round((s.totalStockUnits / maxWhUnits) * 100));
              return (
                <div key={s.warehouse.id} className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {s.warehouse.name}{' '}
                      <span className="font-mono text-slate-400">({s.warehouse.code})</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                      {s.totalStockUnits.toLocaleString()} units ({sharePct}%)
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      style={{ width: `${barPct}%` }}
                      className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 sm:p-6 overflow-hidden space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Warehouse Stock IN vs. Stock OUT
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Inbound vs. outbound unit volume across filtered period
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                Stock IN
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-600 dark:bg-slate-400 inline-block" />
                Stock OUT
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {warehouseSummaries.map((s) => {
              const inPct =
                s.stockInUnits > 0 ? Math.max(6, Math.round((s.stockInUnits / maxFlowUnits) * 100)) : 0;
              const outPct =
                s.stockOutUnits > 0
                  ? Math.max(6, Math.round((s.stockOutUnits / maxFlowUnits) * 100))
                  : 0;
              return (
                <div key={s.warehouse.id} className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {s.warehouse.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">
                        +{s.stockInUnits}
                      </span>{' '}
                      / <span className="font-semibold">-{s.stockOutUnits}</span>
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${inPct}%` }}
                        className="h-full rounded-full bg-blue-600 transition-all duration-300"
                      />
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${outPct}%` }}
                        className="h-full rounded-full bg-slate-600 dark:bg-slate-400 transition-all duration-300"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Low-Stock Comparison Across Warehouses */}
      <section className="min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Warehouse-Wise Low-Stock & Capacity Comparison
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Side-by-side operational comparison across active locations
          </p>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[740px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 sm:px-6">Warehouse</th>
                <th className="py-3 px-4 text-right">Stocked SKUs</th>
                <th className="py-3 px-4 text-right">Total Units</th>
                <th className="py-3 px-4 text-right">Low Stock</th>
                <th className="py-3 px-4 text-right">Out of Stock</th>
                <th className="py-3 px-4 text-right">Stock IN</th>
                <th className="py-3 px-4 sm:px-6 text-right">Stock OUT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {warehouseSummaries.map((s) => (
                <tr
                  key={s.warehouse.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3.5 px-4 sm:px-6">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {s.warehouse.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {s.warehouse.code} · {s.warehouse.managerName}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {s.totalProducts}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {s.totalStockUnits.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        s.lowStockCount > 0
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {s.lowStockCount > 0 && <AlertTriangle className="w-3.5 h-3.5" />}
                      {s.lowStockCount}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-red-600 dark:text-red-400 font-semibold">
                    {s.outOfStockCount}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    +{s.stockInUnits}
                  </td>
                  <td className="py-3.5 px-4 sm:px-6 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    -{s.stockOutUnits}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Filtered Transfer History Table */}
      <section className="min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Transfer History Summary
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Showing {filteredTransfers.length} inter-warehouse transfers matching active filters
          </p>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[740px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 sm:px-6">Reference</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Route</th>
                <th className="py-3 px-4 text-right">Quantity</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 sm:px-6 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredTransfers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No transfers found for the selected warehouse and date range.
                  </td>
                </tr>
              ) : (
                filteredTransfers.map((trf) => (
                  <tr
                    key={trf.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 sm:px-6 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {trf.reference}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {trf.productName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {trf.sku}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                      {trf.sourceWarehouseName} → {trf.destinationWarehouseName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {trf.quantity}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          trf.status === 'approved'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : trf.status === 'rejected'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }
                      >
                        {trf.status === 'approved'
                          ? 'Approved'
                          : trf.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending'}
                      </span>
                    </td>
                    <td className="py-3 px-4 sm:px-6 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(trf.createdAt)}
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
