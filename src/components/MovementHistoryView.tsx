import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  History,
  Search,
} from 'lucide-react';
import { MovementType, StockMovement, StoreSettings } from '../types/inventory';
import { formatDateTime } from '../utils/formatters';
import { filterMovements } from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';

interface MovementHistoryViewProps {
  movements: StockMovement[];
  settings: StoreSettings;
}

export function MovementHistoryView({ movements, settings }: MovementHistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<MovementType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Completed' | 'Needs Review'>('ALL');

  const filteredMovements = useMemo(
    () => filterMovements(movements, searchQuery, typeFilter, statusFilter),
    [movements, searchQuery, typeFilter, statusFilter]
  );

  const rowPad = settings.compactTableDensity ? 'py-2' : 'py-3.5';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Movement History"
        subtitle="Audit trail of Stock IN receipts and Stock OUT issues · Sample prototype data"
        rightSlot={
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {movements.length} total recorded movements
          </p>
        }
      />

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="history-search" className="sr-only">
              Search movement history
            </label>
            <input
              id="history-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product, SKU, reference note, or staff..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50/80 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Filter by movement type"
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  { value: 'ALL', label: 'All Types' },
                  { value: 'IN', label: 'Stock IN' },
                  { value: 'OUT', label: 'Stock OUT' },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTypeFilter(option.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                    typeFilter === option.value
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <label htmlFor="history-status-filter" className="sr-only">
              Filter by transaction status
            </label>
            <select
              id="history-status-filter"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ALL' | 'Completed' | 'Needs Review')
              }
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="ALL">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="Needs Review">Needs Review</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span className="tabular-nums">
            Showing {filteredMovements.length} of {movements.length} transactions
          </span>
          {(searchQuery || typeFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="text-blue-600 hover:text-blue-700 font-medium"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* History Table */}
      <div className="min-w-0 w-full bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {filteredMovements.length === 0 ? (
          <div className="p-12 text-center">
            <History className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              No transactions match your filters
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Clear your search or status filter to view all recorded inventory movements.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="mt-4 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 sm:px-6">Product Name</th>
                  <th className="py-3 px-4">Movement Type</th>
                  <th className="py-3 px-4 text-right">Quantity</th>
                  <th className="py-3 px-4 text-right">Stock Change</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 sm:px-6 text-right">Date & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMovements.map((mov) => (
                  <tr key={mov.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className={`${rowPad} px-4 sm:px-6`}>
                      <div className="font-medium text-slate-900">{mov.productName}</div>
                      <div className="text-xs text-slate-500 mt-0.5 font-mono">
                        {mov.sku} · Logged by {mov.recordedBy}
                      </div>
                    </td>
                    <td className={`${rowPad} px-4 whitespace-nowrap`}>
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
                    <td
                      className={`${rowPad} px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        mov.type === 'IN' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {mov.type === 'IN' ? `+${mov.quantity}` : `-${mov.quantity}`}
                    </td>
                    <td className={`${rowPad} px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap`}>
                      {mov.previousStock} → {mov.newStock}
                    </td>
                    <td className={`${rowPad} px-4 text-slate-700 max-w-xs truncate`}>
                      {mov.reference}
                    </td>
                    <td className={`${rowPad} px-4 whitespace-nowrap`}>
                      {mov.status === 'Completed' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Completed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Needs Review</span>
                        </span>
                      )}
                    </td>
                    <td className={`${rowPad} px-4 sm:px-6 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap`}>
                      {formatDateTime(mov.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
