import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Lock, X } from 'lucide-react';
import { motion } from 'motion/react';
import { PRODUCT_CATEGORIES } from '../data/sampleData';
import {
  Product,
  ProductCategory,
  ProductFormValues,
  UserRole,
  Warehouse,
  WarehouseStock,
} from '../types/inventory';
import { ProductValidationErrors, validateProductForm } from '../utils/inventoryLogic';

interface ProductModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  editingWarehouseId?: string | null;
  existingProducts: Product[];
  warehouses: Warehouse[];
  warehouseStocks: WarehouseStock[];
  selectedWarehouseId: string;
  currencySymbol?: string;
  userRole: UserRole;
  onClose: () => void;
  onSave: (values: ProductFormValues, editingId?: string) => Promise<void>;
}

const EMPTY_FORM: ProductFormValues = {
  name: '',
  sku: '',
  category: 'Notebooks & Paper',
  reorderLevel: 15,
  availableStock: 0,
  sellingPrice: 0,
  purchaseCost: null,
  costConfirmed: false,
  supplier: '',
  warehouseId: '',
};

export function ProductModal({
  isOpen,
  editingProduct,
  editingWarehouseId,
  existingProducts,
  warehouses,
  warehouseStocks,
  selectedWarehouseId,
  currencySymbol = '₹',
  userRole,
  onClose,
  onSave,
}: ProductModalProps) {
  const isAdmin = userRole === 'admin';
  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === 'Active'),
    [warehouses]
  );

  const [values, setValues] = useState<ProductFormValues>(EMPTY_FORM);
  const [targetWarehouseId, setTargetWarehouseId] = useState<string>('');
  const [reorderInput, setReorderInput] = useState('15');
  const [stockInput, setStockInput] = useState('0');
  const [sellingPriceInput, setSellingPriceInput] = useState('100.00');
  const [purchaseCostInput, setPurchaseCostInput] = useState('');
  const [costConfirmed, setCostConfirmed] = useState(false);
  const [errors, setErrors] = useState<ProductValidationErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setSubmitted(false);
    setSaving(false);
    setSubmitError(null);

    const defaultWh =
      editingWarehouseId && activeWarehouses.some((w) => w.id === editingWarehouseId)
        ? editingWarehouseId
        : selectedWarehouseId !== 'ALL' &&
            activeWarehouses.some((w) => w.id === selectedWarehouseId)
          ? selectedWarehouseId
          : activeWarehouses[0]?.id ?? '';

    setTargetWarehouseId(defaultWh);

    if (editingProduct) {
      const whRec = warehouseStocks.find(
        (ws) => ws.warehouseId === defaultWh && ws.productId === editingProduct.id
      );
      const stockVal = whRec ? whRec.availableStock : 0;
      const reorderVal = whRec ? whRec.reorderLevel : editingProduct.reorderLevel;

      setValues({
        name: editingProduct.name,
        sku: editingProduct.sku,
        category: editingProduct.category,
        reorderLevel: reorderVal,
        availableStock: stockVal,
        sellingPrice: editingProduct.sellingPrice,
        purchaseCost: editingProduct.purchaseCost,
        costConfirmed: editingProduct.costConfirmed,
        supplier: editingProduct.supplier,
        warehouseId: defaultWh,
      });
      setReorderInput(String(reorderVal));
      setStockInput(String(stockVal));
      setSellingPriceInput(String(editingProduct.sellingPrice));
      setPurchaseCostInput(
        editingProduct.purchaseCost !== null ? String(editingProduct.purchaseCost) : ''
      );
      setCostConfirmed(editingProduct.costConfirmed);
    } else {
      setValues({ ...EMPTY_FORM, warehouseId: defaultWh });
      setReorderInput('15');
      setStockInput('0');
      setSellingPriceInput('100.00');
      setPurchaseCostInput('');
      setCostConfirmed(false);
    }
  }, [
    isOpen,
    editingProduct,
    editingWarehouseId,
    selectedWarehouseId,
    activeWarehouses,
    warehouseStocks,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, saving]);

  if (!isOpen) return null;

  const hasExistingAllocation = Boolean(
    editingProduct &&
      targetWarehouseId &&
      warehouseStocks.some(
        (ws) => ws.warehouseId === targetWarehouseId && ws.productId === editingProduct.id
      )
  );

  const handleWarehouseSelect = (nextWhId: string) => {
    setTargetWarehouseId(nextWhId);
    if (editingProduct) {
      const whRec = warehouseStocks.find(
        (ws) => ws.warehouseId === nextWhId && ws.productId === editingProduct.id
      );
      setStockInput(String(whRec?.availableStock ?? 0));
      setReorderInput(String(whRec?.reorderLevel ?? editingProduct.reorderLevel));
    }
  };

  const parseNumericValues = (): ProductFormValues => {
    const parsedCost = !isAdmin
      ? editingProduct?.purchaseCost ?? null
      : purchaseCostInput.trim() === ''
        ? null
        : Number(purchaseCostInput);

    const parsedConfirmed = !isAdmin ? editingProduct?.costConfirmed ?? false : costConfirmed;

    return {
      ...values,
      warehouseId: targetWarehouseId,
      reorderLevel: reorderInput.trim() === '' ? Number.NaN : Number(reorderInput),
      availableStock: stockInput.trim() === '' ? Number.NaN : Number(stockInput),
      sellingPrice: sellingPriceInput.trim() === '' ? Number.NaN : Number(sellingPriceInput),
      purchaseCost: parsedCost,
      costConfirmed: parsedConfirmed,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSubmitted(true);
    setSubmitError(null);

    const parsed = parseNumericValues();
    const validationErrors = validateProductForm(
      parsed,
      existingProducts,
      editingProduct?.id
    );
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          ...parsed,
          warehouseId: targetWarehouseId,
          name: parsed.name.trim(),
          sku: parsed.sku.trim().toUpperCase(),
          supplier: parsed.supplier.trim(),
        },
        editingProduct?.id
      );
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/90 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3
              id="product-modal-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {editingProduct ? 'Edit Product & Warehouse Allocation' : 'Add New Product'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Catalog details, purchase cost verification, and audited warehouse stock allocation
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close product dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {submitError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="product-warehouse"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Target Warehouse Allocation
            </label>
            <select
              id="product-warehouse"
              value={targetWarehouseId}
              onChange={(e) => handleWarehouseSelect(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {activeWarehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="product-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Product Name
            </label>
            <input
              id="product-name"
              type="text"
              value={values.name}
              onChange={(e) => {
                const next = { ...values, name: e.target.value };
                setValues(next);
                if (submitted) {
                  setErrors(
                    validateProductForm(
                      {
                        ...parseNumericValues(),
                        name: e.target.value,
                      },
                      existingProducts,
                      editingProduct?.id
                    )
                  );
                }
              }}
              placeholder="e.g. A5 Hardcover Grid Journal"
              className={`w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                errors.name ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
              }`}
            />
            {errors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="product-sku"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                SKU Code
              </label>
              <input
                id="product-sku"
                type="text"
                value={values.sku}
                onChange={(e) => setValues({ ...values, sku: e.target.value.toUpperCase() })}
                placeholder="e.g. NB-A5-160"
                className={`w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.sku ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.sku && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.sku}</p>}
            </div>

            <div>
              <label
                htmlFor="product-category"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Category
              </label>
              <select
                id="product-category"
                value={values.category}
                onChange={(e) =>
                  setValues({ ...values, category: e.target.value as ProductCategory })
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="product-stock"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {hasExistingAllocation ? 'Current Stock' : 'Opening Stock'}
              </label>
              <input
                id="product-stock"
                type="number"
                min={0}
                step={1}
                value={stockInput}
                readOnly={hasExistingAllocation}
                disabled={hasExistingAllocation}
                onChange={(e) => setStockInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 dark:disabled:bg-slate-800/60 disabled:text-slate-500 ${
                  errors.availableStock ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {hasExistingAllocation ? (
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Use Stock Movement to change on-hand balance.
                </p>
              ) : (
                errors.availableStock && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.availableStock}
                  </p>
                )
              )}
            </div>

            <div>
              <label
                htmlFor="product-reorder"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Reorder Level
              </label>
              <input
                id="product-reorder"
                type="number"
                min={0}
                step={1}
                value={reorderInput}
                onChange={(e) => setReorderInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.reorderLevel ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.reorderLevel && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.reorderLevel}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="product-price"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Selling Price ({currencySymbol})
              </label>
              <input
                id="product-price"
                type="number"
                min={0}
                step="0.01"
                value={sellingPriceInput}
                onChange={(e) => setSellingPriceInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.sellingPrice ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Catalog selling price
              </p>
              {errors.sellingPrice && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.sellingPrice}</p>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
            {!isAdmin ? (
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <Lock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Purchase Cost (Admin-Only):
                  </span>{' '}
                  Restricted at the PostgreSQL database level via Row Level Security.
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="product-purchase-cost"
                    className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Purchase Cost ({currencySymbol})
                  </label>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-medium rounded-md ${
                      costConfirmed
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                        : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {costConfirmed ? 'Confirmed' : 'Unconfirmed'}
                  </span>
                </div>

                <input
                  id="product-purchase-cost"
                  type="number"
                  min={0}
                  step="0.01"
                  value={purchaseCostInput}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setPurchaseCostInput(nextVal);
                    if (nextVal.trim() === '') {
                      setCostConfirmed(false);
                    }
                  }}
                  placeholder="Leave blank if unconfirmed"
                  className={`w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    errors.purchaseCost ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                  }`}
                />

                <label
                  htmlFor="product-cost-confirmed"
                  className="flex items-start gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300"
                >
                  <input
                    id="product-cost-confirmed"
                    type="checkbox"
                    checked={costConfirmed}
                    onChange={(e) => setCostConfirmed(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span>
                    Confirm purchase cost for <strong>Total Stock Value</strong> valuation (saved
                    to Admin-only `product_costs` table)
                  </span>
                </label>

                {errors.purchaseCost && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.purchaseCost}</p>
                )}
              </>
            )}
          </div>

          <div>
            <label
              htmlFor="product-supplier"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Supplier
            </label>
            <input
              id="product-supplier"
              type="text"
              value={values.supplier}
              onChange={(e) => setValues({ ...values, supplier: e.target.value })}
              placeholder="e.g. ClassMate Campus Supply"
              className={`w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                errors.supplier ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
              }`}
            />
            {errors.supplier && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.supplier}</p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
            >
              Cancel
            </button>
            {isAdmin && (
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Add Product'}
              </button>
            )}
          </div>
        </form>
      </motion.div>
    </div>
  );
}
