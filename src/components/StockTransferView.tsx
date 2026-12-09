import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Info,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Product,
  StockTransfer,
  StockTransferInput,
  TransferDestinationOption,
  UserRole,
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
  transferDestinations: TransferDestinationOption[];
  products: Product[];
  warehouseStocks: WarehouseStock[];
  transfers: StockTransfer[];
  selectedWarehouseId: string;
  userRole: UserRole;
  onExecuteTransfer: (input: StockTransferInput) => Promise<StockTransfer>;
  onApprovePendingTransfer: (transferId: string) => Promise<StockTransfer>;
  onRejectPendingTransfer: (transferId: string, reason?: string) => Promise<StockTransfer>;
}

export function StockTransferView({
  warehouses,
  transferDestinations,
  products,
  warehouseStocks,
  transfers,
  selectedWarehouseId,
  userRole,
  onExecuteTransfer,
  onApprovePendingTransfer,
  onRejectPendingTransfer,
}: StockTransferViewProps) {
  const isAdmin = userRole === 'admin';
  const activeSourceWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === 'Active'),
    [warehouses]
  );

  const activeDestinations = useMemo(() => {
    if (transferDestinations.length > 0) {
      return transferDestinations.filter((d) => d.status === 'Active');
    }
    return activeSourceWarehouses.map((w) => ({
      id: w.id,
      name: w.name,
      code: w.code,
      status: w.status,
    }));
  }, [transferDestinations, activeSourceWarehouses]);

  const defaultSource =
    selectedWarehouseId !== 'ALL' &&
    activeSourceWarehouses.some((w) => w.id === selectedWarehouseId)
      ? selectedWarehouseId
      : activeSourceWarehouses[0]?.id ?? '';

  const defaultDestination =
    activeDestinations.find((w) => w.id !== defaultSource)?.id ?? '';

  const [sourceWarehouseId, setSourceWarehouseId] = useState(defaultSource);
  const [destinationWarehouseId, setDestinationWarehouseId] = useState(defaultDestination);
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [quantityInput, setQuantityInput] = useState('10');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<TransferValidationErrors>({});
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [completedBanner, setCompletedBanner] = useState<string | null>(null);
  const [actionErrorBanner, setActionErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (
      selectedWarehouseId !== 'ALL' &&
      activeSourceWarehouses.some((w) => w.id === selectedWarehouseId)
    ) {
      setSourceWarehouseId(selectedWarehouseId);
      if (destinationWarehouseId === selectedWarehouseId) {
        const nextDest = activeDestinations.find((w) => w.id !== selectedWarehouseId)?.id ?? '';
        setDestinationWarehouseId(nextDest);
      }
    } else if (!activeSourceWarehouses.some((w) => w.id === sourceWarehouseId)) {
      const nextSrc = activeSourceWarehouses[0]?.id ?? '';
      setSourceWarehouseId(nextSrc);
      if (destinationWarehouseId === nextSrc) {
        setDestinationWarehouseId(activeDestinations.find((w) => w.id !== nextSrc)?.id ?? '');
      }
    }
  }, [
    selectedWarehouseId,
    activeSourceWarehouses,
    activeDestinations,
    sourceWarehouseId,
    destinationWarehouseId,
  ]);

  useEffect(() => {
    if (!productId && products[0]?.id) {
      setProductId(products[0].id);
    }
  }, [productId, products]);

  const sourceWarehouse = activeSourceWarehouses.find((w) => w.id === sourceWarehouseId) ?? null;
  const destinationWarehouse =
    activeDestinations.find((w) => w.id === destinationWarehouseId) ?? null;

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

  const selectedDestStockRecord = warehouseStocks.find(
    (ws) => ws.warehouseId === destinationWarehouseId && ws.productId === productId
  );
  const canSeeDestinationBalance =
    isAdmin || activeSourceWarehouses.some((w) => w.id === destinationWarehouseId);
  const selectedDestStock = selectedDestStockRecord?.availableStock ?? 0;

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
    setActionErrorBanner(null);

    const validationErrors = validateStockTransfer(
      buildInput(),
      warehouseStocks,
      warehouses,
      products,
      activeDestinations
    );
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setStep('confirm');
  };

  const handleConfirmExecute = async () => {
    setActionErrorBanner(null);
    setCompletedBanner(null);
    setSubmitting(true);
    try {
      const executed = await onExecuteTransfer(buildInput());
      if (executed.status === 'pending') {
        setCompletedBanner(
          `Transfer Request submitted (Pending Admin Approval): ${executed.quantity} × ${executed.productName} from ${executed.sourceWarehouseName} to ${executed.destinationWarehouseName}. Stock balances remain unchanged until approved.`
        );
      } else {
        setCompletedBanner(
          `Transfer approved & executed: moved ${executed.quantity} × ${executed.productName} from ${executed.sourceWarehouseName} to ${executed.destinationWarehouseName}.`
        );
      }
      setReference('');
      setNotes('');
      setQuantityInput('10');
      setStep('form');
    } catch (err) {
      setActionErrorBanner(
        err instanceof Error ? err.message : 'Unable to complete stock transfer.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (trf: StockTransfer) => {
    setActionErrorBanner(null);
    setCompletedBanner(null);
    setReviewingId(trf.id);
    try {
      const approved = await onApprovePendingTransfer(trf.id);
      setCompletedBanner(
        `Approved transfer: moved ${approved.quantity} × ${approved.productName} from ${approved.sourceWarehouseName} to ${approved.destinationWarehouseName}.`
      );
    } catch (err) {
      setActionErrorBanner(
        err instanceof Error ? err.message : 'Unable to approve transfer request.'
      );
    } finally {
      setReviewingId(null);
    }
  };

  const handleReject = async (trf: StockTransfer) => {
    setActionErrorBanner(null);
    setCompletedBanner(null);
    setReviewingId(trf.id);
    try {
      await onRejectPendingTransfer(trf.id, 'Rejected by Admin during review');
      setCompletedBanner(
        `Rejected transfer request for ${trf.quantity} × ${trf.productName} (${trf.reference}).`
      );
    } catch (err) {
      setActionErrorBanner(
        err instanceof Error ? err.message : 'Unable to reject transfer request.'
      );
    } finally {
      setReviewingId(null);
    }
  };

  const canTransfer = activeSourceWarehouses.length >= 1 && activeDestinations.length >= 2;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inter-Warehouse Stock Transfer"
        subtitle="Move stationery inventory between active warehouse hubs with atomic PostgreSQL approval and paired audit logs."
      />

      <div className="bg-blue-50/75 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/70 rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {isAdmin ? 'Admin Transfer Execution:' : 'Warehouse Staff Request Workflow:'}
          </span>{' '}
          {isAdmin
            ? 'Submitting as Admin executes an atomic transfer via request_stock_transfer() and approve_stock_transfer(), updating both warehouses and logging paired OUT/IN movements.'
            : 'Submitting creates a Pending transfer request for your assigned warehouse without modifying stock. An Admin must approve the request before stock moves.'}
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

      {actionErrorBanner && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm text-red-900 dark:text-red-200"
        >
          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          <span>{actionErrorBanner}</span>
        </div>
      )}

      {!canTransfer ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-600 dark:text-slate-400">
          At least one assigned active source warehouse and two active network hubs are required to
          create a stock transfer.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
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
                          const alt = activeDestinations.find((w) => w.id !== nextSrc)?.id ?? '';
                          setDestinationWarehouseId(alt);
                        }
                        setErrors({});
                      }}
                      disabled={activeSourceWarehouses.length <= 1}
                      className={`w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-75 ${
                        errors.sourceWarehouseId
                          ? 'border-red-500'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {activeSourceWarehouses.map((w) => (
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
                      {activeDestinations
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
              <div className="space-y-5">
                <div className="flex items-start gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {isAdmin ? 'Confirm Stock Transfer' : 'Submit Transfer Request'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Verify the route, product, and quantity before committing to PostgreSQL.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Source ({isAdmin ? `Deduct -${validQty}` : `Requested ${validQty}`})
                    </span>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      {sourceWarehouse?.name}
                    </p>
                    <p className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-1.5 tabular-nums">
                      {isAdmin
                        ? `${selectedSourceStock} → ${selectedSourceStock - validQty} units`
                        : `${selectedSourceStock} currently available`}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800">
                    <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                      Destination ({isAdmin ? `Add +${validQty}` : `+${validQty} on approval`})
                    </span>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      {destinationWarehouse?.name}
                    </p>
                    <p className="text-xs font-mono text-blue-800 dark:text-blue-300 mt-1.5 tabular-nums">
                      {canSeeDestinationBalance
                        ? isAdmin
                          ? `${selectedDestStock} → ${selectedDestStock + validQty} units`
                          : `${selectedDestStock} currently available`
                        : 'Destination balance RLS-protected'}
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
                    disabled={submitting}
                    onClick={() => setStep('form')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Edit Transfer</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleConfirmExecute}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Submitting...'
                        : isAdmin
                          ? 'Confirm & Execute Transfer'
                          : 'Submit Transfer Request'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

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
                  Calculated from accessible warehouse balances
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
                  {canSeeDestinationBalance ? `${selectedDestStock} units` : 'RLS-protected'}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="text-slate-600 dark:text-slate-400">Source After Approval</dt>
                <dd className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                  {Math.max(0, selectedSourceStock - validQty)} units
                </dd>
              </div>
              {canSeeDestinationBalance && (
                <div className="py-3 flex items-center justify-between gap-3">
                  <dt className="text-slate-600 dark:text-slate-400">Destination After Approval</dt>
                  <dd className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    {selectedDestStock + validQty} units
                  </dd>
                </div>
              )}
            </dl>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Pending requests do not reserve stock; Admin approval re-verifies source availability
              under row-level locks and creates paired OUT/IN entries in Movement History.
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
                <th className="py-3 px-4 sm:px-6">Reference</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Source Warehouse</th>
                <th className="py-3 px-4">Destination Warehouse</th>
                <th className="py-3 px-4 text-right">Quantity</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 sm:px-6 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {transfers.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No inter-warehouse transfers recorded yet.
                  </td>
                </tr>
              ) : (
                transfers.map((trf) => (
                  <tr
                    key={trf.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 sm:px-6 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                      <div>{trf.reference}</div>
                      <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        {trf.id.slice(0, 8)} · {trf.initiatedBy}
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
                      {trf.status === 'pending' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Pending Approval</span>
                          </span>
                          {isAdmin && (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={reviewingId !== null}
                                onClick={() => handleApprove(trf)}
                                className="px-2 py-0.5 text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded hover:bg-emerald-100 disabled:opacity-50"
                              >
                                {reviewingId === trf.id ? '...' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                disabled={reviewingId !== null}
                                onClick={() => handleReject(trf)}
                                className="px-2 py-0.5 text-[11px] font-medium bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 rounded hover:bg-red-100 disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </span>
                          )}
                        </div>
                      ) : trf.status === 'rejected' ? (
                        <div>
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Rejected</span>
                          </span>
                          {trf.rejectionReason && (
                            <p className="text-[11px] text-slate-400 mt-0.5 max-w-[180px] truncate">
                              {trf.rejectionReason}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approved</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 sm:px-6 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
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
