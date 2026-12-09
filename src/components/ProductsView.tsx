import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Package,
  Plus,
  Search,
  XCircle,
} from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/sampleData';
import {
  Product,
  ProductCategory,
  StoreSettings,
  UserRole,
  Warehouse,
  WarehouseStock,
} from '../types/inventory';
import { formatCurrency } from '../utils/formatters';
import {
  buildConsolidatedProducts,
  filterProducts,
  getStockHealthStatus,
  resolveWarehouseProductItems,
} from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';
import Magnet from './reactbits/Magnet';

interface ProductsViewProps {
  warehouses: Warehouse[];
  products: Product[];
  warehouseStocks: WarehouseStock[];
  settings: StoreSettings;
  selectedWarehouseId: string;
  userRole: UserRole;
  onSelectWarehouse: (warehouseId: string) => void;
  onOpenAddModal: () => void;
  onOpenEditModal: (product: Product, warehouseId?: string) => void;
  onQuickRestock: (warehouseId: string, productId: string) => void;
}

export function ProductsView({
  warehouses,
  products,
  warehouseStocks,
  settings,
  selectedWarehouseId,
  userRole,
  onSelectWarehouse,
  onOpenAddModal,
  onOpenEditModal,
  onQuickRestock,
}: ProductsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All'>('All');
  const [stockFilter, setStockFilter] = useState<'All' | 'Low Stock' | 'In Stock'>('All');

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

  const consolidatedRows = useMemo(
    () => buildConsolidatedProducts(products, warehouseStocks, warehouses),
    [products, warehouseStocks, warehouses]
  );

  const singleWarehouseRows = useMemo(
    () =>
      isAllMode
        ? []
        : resolveWarehouseProductItems(products, warehouseStocks, warehouses, selectedWarehouseId),
    [isAllMode, products, warehouseStocks, warehouses, selectedWarehouseId]
  );

  const filteredConsolidated = useMemo(
    () => filterProducts(consolidatedRows, searchQuery, selectedCategory, stockFilter),
    [consolidatedRows, searchQuery, selectedCategory, stockFilter]
  );

  const filteredSingle = useMemo(
    () => filterProducts(singleWarehouseRows, searchQuery, selectedCategory, stockFilter),
    [singleWarehouseRows, searchQuery, selectedCategory, stockFilter]
  );

  const totalDisplayedBaseCount = isAllMode ? consolidatedRows.length : singleWarehouseRows.length;
  const filteredCount = isAllMode ? filteredConsolidated.length : filteredSingle.length;
  const rowPad = settings.compactTableDensity ? 'py-2' : 'py-3.5';

  return (
    <div className="space-y-6">
      <PageHeader
        contextLabel={
          isAllMode
            ? `Accessible Warehouses · ${consolidatedRows.length} Unique SKUs`
            : `${selectedWarehouse.name} (${selectedWarehouse.code})`
        }
        title="Product Catalog"
        subtitle={
          isAllMode
            ? 'Consolidated unique stationery SKUs with combined stock totals and per-warehouse distribution.'
            : `Isolated shelf stock and reorder thresholds inside ${selectedWarehouse.name}.`
        }
        rightSlot={
          isAdmin ? (
            <Magnet padding={34} magnetStrength={7} maxOffset={4} scale={1.015}>
              <button
                type="button"
                onClick={onOpenAddModal}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 hover:shadow-[0_4px_12px_rgba(37,99,235,0.28)] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </Magnet>
          ) : undefined
        }
      />

      {/* Search, Warehouse & Category Filter Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="product-search" className="sr-only">
              Search products by name, SKU, or supplier
            </label>
            <input
              id="product-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product name, SKU, or supplier..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <label htmlFor="products-warehouse-filter" className="sr-only">
              Filter by warehouse
            </label>
            <select
              id="products-warehouse-filter"
              value={isAllMode ? 'ALL' : selectedWarehouseId}
              onChange={(e) => onSelectWarehouse(e.target.value)}
              disabled={!isAdmin && activeWarehouses.length <= 1}
              className="w-full sm:w-auto max-w-full min-w-0 px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-75"
            >
              {allowAllOption && <option value="ALL">All Warehouses (Consolidated)</option>}
              {activeWarehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>

            <label htmlFor="category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="category-filter"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as ProductCategory | 'All')}
              className="w-full sm:w-auto max-w-full min-w-0 px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="All">All Categories ({totalDisplayedBaseCount})</option>
              {PRODUCT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label="Filter by stock status"
              className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
            >
              {(['All', 'In Stock', 'Low Stock'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setStockFilter(option)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                    stockFilter === option
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="tabular-nums">
            Showing {filteredCount} of {totalDisplayedBaseCount}{' '}
            {isAllMode ? 'unique products' : `products in ${selectedWarehouse.name}`}
          </span>
          {(searchQuery || selectedCategory !== 'All' || stockFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setStockFilter('All');
              }}
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Product Table */}
      <div className="min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {filteredCount === 0 ? (
          <div className="p-12 text-center">
            <Package className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              No matching products found
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Try clearing your search or category filter
              {isAdmin ? ', or add a new stationery item.' : '.'}
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setStockFilter('All');
                }}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Clear Filters
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAddModal}
                  className="px-3.5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                >
                  Add Product
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[820px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 sm:px-6">Product Name</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Category</th>
                  {isAllMode && <th className="py-3 px-4">Warehouse Distribution</th>}
                  <th className="py-3 px-4 text-right">
                    {isAllMode ? 'Combined Stock' : 'Available Stock'}
                  </th>
                  <th className="py-3 px-4 text-right">Reorder Level</th>
                  <th className="py-3 px-4 text-right">Selling Price</th>
                  {isAdmin && <th className="py-3 px-4 text-right">Purchase Cost</th>}
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {isAllMode
                  ? filteredConsolidated.map((product) => {
                      const status = getStockHealthStatus(
                        product.availableStock,
                        product.reorderLevel
                      );
                      const firstLowAllocation = product.breakdown.find(
                        (b) => b.availableStock <= b.reorderLevel
                      );
                      const fallbackWhId =
                        firstLowAllocation?.warehouseId ??
                        product.breakdown[0]?.warehouseId ??
                        activeWarehouses[0]?.id;

                      return (
                        <tr
                          key={product.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className={`${rowPad} px-4 sm:px-6`}>
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {product.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {product.supplier}
                            </div>
                          </td>
                          <td
                            className={`${rowPad} px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap`}
                          >
                            {product.sku}
                          </td>
                          <td
                            className={`${rowPad} px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap`}
                          >
                            {product.category}
                          </td>
                          <td className={`${rowPad} px-4`}>
                            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              {product.warehouseCount}{' '}
                              {product.warehouseCount === 1 ? 'warehouse' : 'warehouses'}
                              {product.lowStockWarehouseCount > 0 && (
                                <span className="ml-1.5 text-amber-700 dark:text-amber-400">
                                  ({product.lowStockWarehouseCount} low)
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                              {product.breakdown
                                .map((b) => `${b.warehouseCode.replace('WH-', '')}: ${b.availableStock}`)
                                .join(' · ') || 'No allocations'}
                            </div>
                          </td>
                          <td
                            className={`${rowPad} px-4 text-right font-mono tabular-nums font-semibold ${
                              product.availableStock <= product.reorderLevel
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {product.availableStock}
                          </td>
                          <td
                            className={`${rowPad} px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400`}
                          >
                            {product.reorderLevel}
                          </td>
                          <td
                            className={`${rowPad} px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300`}
                          >
                            {formatCurrency(product.sellingPrice, settings.currencySymbol)}
                          </td>
                          {isAdmin && (
                            <td className={`${rowPad} px-4 text-right whitespace-nowrap`}>
                              {product.costConfirmed && product.purchaseCost !== null ? (
                                <div className="inline-flex flex-col items-end">
                                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                                    {formatCurrency(product.purchaseCost, settings.currencySymbol)}
                                  </span>
                                  <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                                    Confirmed
                                  </span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onOpenEditModal(product, fallbackWhId)}
                                  className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors"
                                >
                                  Unconfirmed
                                </button>
                              )}
                            </td>
                          )}
                          <td className={`${rowPad} px-4 whitespace-nowrap`}>
                            {status === 'In Stock' && product.lowStockWarehouseCount === 0 && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>In Stock</span>
                              </span>
                            )}
                            {status === 'In Stock' && product.lowStockWarehouseCount > 0 && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Site Alert</span>
                              </span>
                            )}
                            {status === 'Low Stock' && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Low Stock</span>
                              </span>
                            )}
                            {status === 'Critical' && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-400">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                <span>Critical</span>
                              </span>
                            )}
                            {status === 'Out of Stock' && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Out of Stock</span>
                              </span>
                            )}
                          </td>
                          <td className={`${rowPad} px-4 sm:px-6 text-right whitespace-nowrap`}>
                            <div className="inline-flex items-center justify-end gap-2">
                              {firstLowAllocation && fallbackWhId && (
                                <button
                                  type="button"
                                  onClick={() => onQuickRestock(fallbackWhId, product.id)}
                                  className="px-2.5 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md transition-colors"
                                >
                                  Restock
                                </button>
                              )}
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => onOpenEditModal(product, fallbackWhId)}
                                  aria-label={`Edit ${product.name}`}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  : filteredSingle.map((item) => {
                      const status = getStockHealthStatus(item.availableStock, item.reorderLevel);
                      return (
                        <tr
                          key={item.stockRecordId}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className={`${rowPad} px-4 sm:px-6`}>
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {item.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {item.supplier}
                            </div>
                          </td>
                          <td
                            className={`${rowPad} px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap`}
                          >
                            {item.sku}
                          </td>
                          <td
                            className={`${rowPad} px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap`}
                          >
                            {item.category}
                          </td>
                          <td
                            className={`${rowPad} px-4 text-right font-mono tabular-nums font-semibold ${
                              item.availableStock <= item.reorderLevel
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.availableStock}
                          </td>
                          <td
                            className={`${rowPad} px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400`}
                          >
                            {item.reorderLevel}
                          </td>
                          <td
                            className={`${rowPad} px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300`}
                          >
                            {formatCurrency(item.sellingPrice, settings.currencySymbol)}
                          </td>
                          {isAdmin && (
                            <td className={`${rowPad} px-4 text-right whitespace-nowrap`}>
                              {item.costConfirmed && item.purchaseCost !== null ? (
                                <div className="inline-flex flex-col items-end">
                                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                                    {formatCurrency(item.purchaseCost, settings.currencySymbol)}
                                  </span>
                                  <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                                    Confirmed
                                  </span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onOpenEditModal(item, item.warehouseId)}
                                  className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors"
                                >
                                  Unconfirmed
                                </button>
                              )}
                            </td>
                          )}
                          <td className={`${rowPad} px-4 whitespace-nowrap`}>
                            {status === 'In Stock' && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>In Stock</span>
                              </span>
                            )}
                            {status === 'Low Stock' && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Low Stock</span>
                              </span>
                            )}
                            {status === 'Critical' && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-400">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                <span>Critical</span>
                              </span>
                            )}
                            {status === 'Out of Stock' && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Out of Stock</span>
                              </span>
                            )}
                          </td>
                          <td className={`${rowPad} px-4 sm:px-6 text-right whitespace-nowrap`}>
                            <div className="inline-flex items-center justify-end gap-2">
                              {item.availableStock <= item.reorderLevel && (
                                <button
                                  type="button"
                                  onClick={() => onQuickRestock(item.warehouseId, item.id)}
                                  className="px-2.5 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md transition-colors"
                                >
                                  Restock
                                </button>
                              )}
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => onOpenEditModal(item, item.warehouseId)}
                                  aria-label={`Edit ${item.name}`}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                              )}
                            </div>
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
