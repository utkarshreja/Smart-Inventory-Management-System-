import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Database,
} from 'lucide-react';
import {
  MovementType,
  NavigationPage,
  Product,
  StockMovement,
  StockMovementInput,
  Warehouse,
  WarehouseStock,
} from '../types/inventory';
import {
  getStockHealthStatus,
  MovementValidationErrors,
  validateStockMovement,
} from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';

interface StockMovementViewProps {
  warehouses: Warehouse[];
  products: Product[];
  warehouseStocks: WarehouseStock[];
  selectedWarehouseId: string;
  preselectedWarehouseId: string | null;
  preselectedProductId: string | null;
  preselectedQuantity: number | null;
  onSubmitMovement: (input: StockMovementInput) => Promise<StockMovement>;
  onNavigate: (page: NavigationPage) => void;
}

export function StockMovementView({
  warehouses,
  products,
  warehouseStocks,
  selectedWarehouseId,
  preselectedWarehouseId,
  preselectedProductId,
  preselectedQuantity,
  onSubmitMovement,
  onNavigate,
}: StockMovementViewProps) {
  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === 'Active'),
    [warehouses]
  );

  const initialWarehouseId =
    preselectedWarehouseId && activeWarehouses.some((w) => w.id === preselectedWarehouseId)
      ? preselectedWarehouseId
      : selectedWarehouseId !== 'ALL' &&
          activeWarehouses.some((w) => w.id === selectedWarehouseId)
        ? selectedWarehouseId
        : activeWarehouses[0]?.id ?? '';

  const [warehouseId, setWarehouseId] = useState<string>(initialWarehouseId);
  const [productId, setProductId] = useState<string>(
    preselectedProductId ?? products[0]?.id ?? ''
  );
  const [movementType, setMovementType] = useState<MovementType>('IN');
  const [quantityInput, setQuantityInput] = useState<string>(
    preselectedQuantity ? String(preselectedQuantity) : '10'
  );
  const [reference, setReference] = useState<string>('');
  const [errors, setErrors] = useState<MovementValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastSubmittedNotice, setLastSubmittedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (
      preselectedWarehouseId &&
      activeWarehouses.some((w) => w.id === preselectedWarehouseId)
    ) {
      setWarehouseId(preselectedWarehouseId);
    } else if (
      selectedWarehouseId !== 'ALL' &&
      activeWarehouses.some((w) => w.id === selectedWarehouseId)
    ) {
      setWarehouseId(selectedWarehouseId);
    } else if (!activeWarehouses.some((w) => w.id === warehouseId)) {
      setWarehouseId(activeWarehouses[0]?.id ?? '');
    }
  }, [preselectedWarehouseId, selectedWarehouseId, activeWarehouses, warehouseId]);

  useEffect(() => {
    if (preselectedProductId) {
      setProductId(preselectedProductId);
      setMovementType('IN');
      setErrors({});
    } else if (!productId && products[0]?.id) {
      setProductId(products[0].id);
    }
    if (preselectedQuantity && preselectedQuantity > 0) {
      setQuantityInput(String(preselectedQuantity));
    }
  }, [preselectedProductId, preselectedQuantity, productId, products]);

  const activeWarehouse = activeWarehouses.find((w) => w.id === warehouseId) ?? null;
  const selectedProduct = products.find((p) => p.id === productId) ?? null;
  const stockRecord = warehouseStocks.find(
    (ws) => ws.warehouseId === warehouseId && ws.productId === productId
  );
  const currentAvailable = stockRecord?.availableStock ?? 0;
  const currentReorder = stockRecord?.reorderLevel ?? selectedProduct?.reorderLevel ?? 10;

  const parsedQty = quantityInput.trim() === '' ? Number.NaN : Number(quantityInput);
  const validQtyForPreview = Number.isInteger(parsedQty) && parsedQty > 0 ? parsedQty : 0;

  const projectedStock = selectedProduct
    ? movementType === 'IN'
      ? currentAvailable + validQtyForPreview
      : Math.max(0, currentAvailable - validQtyForPreview)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLastSubmittedNotice(null);
    setSubmitError(null);

    const input: StockMovementInput = {
      warehouseId,
      productId,
      type: movementType,
      quantity: parsedQty,
      reference,
    };

    const validationErrors = validateStockMovement(input, products, warehouseStocks);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const saved = await onSubmitMovement(input);
      const productName = selectedProduct?.name ?? saved.productName;
      const whLabel = activeWarehouse?.name ?? saved.warehouseName;
      setLastSubmittedNotice(
        `${saved.type === 'IN' ? 'Stock IN (+' : 'Stock OUT (-'}${saved.quantity}) committed for ${productName} at ${whLabel} (${saved.previousStock} → ${saved.newStock}).`
      );
      setReference('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to record stock movement.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        contextLabel={
          activeWarehouse ? `${activeWarehouse.name} (${activeWarehouse.code})` : undefined
        }
        title="Stock Movement"
        subtitle="Record incoming supplier deliveries (Stock IN) and counter or department issues (Stock OUT) via atomic PostgreSQL RPC."
      />

      <div className="bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/70 rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
        <Database className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-medium text-slate-900 dark:text-slate-100">
            Audited Database Transaction:
          </span>{' '}
          Submissions invoke <span className="font-mono text-xs">record_stock_movement()</span> to
          atomically update <span className="font-mono text-xs">warehouse_stock</span> and append an
          immutable entry to <span className="font-mono text-xs">stock_movements</span>.
        </div>
      </div>

      {lastSubmittedNotice && (
        <div
          role="status"
          className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-emerald-900 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>{lastSubmittedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('movement-history')}
            className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline inline-flex items-center gap-1 whitespace-nowrap self-start sm:self-auto"
          >
            <span>View in Movement History</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm text-red-900 dark:text-red-200"
        >
          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {activeWarehouses.length === 0 || products.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-600 dark:text-slate-400">
          {activeWarehouses.length === 0
            ? 'No active warehouses are assigned to your account.'
            : 'No products are available in the catalog yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          {/* Movement Entry Form */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5"
          >
            <div>
              <label
                htmlFor="movement-warehouse"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Select Warehouse
              </label>
              <select
                id="movement-warehouse"
                value={warehouseId}
                onChange={(e) => {
                  setWarehouseId(e.target.value);
                  setErrors((prev) => ({ ...prev, warehouseId: undefined, quantity: undefined }));
                }}
                disabled={activeWarehouses.length <= 1 || submitting}
                className={`w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-75 ${
                  errors.warehouseId ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {activeWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
              {errors.warehouseId && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{errors.warehouseId}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="movement-product"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Select Product
              </label>
              <select
                id="movement-product"
                value={productId}
                disabled={submitting}
                onChange={(e) => {
                  setProductId(e.target.value);
                  setErrors((prev) => ({ ...prev, productId: undefined, quantity: undefined }));
                }}
                className={`w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.productId ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {products.map((product) => {
                  const whQty =
                    warehouseStocks.find(
                      (ws) => ws.warehouseId === warehouseId && ws.productId === product.id
                    )?.availableStock ?? 0;
                  return (
                    <option key={product.id} value={product.id}>
                      {product.name} ({product.sku}) — {whQty} in warehouse
                    </option>
                  );
                })}
              </select>
              {errors.productId && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{errors.productId}</span>
                </p>
              )}
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Movement Type
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Movement type">
                <button
                  type="button"
                  role="radio"
                  aria-checked={movementType === 'IN'}
                  disabled={submitting}
                  onClick={() => {
                    setMovementType('IN');
                    setErrors((prev) => ({ ...prev, quantity: undefined }));
                  }}
                  className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium rounded-xl border transition-all duration-150 ${
                    movementType === 'IN'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-[0_2px_8px_rgba(37,99,235,0.28)]'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>Stock IN (Receive)</span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={movementType === 'OUT'}
                  disabled={submitting}
                  onClick={() => {
                    setMovementType('OUT');
                    setErrors((prev) => ({ ...prev, quantity: undefined }));
                  }}
                  className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium rounded-xl border transition-all duration-150 ${
                    movementType === 'OUT'
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100 shadow-sm'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>Stock OUT (Issue)</span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="movement-quantity"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Quantity (Units)
              </label>
              <input
                id="movement-quantity"
                type="number"
                min={1}
                step={1}
                disabled={submitting}
                value={quantityInput}
                onChange={(e) => {
                  setQuantityInput(e.target.value);
                  setErrors((prev) => ({ ...prev, quantity: undefined }));
                }}
                className={`w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.quantity ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.quantity && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{errors.quantity}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="movement-reference"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Reference or Transaction Note
              </label>
              <input
                id="movement-reference"
                type="text"
                disabled={submitting}
                value={reference}
                onChange={(e) => {
                  setReference(e.target.value);
                  setErrors((prev) => ({ ...prev, reference: undefined }));
                }}
                placeholder={
                  movementType === 'IN'
                    ? 'e.g. PO-2026-418 · Weekly Supplier Shipment'
                    : 'e.g. DEPT-215 · Physics Lab Order'
                }
                className={`w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.reference ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.reference && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{errors.reference}</span>
                </p>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
              >
                {submitting ? 'Recording Movement...' : 'Submit Movement'}
              </button>
            </div>
          </form>

          {/* Selected Product Summary */}
          <aside className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                {activeWarehouse ? `${activeWarehouse.name} (${activeWarehouse.code})` : 'Warehouse'}
              </p>
              {selectedProduct ? (
                <>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {selectedProduct.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">
                    {selectedProduct.sku} · {selectedProduct.category}
                  </p>
                </>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                  No product selected.
                </p>
              )}
            </div>

            {selectedProduct && (
              <dl className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-100 dark:border-slate-800 text-sm">
                <div className="py-3 flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Warehouse Stock</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {currentAvailable} units
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Warehouse Reorder Level</dt>
                  <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {currentReorder} units
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Current Status</dt>
                  <dd
                    className={`font-medium ${
                      currentAvailable <= currentReorder
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {getStockHealthStatus(currentAvailable, currentReorder)}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Projected After Submit</dt>
                  <dd className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                    {projectedStock} units{' '}
                    {validQtyForPreview > 0 && (
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        ({movementType === 'IN' ? `+${validQtyForPreview}` : `-${validQtyForPreview}`})
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            )}

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Supplier: {selectedProduct?.supplier ?? '—'}. Stock movements are tracked independently
              per warehouse so issuing stock in one hub never alters other locations.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
