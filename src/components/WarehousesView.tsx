import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  Boxes,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  MapPin,
  Package,
  Plus,
  Search,
  User,
  XCircle,
} from 'lucide-react';
import {
  NavigationPage,
  Product,
  StockMovement,
  StockTransfer,
  StoreSettings,
  UserRole,
  Warehouse,
  WarehouseFormValues,
  WarehouseStatus,
  WarehouseStock,
} from '../types/inventory';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import {
  computeWarehouseSummaries,
  getStockHealthStatus,
} from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';
import CountUp from './reactbits/CountUp';
import Magnet from './reactbits/Magnet';
import SpotlightCard from './reactbits/SpotlightCard';
import { WarehouseModal } from './WarehouseModal';

interface WarehousesViewProps {
  warehouses: Warehouse[];
  products: Product[];
  warehouseStocks: WarehouseStock[];
  movements: StockMovement[];
  transfers: StockTransfer[];
  settings: StoreSettings;
  userRole: UserRole;
  isDark: boolean;
  onSaveWarehouse: (values: WarehouseFormValues, editingId?: string) => Promise<void>;
  onToggleArchiveWarehouse: (warehouseId: string) => Promise<void>;
  onSelectWarehouseScope: (warehouseId: string) => void;
  onNavigate: (page: NavigationPage) => void;
  onRestockItem: (warehouseId: string, productId: string) => void;
}

export function WarehousesView({
  warehouses,
  products,
  warehouseStocks,
  movements,
  transfers,
  settings,
  userRole,
  isDark,
  onSaveWarehouse,
  onToggleArchiveWarehouse,
  onSelectWarehouseScope,
  onNavigate,
  onRestockItem,
}: WarehousesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<WarehouseStatus | 'All'>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const [detailWarehouseId, setDetailWarehouseId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isAdmin = userRole === 'admin';

  const summaries = useMemo(
    () => computeWarehouseSummaries(warehouses, products, warehouseStocks, movements),
    [warehouses, products, warehouseStocks, movements]
  );

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaries.filter(({ warehouse }) => {
      const matchesStatus = statusFilter === 'All' || warehouse.status === statusFilter;
      const matchesSearch =
        !q ||
        warehouse.name.toLowerCase().includes(q) ||
        warehouse.code.toLowerCase().includes(q) ||
        warehouse.location.toLowerCase().includes(q) ||
        warehouse.managerName.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [summaries, searchQuery, statusFilter]);

  const activeDetailSummary = useMemo(
    () => summaries.find((s) => s.warehouse.id === detailWarehouseId) ?? null,
    [summaries, detailWarehouseId]
  );

  const detailItems = useMemo(() => {
    if (!activeDetailSummary) return [];
    const productMap = new Map(products.map((p) => [p.id, p]));
    return warehouseStocks
      .filter((ws) => ws.warehouseId === activeDetailSummary.warehouse.id && productMap.has(ws.productId))
      .map((ws) => {
        const prod = productMap.get(ws.productId)!;
        return {
          ...prod,
          availableStock: ws.availableStock,
          reorderLevel: ws.reorderLevel,
          updatedAt: ws.updatedAt,
          warehouseId: activeDetailSummary.warehouse.id,
          warehouseName: activeDetailSummary.warehouse.name,
          warehouseCode: activeDetailSummary.warehouse.code,
          stockRecordId: ws.id,
        };
      });
  }, [activeDetailSummary, products, warehouseStocks]);

  const detailMovements = useMemo(() => {
    if (!activeDetailSummary) return [];
    return movements.filter((m) => m.warehouseId === activeDetailSummary.warehouse.id).slice(0, 8);
  }, [activeDetailSummary, movements]);

  const detailTransfers = useMemo(() => {
    if (!activeDetailSummary) return [];
    return transfers
      .filter(
        (t) =>
          t.sourceWarehouseId === activeDetailSummary.warehouse.id ||
          t.destinationWarehouseId === activeDetailSummary.warehouse.id
      )
      .slice(0, 6);
  }, [activeDetailSummary, transfers]);

  const handleOpenAdd = () => {
    setActionError(null);
    setEditingWarehouse(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (wh: Warehouse) => {
    setActionError(null);
    setEditingWarehouse(wh);
    setModalOpen(true);
  };

  const handleToggleArchive = async (warehouseId: string) => {
    setActionError(null);
    setTogglingId(warehouseId);
    try {
      await onToggleArchiveWarehouse(warehouseId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update warehouse status.');
    } finally {
      setTogglingId(null);
    }
  };

  if (activeDetailSummary) {
    const wh = activeDetailSummary.warehouse;
    const utilizationPct =
      wh.capacityUnits > 0
        ? Math.min(100, Math.round((activeDetailSummary.totalStockUnits / wh.capacityUnits) * 100))
        : 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setDetailWarehouseId(null)}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Warehouses</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {wh.status === 'Active' && (
              <button
                type="button"
                onClick={() => {
                  onSelectWarehouseScope(wh.id);
                  onNavigate('dashboard');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
              >
                <span>Open Warehouse Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleOpenEdit(wh)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Warehouse</span>
              </button>
            )}
          </div>
        </div>

        <PageHeader
          contextLabel={`${wh.code} · ${wh.status} Warehouse`}
          title={wh.name}
          subtitle={`${wh.location} · Managed by ${wh.managerName}`}
          rightSlot={
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Capacity utilization: {utilizationPct}% ({activeDetailSummary.totalStockUnits} /{' '}
              {wh.capacityUnits} units)
            </div>
          }
        />

        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <SpotlightCard
            theme={isDark ? 'dark' : 'light'}
            spotlightColor="#2563EB"
            intensity={0.18}
            borderGlow={0.55}
            className="rounded-xl! p-5!"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Stocked SKUs
              </span>
              <Package className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="mt-3 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
              <CountUp to={activeDetailSummary.totalProducts} trigger="load" duration={0.7} />
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Assigned stationery lines
            </p>
          </SpotlightCard>

          <SpotlightCard
            theme={isDark ? 'dark' : 'light'}
            spotlightColor="#2563EB"
            intensity={0.18}
            borderGlow={0.55}
            className="rounded-xl! p-5!"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Total Stock Units
              </span>
              <Boxes className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            </div>
            <div className="mt-3 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
              <CountUp
                to={activeDetailSummary.totalStockUnits}
                trigger="load"
                duration={0.85}
                separator=","
              />
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {utilizationPct}% of {wh.capacityUnits.toLocaleString()} capacity
            </p>
          </SpotlightCard>

          <SpotlightCard
            theme={isDark ? 'dark' : 'light'}
            spotlightColor={activeDetailSummary.lowStockCount > 0 ? '#D97706' : '#059669'}
            intensity={0.18}
            borderGlow={0.55}
            className="rounded-xl! p-5!"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Low Stock Alerts
              </span>
              <AlertTriangle
                className={`w-4 h-4 ${
                  activeDetailSummary.lowStockCount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              />
            </div>
            <div
              className={`mt-3 font-display text-3xl font-semibold tabular-nums ${
                activeDetailSummary.lowStockCount > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-50'
              }`}
            >
              <CountUp to={activeDetailSummary.lowStockCount} trigger="load" duration={0.7} />
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {activeDetailSummary.outOfStockCount} out of stock
            </p>
          </SpotlightCard>

          <SpotlightCard
            theme={isDark ? 'dark' : 'light'}
            spotlightColor="#2563EB"
            intensity={0.18}
            borderGlow={0.55}
            className="rounded-xl! p-5!"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Net Movement Volume
              </span>
              <ArrowRightLeft className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="mt-3 font-display text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
              +{activeDetailSummary.stockInUnits} / -{activeDetailSummary.stockOutUnits}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Last activity {formatDateTime(wh.lastActivityAt)}
            </p>
          </SpotlightCard>
        </section>

        {/* Warehouse Inventory Table */}
        <section className="min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Warehouse Stock Allocation
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Isolated quantities and reorder levels maintained for {wh.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stock-transfer')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Transfer stock between warehouses</span>
            </button>
          </div>

          {detailItems.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No products are allocated to this warehouse yet.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[740px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 sm:px-6">Product</th>
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Stock</th>
                    <th className="py-3 px-4 text-right">Reorder</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Cost Value</th>}
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 sm:px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {detailItems.map((item) => {
                    const status = getStockHealthStatus(item.availableStock, item.reorderLevel);
                    return (
                      <tr
                        key={item.stockRecordId}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 sm:px-6">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {item.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {item.supplier}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.sku}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {item.category}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                            item.availableStock <= item.reorderLevel
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {item.availableStock}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {item.reorderLevel}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {item.costConfirmed && item.purchaseCost !== null ? (
                              formatCurrency(
                                item.availableStock * item.purchaseCost,
                                settings.currencySymbol
                              )
                            ) : (
                              <span className="font-sans text-[11px] text-amber-700 dark:text-amber-400">
                                Unconfirmed cost
                              </span>
                            )}
                          </td>
                        )}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {status === 'In Stock' ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>In Stock</span>
                            </span>
                          ) : status === 'Out of Stock' ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Out of Stock</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>{status}</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 sm:px-6 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onRestockItem(wh.id, item.id)}
                            className="px-2.5 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md transition-colors"
                          >
                            Adjust Stock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Movements & Transfers for this Warehouse */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Warehouse Movements
            </h3>
            {detailMovements.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No movements logged for this warehouse yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {detailMovements.map((m) => (
                  <li key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {m.productName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {m.reference} · {formatDateTime(m.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 font-mono tabular-nums text-xs font-semibold shrink-0 ${
                        m.type === 'IN'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {m.type === 'IN' ? (
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      )}
                      {m.type === 'IN' ? `+${m.quantity}` : `-${m.quantity}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Inter-Warehouse Transfers
            </h3>
            {detailTransfers.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No inter-warehouse transfers recorded for this location.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {detailTransfers.map((trf) => {
                  const isInbound = trf.destinationWarehouseId === wh.id;
                  return (
                    <li key={trf.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {trf.productName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {isInbound
                            ? `From ${trf.sourceWarehouseName}`
                            : `To ${trf.destinationWarehouseName}`}{' '}
                          · {trf.status}
                        </p>
                      </div>
                      <span
                        className={`font-mono tabular-nums text-xs font-semibold shrink-0 ${
                          trf.status === 'rejected'
                            ? 'text-red-600 dark:text-red-400 line-through'
                            : isInbound
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {isInbound ? `+${trf.quantity}` : `-${trf.quantity}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <WarehouseModal
          isOpen={modalOpen}
          editingWarehouse={editingWarehouse}
          existingWarehouses={warehouses}
          onClose={() => {
            setModalOpen(false);
            setEditingWarehouse(null);
          }}
          onSave={onSaveWarehouse}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Warehouse Network"
        subtitle={
          isAdmin
            ? 'Manage regional hubs and campus stationery locations, inspect warehouse capacity, and view per-location stock.'
            : 'Assigned warehouses scoped by PostgreSQL Row Level Security for your staff account.'
        }
        rightSlot={
          isAdmin ? (
            <Magnet padding={30} magnetStrength={6} maxOffset={3} scale={1.015}>
              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <Plus className="w-4 h-4" />
                <span>Add Warehouse</span>
              </button>
            </Magnet>
          ) : undefined
        }
      />

      {actionError && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm text-red-900 dark:text-red-200"
        >
          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="warehouse-directory-search" className="sr-only">
            Search warehouses
          </label>
          <input
            id="warehouse-directory-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by warehouse name, code, city, or manager..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition-colors"
          />
        </div>

        <div
          role="group"
          aria-label="Filter warehouses by status"
          className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto"
        >
          {(['All', 'Active', 'Archived'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Warehouse Cards Grid */}
      {filteredSummaries.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-12 text-center">
          <Building2 className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {warehouses.length === 0
              ? 'No warehouses assigned'
              : 'No warehouses match your search'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {warehouses.length === 0
              ? isAdmin
                ? 'Add a warehouse location to begin managing stock.'
                : 'Contact an Administrator to assign your account to a warehouse.'
              : 'Reset filters or adjust your search query.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredSummaries.map((summary) => {
            const { warehouse } = summary;
            const isArchived = warehouse.status === 'Archived';
            const utilPct =
              warehouse.capacityUnits > 0
                ? Math.min(100, Math.round((summary.totalStockUnits / warehouse.capacityUnits) * 100))
                : 0;

            return (
              <SpotlightCard
                key={warehouse.id}
                theme={isDark ? 'dark' : 'light'}
                spotlightColor={isArchived ? '#64748B' : '#2563EB'}
                intensity={0.16}
                borderGlow={0.5}
                className={`rounded-xl! p-5! flex flex-col justify-between gap-4 ${
                  isArchived ? 'opacity-80' : ''
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isArchived
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                            : 'bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        <Building2 className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {warehouse.name}
                        </h3>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                          {warehouse.code}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                        isArchived
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {warehouse.status}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{warehouse.location}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">Manager: {warehouse.managerName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        Last activity: {formatDateTime(warehouse.lastActivityAt)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Products
                      </span>
                      <span className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {summary.totalProducts}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Stock Units
                      </span>
                      <span className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {summary.totalStockUnits.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Low Stock
                      </span>
                      <span
                        className={`font-display text-lg font-semibold tabular-nums ${
                          summary.lowStockCount > 0
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {summary.lowStockCount}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      <span>Capacity Utilization</span>
                      <span className="font-mono tabular-nums">
                        {utilPct}% of {warehouse.capacityUnits.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${utilPct}%` }}
                        className="h-full rounded-full bg-blue-600 transition-all duration-300"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailWarehouseId(warehouse.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Details</span>
                  </button>

                  {isAdmin && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(warehouse)}
                        aria-label={`Edit ${warehouse.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        disabled={togglingId === warehouse.id}
                        onClick={() => handleToggleArchive(warehouse.id)}
                        aria-label={
                          isArchived ? `Restore ${warehouse.name}` : `Archive ${warehouse.name}`
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
                      >
                        {isArchived ? (
                          <>
                            <ArchiveRestore className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{togglingId === warehouse.id ? 'Updating...' : 'Restore'}</span>
                          </>
                        ) : (
                          <>
                            <Archive className="w-3.5 h-3.5 text-slate-500" />
                            <span>{togglingId === warehouse.id ? 'Updating...' : 'Archive'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      )}

      <WarehouseModal
        isOpen={modalOpen}
        editingWarehouse={editingWarehouse}
        existingWarehouses={warehouses}
        onClose={() => {
          setModalOpen(false);
          setEditingWarehouse(null);
        }}
        onSave={onSaveWarehouse}
      />
    </div>
  );
}
