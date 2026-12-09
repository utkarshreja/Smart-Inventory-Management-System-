import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { motion } from 'motion/react';
import { Warehouse, WarehouseFormValues } from '../types/inventory';
import { validateWarehouseForm, WarehouseValidationErrors } from '../utils/inventoryLogic';

interface WarehouseModalProps {
  isOpen: boolean;
  editingWarehouse: Warehouse | null;
  existingWarehouses: Warehouse[];
  onClose: () => void;
  onSave: (values: WarehouseFormValues, editingId?: string) => Promise<void>;
}

const EMPTY_FORM: WarehouseFormValues = {
  name: '',
  code: '',
  location: '',
  managerName: '',
  capacityUnits: 1200,
};

export function WarehouseModal({
  isOpen,
  editingWarehouse,
  existingWarehouses,
  onClose,
  onSave,
}: WarehouseModalProps) {
  const [values, setValues] = useState<WarehouseFormValues>(EMPTY_FORM);
  const [capacityInput, setCapacityInput] = useState('1200');
  const [errors, setErrors] = useState<WarehouseValidationErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setSubmitted(false);
    setSaving(false);
    setSubmitError(null);
    if (editingWarehouse) {
      setValues({
        name: editingWarehouse.name,
        code: editingWarehouse.code,
        location: editingWarehouse.location,
        managerName: editingWarehouse.managerName,
        capacityUnits: editingWarehouse.capacityUnits,
      });
      setCapacityInput(String(editingWarehouse.capacityUnits));
    } else {
      setValues(EMPTY_FORM);
      setCapacityInput('1200');
    }
  }, [isOpen, editingWarehouse]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, saving]);

  if (!isOpen) return null;

  const parseValues = (): WarehouseFormValues => ({
    ...values,
    capacityUnits: capacityInput.trim() === '' ? Number.NaN : Number(capacityInput),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setSubmitError(null);

    const parsed = parseValues();
    const validationErrors = validateWarehouseForm(
      parsed,
      existingWarehouses,
      editingWarehouse?.id
    );
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    try {
      await onSave(
        {
          name: parsed.name.trim(),
          code: parsed.code.trim().toUpperCase(),
          location: parsed.location.trim(),
          managerName: parsed.managerName.trim(),
          capacityUnits: parsed.capacityUnits,
        },
        editingWarehouse?.id
      );
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save warehouse.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="warehouse-modal-title"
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
              id="warehouse-modal-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {editingWarehouse ? 'Edit Warehouse' : 'Add New Warehouse'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Multi-warehouse hub details persisted to Supabase PostgreSQL
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close warehouse dialog"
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
              htmlFor="warehouse-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Warehouse Name
            </label>
            <input
              id="warehouse-name"
              type="text"
              value={values.name}
              onChange={(e) => {
                const next = { ...values, name: e.target.value };
                setValues(next);
                if (submitted) {
                  setErrors(
                    validateWarehouseForm(
                      { ...next, capacityUnits: Number(capacityInput) },
                      existingWarehouses,
                      editingWarehouse?.id
                    )
                  );
                }
              }}
              placeholder="e.g. South Campus Annex – Vrindavan"
              className={`w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                errors.name ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
              }`}
            />
            {errors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="warehouse-code"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Warehouse Code
              </label>
              <input
                id="warehouse-code"
                type="text"
                value={values.code}
                onChange={(e) => setValues({ ...values, code: e.target.value.toUpperCase() })}
                placeholder="e.g. WH-VRD-04"
                className={`w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.code ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.code && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.code}</p>}
            </div>

            <div>
              <label
                htmlFor="warehouse-capacity"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Storage Capacity (Units)
              </label>
              <input
                id="warehouse-capacity"
                type="number"
                min={1}
                step={1}
                value={capacityInput}
                onChange={(e) => setCapacityInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.capacityUnits ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.capacityUnits && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.capacityUnits}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="warehouse-location"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Location / Address
            </label>
            <input
              id="warehouse-location"
              type="text"
              value={values.location}
              onChange={(e) => setValues({ ...values, location: e.target.value })}
              placeholder="e.g. Academic Block D, Campus Extension"
              className={`w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                errors.location ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
              }`}
            />
            {errors.location && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.location}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="warehouse-manager"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Warehouse Manager
            </label>
            <input
              id="warehouse-manager"
              type="text"
              value={values.managerName}
              onChange={(e) => setValues({ ...values, managerName: e.target.value })}
              placeholder="e.g. Vikramaditya Rao"
              className={`w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                errors.managerName ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
              }`}
            />
            {errors.managerName && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.managerName}</p>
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
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingWarehouse ? 'Save Warehouse' : 'Add Warehouse'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
