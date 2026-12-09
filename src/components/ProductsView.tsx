import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Package,
  Plus,
  Search,
  XCircle,
} from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/sampleData';
import { Product, ProductCategory, StoreSettings } from '../types/inventory';
import { formatCurrency } from '../utils/formatters';
import { filterProducts, getStockHealthStatus } from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';
import Magnet from './reactbits/Magnet';

interface ProductsViewProps {
  products: Product[];
  settings: StoreSettings;
  onOpenAddModal: () => void;
  onOpenEditModal: (product: Product) => void;
  onQuickRestock: (productId: string) => void;
}

export function ProductsView({
  products,
  settings,
  onOpenAddModal,
  onOpenEditModal,
  onQuickRestock,
}: ProductsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All'>('All');
  const [stockFilter, setStockFilter] = useState<'All' | 'Low Stock' | 'In Stock'>('All');

  const filteredProducts = useMemo(
    () => filterProducts(products, searchQuery, selectedCategory, stockFilter),
    [products, searchQuery, selectedCategory, stockFilter]
  );

  const rowPad = settings.compactTableDensity ? 'py-2' : 'py-3.5';

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <PageHeader
        title="Product Catalog"
        subtitle="Manage stationery SKUs, reorder thresholds, and current shelf quantities · Sample data"
        rightSlot={
          <Magnet padding={34} magnetStrength={7} maxOffset={4} scale={1.015}>
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 hover:shadow-[0_4px_12px_rgba(37,99,235,0.28)] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          </Magnet>
        }
      />

      {/* Search & Category Filter Controls */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="product-search" className="sr-only">
              Search products by name, SKU, or supplier
            </label>
            <input
              id="product-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product name, SKU, or supplier..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50/80 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="category-filter"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as ProductCategory | 'All')}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="All">All Categories ({products.length})</option>
              {PRODUCT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label="Filter by stock status"
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
            >
              {(['All', 'In Stock', 'Low Stock'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setStockFilter(option)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                    stockFilter === option
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span className="tabular-nums">
            Showing {filteredProducts.length} of {products.length} products
          </span>
          {(searchQuery || selectedCategory !== 'All' || stockFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setStockFilter('All');
              }}
              className="text-blue-600 hover:text-blue-700 font-medium"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Product Table */}
      <div className="min-w-0 w-full bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              No matching products found
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Try clearing your search or category filter, or add a new stationery item to the
              prototype catalog.
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setStockFilter('All');
                }}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Clear Filters
              </button>
              <button
                type="button"
                onClick={onOpenAddModal}
                className="px-3.5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
              >
                Add Product
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 sm:px-6">Product Name</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Available Stock</th>
                  <th className="py-3 px-4 text-right">Reorder Level</th>
                  <th className="py-3 px-4 text-right">Unit Price</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredProducts.map((product) => {
                  const status = getStockHealthStatus(
                    product.availableStock,
                    product.reorderLevel
                  );
                  return (
                    <tr key={product.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className={`${rowPad} px-4 sm:px-6`}>
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{product.supplier}</div>
                      </td>
                      <td className={`${rowPad} px-4 font-mono text-xs text-slate-700 whitespace-nowrap`}>
                        {product.sku}
                      </td>
                      <td className={`${rowPad} px-4 text-slate-600 whitespace-nowrap`}>
                        {product.category}
                      </td>
                      <td
                        className={`${rowPad} px-4 text-right font-mono tabular-nums font-semibold ${
                          product.availableStock <= product.reorderLevel
                            ? 'text-amber-700'
                            : 'text-slate-900'
                        }`}
                      >
                        {product.availableStock}
                      </td>
                      <td className={`${rowPad} px-4 text-right font-mono tabular-nums text-slate-600`}>
                        {product.reorderLevel}
                      </td>
                      <td className={`${rowPad} px-4 text-right font-mono tabular-nums text-slate-700`}>
                        {formatCurrency(product.unitPrice, settings.currencySymbol)}
                      </td>
                      <td className={`${rowPad} px-4 whitespace-nowrap`}>
                        {status === 'In Stock' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>In Stock</span>
                          </span>
                        )}
                        {status === 'Low Stock' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Low Stock</span>
                          </span>
                        )}
                        {status === 'Critical' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            <span>Critical</span>
                          </span>
                        )}
                        {status === 'Out of Stock' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Out of Stock</span>
                          </span>
                        )}
                      </td>
                      <td className={`${rowPad} px-4 sm:px-6 text-right whitespace-nowrap`}>
                        <div className="inline-flex items-center justify-end gap-2">
                          {product.availableStock <= product.reorderLevel && (
                            <button
                              type="button"
                              onClick={() => onQuickRestock(product.id)}
                              className="px-2.5 py-1.5 text-xs font-medium text-blue-600 bg-blue-50/70 hover:bg-blue-100/80 rounded-md transition-colors"
                            >
                              Restock
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenEditModal(product)}
                            aria-label={`Edit ${product.name}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>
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
