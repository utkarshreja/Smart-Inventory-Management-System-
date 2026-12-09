import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, Globe2, Lock, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { UserRole, WarehouseSummaryMetrics } from '../types/inventory';

interface WarehouseSelectorProps {
  selectedWarehouseId: string;
  onSelectWarehouse: (warehouseId: string) => void;
  warehouseSummaries: WarehouseSummaryMetrics[];
  totalUniqueProducts: number;
  combinedStockUnits: number;
  userRole: UserRole;
  onManageWarehouses: () => void;
}

export function WarehouseSelector({
  selectedWarehouseId,
  onSelectWarehouse,
  warehouseSummaries,
  totalUniqueProducts,
  combinedStockUnits,
  userRole,
  onManageWarehouses,
}: WarehouseSelectorProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isStaff = userRole === 'warehouse_staff';
  const activeSummaries = useMemo(
    () => warehouseSummaries.filter((s) => s.warehouse.status === 'Active'),
    [warehouseSummaries]
  );

  const canSelectAll = !isStaff || activeSummaries.length > 1;
  const selectedSummary = activeSummaries.find(
    (s) => s.warehouse.id === selectedWarehouseId
  );

  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeSummaries;
    return activeSummaries.filter(
      (s) =>
        s.warehouse.name.toLowerCase().includes(q) ||
        s.warehouse.code.toLowerCase().includes(q) ||
        s.warehouse.location.toLowerCase().includes(q)
    );
  }, [activeSummaries, search]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 40);
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleChoose = (id: string) => {
    onSelectWarehouse(id);
    setOpen(false);
    setSearch('');
  };

  const buttonLabel = selectedSummary
    ? selectedSummary.warehouse.name
    : activeSummaries.length === 0
      ? 'No Assigned Hubs'
      : 'All Warehouses';

  const buttonCode = selectedSummary
    ? selectedSummary.warehouse.code
    : activeSummaries.length === 0
      ? 'Unassigned'
      : isStaff
        ? 'Assigned Hubs'
        : 'Consolidated';

  return (
    <div ref={containerRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Select active warehouse. Current: ${buttonLabel}`}
        className="group inline-flex items-center gap-2 max-w-[126px] sm:max-w-[220px] lg:max-w-[250px] px-2 sm:px-3 py-1.5 min-h-[38px] rounded-[10px] border border-[#E1E8F2] dark:border-slate-700 bg-[#F6F9FE] dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 hover:border-[#CBD5E1] dark:hover:border-slate-600 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <span className="w-6 h-6 rounded-lg bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
          {selectedSummary ? (
            <Building2 className="w-3.5 h-3.5" />
          ) : (
            <Globe2 className="w-3.5 h-3.5" />
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="hidden md:block text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-none mb-0.5">
            {buttonCode}
          </span>
          <span className="block text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate leading-tight">
            {buttonLabel}
          </span>
        </span>

        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Global warehouse selector"
          className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-2 sm:w-96 z-50 bg-white dark:bg-slate-900 border border-[#E1E8F2] dark:border-slate-700/90 rounded-2xl shadow-xl overflow-hidden"
        >
          <div className="p-3 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="global-warehouse-search" className="sr-only">
                Search warehouses
              </label>
              <input
                ref={searchInputRef}
                id="global-warehouse-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search warehouses by name, code, or city..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5 space-y-1">
            {isStaff && (
              <div className="mx-1 mb-1.5 px-2.5 py-2 rounded-lg bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {activeSummaries.length === 0
                    ? 'No warehouses assigned to your account yet. Contact an Admin to assign access.'
                    : `Warehouse Staff Scope: Showing ${activeSummaries.length} assigned ${
                        activeSummaries.length === 1 ? 'warehouse' : 'warehouses'
                      } enforced by PostgreSQL RLS.`}
                </span>
              </div>
            )}

            {canSelectAll &&
              activeSummaries.length > 0 &&
              (!search.trim() ||
                'all warehouses consolidated network'.includes(search.trim().toLowerCase())) && (
                <button
                  type="button"
                  onClick={() => handleChoose('ALL')}
                  className={`w-full flex items-start justify-between gap-3 p-2.5 rounded-lg text-left transition-colors ${
                    selectedWarehouseId === 'ALL'
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-100'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Globe2 className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {isStaff ? 'All Assigned Warehouses' : 'All Warehouses'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {activeSummaries.length} active locations · {totalUniqueProducts} unique SKUs ·{' '}
                        {combinedStockUnits.toLocaleString()} units
                      </div>
                    </div>
                  </div>
                  {selectedWarehouseId === 'ALL' && (
                    <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-1" />
                  )}
                </button>
              )}

            <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {isStaff ? 'Assigned Warehouses' : 'Individual Warehouses'}
            </div>

            {filteredSummaries.length === 0 ? (
              <p className="px-3 py-4 text-xs text-center text-slate-500 dark:text-slate-400">
                {activeSummaries.length === 0
                  ? 'No active warehouses accessible to your account.'
                  : `No active warehouses match "${search}".`}
              </p>
            ) : (
              filteredSummaries.map((summary) => {
                const { warehouse } = summary;
                const isSelected = selectedWarehouseId === warehouse.id;
                return (
                  <button
                    key={warehouse.id}
                    type="button"
                    onClick={() => handleChoose(warehouse.id)}
                    className={`w-full flex items-start justify-between gap-3 p-2.5 rounded-lg text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-100'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Building2 className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-medium truncate">{warehouse.name}</span>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                            {warehouse.code}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{warehouse.location}</span>
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-1">
                          {summary.totalProducts} SKUs · {summary.totalStockUnits.toLocaleString()} units
                          {summary.lowStockCount > 0 && (
                            <span className="text-amber-600 dark:text-amber-400 ml-1.5">
                              · {summary.lowStockCount} low
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-1" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 px-1.5">
              Enforced via database RLS
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onManageWarehouses();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>View Warehouses</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
