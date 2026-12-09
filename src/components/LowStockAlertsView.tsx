import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  PackagePlus,
  XCircle,
} from 'lucide-react';
import {
  Product,
  StockHealthStatus,
  StoreSettings,
  UserRole,
  Warehouse,
  WarehouseStock,
} from '../types/inventory';
import {
  getLowStockProducts,
  getStockHealthStatus,
  getSuggestedRestockQuantity,
  resolveWarehouseProductItems,
} from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';

interface LowStockAlertsViewProps {
  warehouses: Warehouse[];
  products: Product[];
  warehouseStocks: WarehouseStock[];
  settings: StoreSettings;
  selectedWarehouseId: string;
  userRole: UserRole;
  onSelectWarehouse: (warehouseId: string) => void;
  onRestockProduct: (
    warehouseId: string,
    productId: string,
    suggestedQuantity: number
  ) => void;
}

export function LowStockAlertsView({
  warehouses,
  products,
  warehouseStocks,
  settings,
  selectedWarehouseId,
  userRole,
  onSelectWarehouse,
  onRestockProduct,
}: LowStockAlertsViewProps) {
  const [priorityFilter, setPriorityFilter] = useState<
    'ALL' | Exclude<StockHealthStatus, 'In Stock'>
  >('ALL');

  const isAdmin = userRole === 'admin';
  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === 'Active'),
    [warehouses]
  );

  const selectedWarehouse = useMemo(
    () => activeWarehouses.find((w) => w.id === selectedWarehouseId) ?? null,
    [activeWarehouses, selectedWarehouseId]
  );

  const allowAllOption = isAdmin || activeWarehouses.length > 1;
  const isAllMode = (selectedWarehouseId === 'ALL' && allowAllOption) || !selectedWarehouse;

  const scopedLowStockItems = useMemo(() => {
    const resolved = resolveWarehouseProductItems(
      products,
      warehouseStocks,
      warehouses,
      isAllMode ? 'ALL' : selectedWarehouseId
    );
    return getLowStockProducts(resolved);
  }, [products, warehouseStocks, warehouses, isAllMode, selectedWarehouseId]);

  const filteredItems = useMemo(() => {
    if (priorityFilter === 'ALL') return scopedLowStockItems;
    return scopedLowStockItems.filter(
      (item) => getStockHealthStatus(item.availableStock, item.reorderLevel) === priorityFilter
    );
  }, [scopedLowStockItems, priorityFilter]);

  const outOfStockCount = scopedLowStockItems.filter((p) => p.availableStock === 0).length;
  const totalRecommendedUnits = scopedLowStockItems.reduce(
    (sum, p) => sum + getSuggestedRestockQuantity(p, settings.defaultReorderMultiplier),
    0
  );

  return (
    <div className="space-y-6">
      <PageHeader
        contextLabel={
          isAllMode
            ? `Accessible Active Warehouses (${activeWarehouses.length})`
            : `${selectedWarehouse.name} (${selectedWarehouse.code})`
        }
        title="Low Stock Alerts"
        subtitle="Independent per-warehouse alert monitoring for items at or below reorder threshold."
        rightSlot={
          <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            {scopedLowStockItems.length} flagged · {outOfStockCount} out of stock · +
            {totalRecommendedUnits} suggested units
          </div>
        }
      />

      {/* Warehouse & Priority Filter Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0 w-full lg:w-auto">
          <label
            htmlFor="alerts-warehouse-filter"
            className="text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Warehouse:
          </label>
          <select
            id="alerts-warehouse-filter"
            value={isAllMode ? 'ALL' : selectedWarehouseId}
            onChange={(e) => onSelectWarehouse(e.target.value)}
            disabled={!isAdmin && activeWarehouses.length <= 1}
            className="w-full sm:w-auto max-w-full min-w-0 px-3 py-1.5 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-75"
          >
            {allowAllOption && <option value="ALL">All Warehouses</option>}
            {activeWarehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.code})
              </option>
            ))}
          </select>
        </div>

        <div
          role="group"
          aria-label="Filter alerts by priority"
          className="inline-flex flex-wrap items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start lg:self-auto"
        >
          {(['ALL', 'Out of Stock', 'Critical', 'Low Stock'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setPriorityFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                priorityFilter === status
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {status === 'ALL' ? 'All Priorities' : status}
            </button>
          ))}
        </div>
      </div>

      {/* Table or Healthy Empty State */}
      <div className="min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-12 text-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {scopedLowStockItems.length === 0
                ? 'All inventory levels are healthy'
                : 'No alerts match this priority filter'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              {scopedLowStockItems.length === 0
                ? 'Every stationery allocation in this scope currently exceeds its configured reorder threshold.'
                : 'Try switching back to All Priorities or another warehouse.'}
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[840px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 sm:px-6">Warehouse</th>
                  <th className="py-3 px-4">Product Name</th>
                  <th className="py-3 px-4 text-right">Current Qty</th>
                  <th className="py-3 px-4 text-right">Reorder Level</th>
                  <th className="py-3 px-4">Alert Priority</th>
                  <th className="py-3 px-4">Suggested Restock Action</th>
                  <th className="py-3 px-4 sm:px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredItems.map((item) => {
                  const status = getStockHealthStatus(item.availableStock, item.reorderLevel);
                  const suggestedQty = getSuggestedRestockQuantity(
                    item,
                    settings.defaultReorderMultiplier
                  );
                  const ratioPct =
                    item.reorderLevel > 0
                      ? Math.min(100, Math.round((item.availableStock / item.reorderLevel) * 100))
                      : 0;

                  return (
                    <tr
                      key={item.stockRecordId}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 sm:px-6">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {item.warehouseName}
                        </div>
                        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {item.warehouseCode}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {item.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                          {item.sku} · {item.supplier}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex flex-col items-end gap-1">
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              item.availableStock === 0
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {item.availableStock}
                          </span>
                          <div className="w-12 h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              style={{
                                width: `${Math.max(item.availableStock === 0 ? 0 : 14, ratioPct)}%`,
                              }}
                              className={`h-full rounded-full ${
                                item.availableStock === 0 ? 'bg-red-500' : 'bg-amber-500'
                              }`}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {item.reorderLevel}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {status === 'Out of Stock' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Out of Stock</span>
                          </span>
                        ) : status === 'Critical' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-400">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            <span>Critical</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Low Stock</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                          <PackagePlus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                          <span className="tabular-nums">
                            Order +{suggestedQty} units for {item.warehouseCode}
                          </span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onRestockProduct(item.warehouseId, item.id, suggestedQty)}
                          className="group inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md shadow-[0_1px_2px_rgba(37,99,235,0.25)] hover:bg-blue-700 transition-all"
                        >
                          <span>Restock Now</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
