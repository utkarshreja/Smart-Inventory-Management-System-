import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Info,
} from 'lucide-react';
import {
  MovementType,
  NavigationPage,
  Product,
  StockMovementInput,
} from '../types/inventory';
import {
  getStockHealthStatus,
  MovementValidationErrors,
  validateStockMovement,
} from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';

interface StockMovementViewProps {
  products: Product[];
  preselectedProductId: string | null;
  preselectedQuantity: number | null;
  onSubmitMovement: (input: StockMovementInput) => void;
  onNavigate: (page: NavigationPage) => void;
}

export function StockMovementView({
  products,
  preselectedProductId,
  preselectedQuantity,
  onSubmitMovement,
  onNavigate,
}: StockMovementViewProps) {
  const [productId, setProductId] = useState<string>(
    preselectedProductId ?? products[0]?.id ?? ''
  );
  const [movementType, setMovementType] = useState<MovementType>('IN');
  const [quantityInput, setQuantityInput] = useState<string>(
    preselectedQuantity ? String(preselectedQuantity) : '10'
  );
  const [reference, setReference] = useState<string>('');
  const [errors, setErrors] = useState<MovementValidationErrors>({});
  const [lastSubmittedNotice, setLastSubmittedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedProductId) {
      setProductId(preselectedProductId);
      setMovementType('IN');
      setErrors({});
    }
    if (preselectedQuantity && preselectedQuantity > 0) {
      setQuantityInput(String(preselectedQuantity));
    }
  }, [preselectedProductId, preselectedQuantity]);

  const selectedProduct = products.find((p) => p.id === productId) ?? null;
  const parsedQty = quantityInput.trim() === '' ? Number.NaN : Number(quantityInput);
  const validQtyForPreview = Number.isInteger(parsedQty) && parsedQty > 0 ? parsedQty : 0;

  const projectedStock = selectedProduct
    ? movementType === 'IN'
      ? selectedProduct.availableStock + validQtyForPreview
      : Math.max(0, selectedProduct.availableStock - validQtyForPreview)
    : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLastSubmittedNotice(null);

    const input: StockMovementInput = {
      productId,
      type: movementType,
      quantity: parsedQty,
      reference,
    };

    const validationErrors = validateStockMovement(input, products);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    onSubmitMovement(input);
    const productName = selectedProduct?.name ?? 'Product';
    setLastSubmittedNotice(
      `Simulated ${movementType === 'IN' ? 'Stock IN (+' : 'Stock OUT (-'}${parsedQty}) recorded for ${productName} in this prototype session.`
    );
    setReference('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock Movement"
        subtitle="Simulate incoming supplier deliveries (Stock IN) and counter or department issues (Stock OUT)."
      />

      {/* Prototype Simulation Notice */}
      <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-slate-700">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-medium text-slate-900">Prototype Data Simulation:</span>{' '}
          Submitting this form updates displayed stock quantities and movement history in the current
          browser session only. Transactions are not permanently saved to a backend database in Phase 1.
        </div>
      </div>

      {lastSubmittedNotice && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-emerald-900"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{lastSubmittedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('movement-history')}
            className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1 whitespace-nowrap self-start sm:self-auto"
          >
            <span>View in Movement History</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        {/* Movement Entry Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-3 bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5"
        >
          <div>
            <label htmlFor="movement-product" className="block text-sm font-medium text-slate-700 mb-1.5">
              Select Product
            </label>
            <select
              id="movement-product"
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                setErrors((prev) => ({ ...prev, productId: undefined, quantity: undefined }));
              }}
              className={`w-full px-3 py-2.5 text-sm bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                errors.productId ? 'border-red-500' : 'border-slate-300'
              }`}
            >
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.sku}) — {product.availableStock} in stock
                </option>
              ))}
            </select>
            {errors.productId && (
              <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{errors.productId}</span>
              </p>
            )}
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5">Movement Type</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Movement type">
              <button
                type="button"
                role="radio"
                aria-checked={movementType === 'IN'}
                onClick={() => {
                  setMovementType('IN');
                  setErrors((prev) => ({ ...prev, quantity: undefined }));
                }}
                className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium rounded-xl border transition-all duration-150 ${
                  movementType === 'IN'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-[0_2px_8px_rgba(37,99,235,0.28)]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <ArrowDownLeft className="w-4 h-4" />
                <span>Stock IN (Receive)</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={movementType === 'OUT'}
                onClick={() => {
                  setMovementType('OUT');
                  setErrors((prev) => ({ ...prev, quantity: undefined }));
                }}
                className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium rounded-xl border transition-all duration-150 ${
                  movementType === 'OUT'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>Stock OUT (Issue)</span>
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="movement-quantity" className="block text-sm font-medium text-slate-700 mb-1.5">
              Quantity (Units)
            </label>
            <input
              id="movement-quantity"
              type="number"
              min={1}
              step={1}
              value={quantityInput}
              onChange={(e) => {
                setQuantityInput(e.target.value);
                setErrors((prev) => ({ ...prev, quantity: undefined }));
              }}
              className={`w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                errors.quantity ? 'border-red-500' : 'border-slate-300'
              }`}
            />
            {errors.quantity && (
              <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{errors.quantity}</span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="movement-reference" className="block text-sm font-medium text-slate-700 mb-1.5">
              Reference or Transaction Note
            </label>
            <input
              id="movement-reference"
              type="text"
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
              className={`w-full px-3 py-2.5 text-sm bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                errors.reference ? 'border-red-500' : 'border-slate-300'
              }`}
            />
            {errors.reference && (
              <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{errors.reference}</span>
              </p>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="submit"
              className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 hover:shadow-[0_4px_12px_rgba(37,99,235,0.28)] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Submit Movement (Prototype)
            </button>
          </div>
        </form>

        {/* Selected Product Summary */}
        <aside className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-500">Selected Product Summary</p>
            {selectedProduct ? (
              <>
                <h3 className="font-display text-lg font-semibold text-slate-900 mt-1">
                  {selectedProduct.name}
                </h3>
                <p className="text-xs text-slate-500 mt-1 font-mono">
                  {selectedProduct.sku} · {selectedProduct.category}
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-500 mt-2">No product selected.</p>
            )}
          </div>

          {selectedProduct && (
            <dl className="divide-y divide-slate-100 border-t border-b border-slate-100 text-sm">
              <div className="py-3 flex items-center justify-between">
                <dt className="text-slate-600">Current Displayed Stock</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900">
                  {selectedProduct.availableStock} units
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between">
                <dt className="text-slate-600">Reorder Threshold</dt>
                <dd className="font-mono tabular-nums text-slate-700">
                  {selectedProduct.reorderLevel} units
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between">
                <dt className="text-slate-600">Current Status</dt>
                <dd
                  className={`font-medium ${
                    selectedProduct.availableStock <= selectedProduct.reorderLevel
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {getStockHealthStatus(
                    selectedProduct.availableStock,
                    selectedProduct.reorderLevel
                  )}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between">
                <dt className="text-slate-600">Projected After Submit</dt>
                <dd className="font-mono tabular-nums font-semibold text-blue-700">
                  {projectedStock} units{' '}
                  {validQtyForPreview > 0 && (
                    <span className="text-xs font-normal text-slate-500">
                      ({movementType === 'IN' ? `+${validQtyForPreview}` : `-${validQtyForPreview}`})
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          )}

          <p className="text-xs text-slate-500 leading-relaxed">
            Supplier: {selectedProduct?.supplier ?? '—'}. Stock IN increases available units; Stock
            OUT deducts units and flags items if they drop to or below the reorder level.
          </p>
        </aside>
      </div>
    </div>
  );
}
