import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { PRODUCT_CATEGORIES } from '../data/sampleData';
import {
  Product,
  ProductCategory,
  ProductFormValues,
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
  onClose: () => void;
  onSave: (values: ProductFormValues, editingId?: string) => void;
}

const EMPTY_FORM: ProductFormValues = {
  name: '',
  sku: '',
  category: 'Notebooks & Paper',
  reorderLevel: 15,
  availableStock: 0,
  unitPrice: 0,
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
  onClose,
  onSave,
}: ProductModalProps) {
  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === 'Active'),
    [warehouses]
  );

  const [values, setValues] = useState<ProductFormValues>(EMPTY_FORM);
  const [targetWarehouseId, setTargetWarehouseId] = useState<string>('');
  const [reorderInput, setReorderInput] = useState('15');
  const [stockInput, setStockInput] = useState('0');
  const [priceInput, setPriceInput] = useState('4.50');
  const [errors, setErrors] = useState<ProductValidationErrors>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setSubmitted(false);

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
      const stockVal = whRec ? whRec.availableStock : editingProduct.availableStock;
      const reorderVal = whRec ? whRec.reorderLevel : editingProduct.reorderLevel;

      setValues({
        name: editingProduct.name,
        sku: editingProduct.sku,
        category: editingProduct.category,
        reorderLevel: reorderVal,
        availableStock: stockVal,
        unitPrice: editingProduct.unitPrice,
        supplier: editingProduct.supplier,
        warehouseId: defaultWh,
      });
      setReorderInput(String(reorderVal));
      setStockInput(String(stockVal));
      setPriceInput(String(editingProduct.unitPrice));
    } else {
      setValues({ ...EMPTY_FORM, warehouseId: defaultWh });
      setReorderInput('15');
      setStockInput('0');
      setPriceInput('4.50');
    }
  }, [isOpen, editingProduct, editingWarehouseId, selectedWarehouseId, activeWarehouses, warehouseStocks]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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

  const parseNumericValues = (): ProductFormValues => ({
    ...values,
    warehouseId: targetWarehouseId,
    reorderLevel: reorderInput.trim() === '' ? Number.NaN : Number(reorderInput),
    availableStock: stockInput.trim() === '' ? Number.NaN : Number(stockInput),
    unitPrice: priceInput.trim() === '' ? Number.NaN : Number(priceInput),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);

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

    onSave(
      {
        ...parsed,
        warehouseId: targetWarehouseId,
        name: parsed.name.trim(),
        sku: parsed.sku.trim().toUpperCase(),
        supplier: parsed.supplier.trim(),
      },
      editingProduct?.id
    );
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
              Catalog details & warehouse-level stock allocation
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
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
                        ...next,
                        reorderLevel: Number(reorderInput),
                        availableStock: Number(stockInput),
                        unitPrice: Number(priceInput),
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
                Warehouse Stock
              </label>
              <input
                id="product-stock"
                type="number"
                min={0}
                step={1}
                value={stockInput}
                onChange={(e) => setStockInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.availableStock ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.availableStock && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.availableStock}
                </p>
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
                Unit Price ($)
              </label>
              <input
                id="product-price"
                type="number"
                min={0}
                step="0.01"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.unitPrice ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.unitPrice && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.unitPrice}</p>
              )}
            </div>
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
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              {editingProduct ? 'Save Changes' : 'Add Product'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
