import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  PackagePlus,
  XCircle,
} from 'lucide-react';
import { Product, StoreSettings } from '../types/inventory';
import {
  getLowStockProducts,
  getStockHealthStatus,
  getSuggestedRestockQuantity,
} from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';

interface LowStockAlertsViewProps {
  products: Product[];
  settings: StoreSettings;
  onRestockProduct: (productId: string, suggestedQuantity: number) => void;
}

export function LowStockAlertsView({
  products,
  settings,
  onRestockProduct,
}: LowStockAlertsViewProps) {
  const lowStockItems = useMemo(() => getLowStockProducts(products), [products]);

  const outOfStockCount = lowStockItems.filter((p) => p.availableStock === 0).length;
  const totalRecommendedUnits = lowStockItems.reduce(
    (sum, p) => sum + getSuggestedRestockQuantity(p, settings.defaultReorderMultiplier),
    0
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Low Stock Alerts"
        subtitle="Products whose available stock is less than or equal to their reorder level · Sample data"
        rightSlot={
          <div className="text-xs text-slate-600 font-mono tabular-nums">
            {lowStockItems.length} flagged · {outOfStockCount} out of stock · +{totalRecommendedUnits}{' '}
            suggested units
          </div>
        }
      />

      {/* Table or Healthy Empty State */}
      <div className="min-w-0 w-full bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {lowStockItems.length === 0 ? (
          <div className="p-12 text-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              All inventory levels are healthy
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Every stationery item in the prototype catalog currently exceeds its configured
              reorder threshold.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 sm:px-6">Product Name</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4 text-right">Current Stock</th>
                  <th className="py-3 px-4 text-right">Reorder Level</th>
                  <th className="py-3 px-4">Stock Status</th>
                  <th className="py-3 px-4">Suggested Restocking Action</th>
                  <th className="py-3 px-4 sm:px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {lowStockItems.map((product) => {
                  const status = getStockHealthStatus(
                    product.availableStock,
                    product.reorderLevel
                  );
                  const suggestedQty = getSuggestedRestockQuantity(
                    product,
                    settings.defaultReorderMultiplier
                  );
                  const ratioPct =
                    product.reorderLevel > 0
                      ? Math.min(100, Math.round((product.availableStock / product.reorderLevel) * 100))
                      : 0;

                  return (
                    <tr key={product.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 sm:px-6">
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {product.category} · {product.supplier}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {product.sku}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex flex-col items-end gap-1">
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              product.availableStock === 0 ? 'text-red-700' : 'text-amber-700'
                            }`}
                          >
                            {product.availableStock}
                          </span>
                          <div className="w-12 h-1 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              style={{
                                width: `${Math.max(product.availableStock === 0 ? 0 : 14, ratioPct)}%`,
                              }}
                              className={`h-full rounded-full ${
                                product.availableStock === 0 ? 'bg-red-500' : 'bg-amber-500'
                              }`}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {product.reorderLevel}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {status === 'Out of Stock' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Out of Stock</span>
                          </span>
                        ) : status === 'Critical' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            <span>Critical</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Low Stock</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                          <PackagePlus className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span className="tabular-nums">
                            Order +{suggestedQty} units from {product.supplier}
                          </span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onRestockProduct(product.id, suggestedQty)}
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
