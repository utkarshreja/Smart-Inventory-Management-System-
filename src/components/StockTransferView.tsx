import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Info,
  ShieldCheck,
} from 'lucide-react';
import {
  Product,
  StockTransfer,
  StockTransferInput,
  Warehouse,
  WarehouseStock,
} from '../types/inventory';
import { formatDateTime } from '../utils/formatters';
import {
  TransferValidationErrors,
  validateStockTransfer,
} from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';

interface StockTransferViewProps {
  warehouses: Warehouse[];
  products: Product[];
  warehouseStocks: WarehouseStock[];
  transfers: StockTransfer[];
  selectedWarehouseId: string;
  onExecuteTransfer: (input: StockTransferInput) => StockTransfer;
}

export function StockTransferView({
  warehouses,
  products,
  warehouseStocks,
  transfers,
  selectedWarehouseId,
  onExecuteTransfer,
}: StockTransferViewProps) {
  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === 'Active'),
    [warehouses]
  );

  const defaultSource =
    selectedWarehouseId !== 'ALL' &&
    activeWarehouses.some((w) => w.id === selectedWarehouseId)
      ? selectedWarehouseId
      : activeWarehouses[0]?.id ?? '';

  const defaultDestination =
    activeWarehouses.find((w) => w.id !== defaultSource)?.id ?? '';

  const [sourceWarehouseId, setSourceWarehouseId] = useState(defaultSource);
  const [destinationWarehouseId, setDestinationWarehouseId] = useState(defaultDestination);
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [quantityInput, setQuantityInput] = useState('10');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<TransferValidationErrors>({});
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [completedBanner, setCompletedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (
      selectedWarehouseId !== 'ALL' &&
      activeWarehouses.some((w) => w.id === selectedWarehouseId)
    ) {
      setSourceWarehouseId(selectedWarehouseId);
      if (destinationWarehouseId === selectedWarehouseId) {
        const nextDest = activeWarehouses.find((w) => w.id !== selectedWarehouseId)?.id ?? '';
        setDestinationWarehouseId(nextDest);
      }
    }
  }, [selectedWarehouseId, activeWarehouses]);

  const sourceWarehouse = activeWarehouses.find((w) => w.id === sourceWarehouseId) ?? null;
  const destinationWarehouse =
    activeWarehouses.find((w) => w.id === destinationWarehouseId) ?? null;

  const sourceProductOptions = useMemo(() => {
    return products.map((product) => {
      const stockRec = warehouseStocks.find(
        (ws) => ws.warehouseId === sourceWarehouseId && ws.productId === product.id
      );
      return {
        product,
        available: stockRec?.availableStock ?? 0,
      };
    });
  }, [products, warehouseStocks, sourceWarehouseId]);

  const selectedSourceStock =
    warehouseStocks.find(
      (ws) => ws.warehouseId === sourceWarehouseId && ws.productId === productId
    )?.availableStock ?? 0;

  const selectedDestStock =
    warehouseStocks.find(
      (ws) => ws.warehouseId === destinationWarehouseId && ws.productId === productId
    )?.availableStock ?? 0;

  const selectedProduct = products.find((p) => p.id === productId) ?? null;
  const parsedQty = quantityInput.trim() === '' ? Number.NaN : Number(quantityInput);
  const validQty = Number.isInteger(parsedQty) && parsedQty > 0 ? parsedQty : 0;

  const buildInput = (): StockTransferInput => ({
    sourceWarehouseId,
    destinationWarehouseId,
    productId,
    quantity: parsedQty,
    reference,
    notes,
  });

  const handleReviewTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setCompletedBanner(null);

    const validationErrors = validateStockTransfer(
      buildInput(),
      warehouseStocks,
      warehouses,
      products
    );
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setStep('confirm');
  };

  const handleConfirmExecute = () => {
    const executed = onExecuteTransfer(buildInput());
    setCompletedBanner(
      `Demo Transfer ${executed.id} completed: moved ${executed.quantity} × ${executed.productName} from ${executed.sourceWarehouseName} to ${executed.destinationWarehouseName}.`
    );
    setReference('');
    setNotes('');
    setQuantityInput('10');
    setStep('form');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inter-Warehouse Stock Transfer"
        subtitle="Move stationery inventory between active warehouse locations with live stock validation and transfer tracking."
      />

      {/* Explicit Frontend Demo Simulation Banner */}
      <div className="bg-blue-50/75 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/70 rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-medium text-slate-900 dark:text-slate-100">
            Frontend Demo Simulation:
          </span>{' '}
          Executing a stock transfer updates source and destination warehouse balances, logs paired
          OUT/IN movements, and appends to Transfer History in this browser session only.
        </div>
      </div>

      {completedBanner && (
        <div
          role="status"
          className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm text-emerald-900 dark:text-emerald-200"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{completedBanner}</span>
        </div>
      )}

      {activeWarehouses.length < 2 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-600 dark:text-slate-400">
          At least two active warehouses are required to perform an inter-warehouse stock transfer.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          {/* Left: Transfer Form or Confirmation Screen */}
          <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
            {step === 'form' ? (
              <form onSubmit={handleReviewTransfer} noValidate className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="transfer-source"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Source Warehouse
                    </label>
                    <select
                      id="transfer-source"
                      value={sourceWarehouseId}
                      onChange={(e) => {
                        const nextSrc = e.target.value;
                        setSourceWarehouseId(nextSrc);
                        if (nextSrc === destinationWarehouseId) {
                          const alt = activeWarehouses.find((w) => w.id !== nextSrc)?.id ?? '';
                          setDestinationWarehouseId(alt);
                        }
                        setErrors({});
                      }}
                      className={`w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                        errors.sourceWarehouseId
                          ? 'border-red-500'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {activeWarehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.code})
                        </option>
                      ))}
                    </select>
                    {errors.sourceWarehouseId && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {errors.sourceWarehouseId}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="transfer-destination"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Destination Warehouse
                    </label>
                    <select
                      id="transfer-destination"
                      value={destinationWarehouseId}
                      onChange={(e) => {
                        setDestinationWarehouseId(e.target.value);
                        setErrors((prev) => ({ ...prev, destinationWarehouseId: undefined }));
                      }}
                      className={`w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                        errors.destinationWarehouseId
                          ? 'border-red-500'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {activeWarehouses
                        .filter((w) => w.id !== sourceWarehouseId)
                        .map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name} ({w.code})
                          </option>
                        ))}
                    </select>
                    {errors.destinationWarehouseId && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {errors.destinationWarehouseId}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="transfer-product"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Product to Transfer
                  </label>
                  <select
                    id="transfer-product"
                    value={productId}
                    onChange={(e) => {
                      setProductId(e.target.value);
                      setErrors((prev) => ({ ...prev, productId: undefined, quantity: undefined }));
                    }}
                    className={`w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                      errors.productId
                        ? 'border-red-500'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {sourceProductOptions.map(({ product, available }) => (
                      <option key={product.id} value={product.id}>
                        {product.name} ({product.sku}) — {available} available in source
                      </option>
                    ))}
                  </select>
                  {errors.productId && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.productId}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="transfer-quantity"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Transfer Quantity (Units)
                    </label>
                    <input
                      id="transfer-quantity"
                      type="number"
                      min={1}
                      max={Math.max(1, selectedSourceStock)}
                      step={1}
                      value={quantityInput}
                      onChange={(e) => {
                        setQuantityInput(e.target.value);
                        setErrors((prev) => ({ ...prev, quantity: undefined }));
                      }}
                      className={`w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                        errors.quantity
                          ? 'border-red-500'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    />
                    {errors.quantity && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{errors.quantity}</span>
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="transfer-reference"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Transfer Reference
                    </label>
                    <input
                      id="transfer-reference"
                      type="text"
                      value={reference}
                      onChange={(e) => {
                        setReference(e.target.value);
                        setErrors((prev) => ({ ...prev, reference: undefined }));
                      }}
                      placeholder="e.g. REQ-GLA-510"
                      className={`w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                        errors.reference
                          ? 'border-red-500'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    />
                    {errors.reference && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.reference}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="transfer-notes"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Dispatch Notes (Optional)
                  </label>
                  <textarea
                    id="transfer-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Reason for transfer, vehicle or courier batch note..."
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <span>Review Transfer</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            ) : (
              /* Confirmation Screen */
              <div className="space-y-5">
                <div className="flex items-start gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                      Confirm Stock Transfer (Demo)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Verify the route, product, and projected warehouse stock levels before executing.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Source (Deduct -{validQty})
                    </span>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      {sourceWarehouse?.name}
                    </p>
                    <p className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-1.5 tabular-nums">
                      {selectedSourceStock} → {selectedSourceStock - validQty} units
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800">
                    <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                      Destination (Add +{validQty})
                    </span>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      {destinationWarehouse?.name}
                    </p>
                    <p className="text-xs font-mono text-blue-800 dark:text-blue-300 mt-1.5 tabular-nums">
                      {selectedDestStock} → {selectedDestStock + validQty} units
                    </p>
                  </div>
                </div>

                <dl className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-100 dark:border-slate-800 text-sm">
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Product</dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                      {selectedProduct?.name} ({selectedProduct?.sku})
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Quantity</dt>
                    <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {validQty} units
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Reference</dt>
                    <dd className="font-mono text-slate-800 dark:text-slate-200">{reference}</dd>
                  </div>
                  {notes.trim() && (
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500 dark:text-slate-400">Notes</dt>
                      <dd className="text-slate-700 dark:text-slate-300 text-right">{notes}</dd>
                    </div>
                  )}
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('form')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Edit Transfer</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmExecute}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm & Execute Demo Transfer</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Transfer Summary */}
          <aside className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <ArrowRightLeft className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Live Transfer Preview
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Calculated from selected warehouse balances
                </p>
              </div>
            </div>

            <dl className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-100 dark:border-slate-800 text-sm">
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="text-slate-600 dark:text-slate-400">Available in Source</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {selectedSourceStock} units
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="text-slate-600 dark:text-slate-400">Current in Destination</dt>
                <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {selectedDestStock} units
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="text-slate-600 dark:text-slate-400">Source After Transfer</dt>
                <dd className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                  {Math.max(0, selectedSourceStock - validQty)} units
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="text-slate-600 dark:text-slate-400">Destination After Transfer</dt>
                <dd className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {selectedDestStock + validQty} units
                </dd>
              </div>
            </dl>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Transfers prevent negative source inventory and automatically create a paired audit
              trail in Movement History.
            </p>
          </aside>
        </div>
      )}

      {/* Transfer History Table */}
      <section className="min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Transfer History
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Inter-warehouse transfer ledger ({transfers.length} recorded)
            </p>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 sm:px-6">Transfer ID</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Source Warehouse</th>
                <th className="py-3 px-4">Destination Warehouse</th>
                <th className="py-3 px-4 text-right">Quantity</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 sm:px-6 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {transfers.map((trf) => (
                <tr
                  key={trf.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3.5 px-4 sm:px-6 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                    <div>{trf.id}</div>
                    <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      {trf.reference}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {trf.productName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {trf.sku}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                    {trf.sourceWarehouseName}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                    {trf.destinationWarehouseName}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {trf.quantity}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{trf.status}</span>
                    </span>
                  </td>
                  <td className="py-3.5 px-4 sm:px-6 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatDateTime(trf.createdAt)}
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
