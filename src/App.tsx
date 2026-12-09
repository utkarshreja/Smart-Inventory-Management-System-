/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { AiAssistantView } from './components/AiAssistantView';
import { DashboardView } from './components/DashboardView';
import { LowStockAlertsView } from './components/LowStockAlertsView';
import { MovementHistoryView } from './components/MovementHistoryView';
import { ProductModal } from './components/ProductModal';
import { ProductsView } from './components/ProductsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { StockMovementView } from './components/StockMovementView';
import { StockTransferView } from './components/StockTransferView';
import { TopBar } from './components/TopBar';
import { WarehousesView } from './components/WarehousesView';
import { inventoryService } from './services/inventoryService';
import {
  NavigationPage,
  Product,
  ProductFormValues,
  StockMovement,
  StockMovementInput,
  StockTransfer,
  StockTransferInput,
  StoreSettings,
  ThemePreference,
  Warehouse,
  WarehouseFormValues,
  WarehouseStock,
} from './types/inventory';
import {
  applyStockMovement,
  applyStockTransfer,
  computeDashboardMetrics,
  computeWarehouseSummaries,
  getLowStockProducts,
  getSuggestedRestockQuantity,
  resolveWarehouseProductItems,
} from './utils/inventoryLogic';

export default function App() {
  const initialState = useMemo(() => inventoryService.getInitialState(), []);

  const [warehouses, setWarehouses] = useState<Warehouse[]>(initialState.warehouses);
  const [products, setProducts] = useState<Product[]>(initialState.products);
  const [warehouseStocks, setWarehouseStocks] = useState<WarehouseStock[]>(
    initialState.warehouseStocks
  );
  const [movements, setMovements] = useState<StockMovement[]>(initialState.movements);
  const [transfers, setTransfers] = useState<StockTransfer[]>(initialState.transfers);
  const [settings, setSettings] = useState<StoreSettings>(initialState.settings);

  // 'ALL' = All Warehouses consolidated overview; otherwise specific warehouse ID
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('ALL');

  const [activePage, setActivePage] = useState<NavigationPage>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // System dark media query tracking
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemPrefersDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isDark =
    settings.theme === 'dark' || (settings.theme === 'system' && systemPrefersDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Add/Edit Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingWarehouseId, setEditingWarehouseId] = useState<string | null>(null);

  // Pre-filled restock target when jumping from Low Stock Alerts / Dashboard / Warehouse Details
  const [restockTarget, setRestockTarget] = useState<{
    warehouseId: string | null;
    productId: string | null;
    quantity: number | null;
  }>({ warehouseId: null, productId: null, quantity: null });

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(
        products,
        movements,
        warehouseStocks,
        warehouses,
        selectedWarehouseId
      ),
    [products, movements, warehouseStocks, warehouses, selectedWarehouseId]
  );

  const allMetrics = useMemo(
    () => computeDashboardMetrics(products, movements, warehouseStocks, warehouses, 'ALL'),
    [products, movements, warehouseStocks, warehouses]
  );

  const warehouseSummaries = useMemo(
    () => computeWarehouseSummaries(warehouses, products, warehouseStocks, movements),
    [warehouses, products, warehouseStocks, movements]
  );

  const scopedLowStockItems = useMemo(
    () =>
      getLowStockProducts(
        resolveWarehouseProductItems(products, warehouseStocks, warehouses, selectedWarehouseId)
      ),
    [products, warehouseStocks, warehouses, selectedWarehouseId]
  );

  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setEditingWarehouseId(selectedWarehouseId !== 'ALL' ? selectedWarehouseId : null);
    setProductModalOpen(true);
  };

  const handleOpenEditProduct = (product: Product, warehouseId?: string) => {
    setEditingProduct(product);
    setEditingWarehouseId(
      warehouseId ?? (selectedWarehouseId !== 'ALL' ? selectedWarehouseId : null)
    );
    setProductModalOpen(true);
  };

  const handleSaveProduct = (values: ProductFormValues, editingId?: string) => {
    const now = new Date().toISOString();
    const targetWhId =
      values.warehouseId ||
      (selectedWarehouseId !== 'ALL'
        ? selectedWarehouseId
        : warehouses.find((w) => w.status === 'Active')?.id ?? warehouses[0]?.id ?? '');

    if (editingId) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === editingId
            ? {
                ...p,
                name: values.name,
                sku: values.sku,
                category: values.category,
                unitPrice: values.unitPrice,
                supplier: values.supplier,
                updatedAt: now,
              }
            : p
        )
      );

      if (targetWhId) {
        setWarehouseStocks((prev) => {
          const exists = prev.some(
            (ws) => ws.warehouseId === targetWhId && ws.productId === editingId
          );
          if (exists) {
            return prev.map((ws) =>
              ws.warehouseId === targetWhId && ws.productId === editingId
                ? {
                    ...ws,
                    availableStock: values.availableStock,
                    reorderLevel: values.reorderLevel,
                    updatedAt: now,
                  }
                : ws
            );
          }
          return [
            ...prev,
            {
              id: `ws-${Date.now()}`,
              warehouseId: targetWhId,
              productId: editingId,
              availableStock: values.availableStock,
              reorderLevel: values.reorderLevel,
              updatedAt: now,
            },
          ];
        });
      }
    } else {
      const newProductId = `prod-${Date.now()}`;
      const newProduct: Product = {
        id: newProductId,
        name: values.name,
        sku: values.sku,
        category: values.category,
        reorderLevel: values.reorderLevel,
        availableStock: values.availableStock,
        unitPrice: values.unitPrice,
        supplier: values.supplier,
        updatedAt: now,
      };
      setProducts((prev) => [newProduct, ...prev]);

      if (targetWhId) {
        setWarehouseStocks((prev) => [
          ...prev,
          {
            id: `ws-${Date.now()}`,
            warehouseId: targetWhId,
            productId: newProductId,
            availableStock: values.availableStock,
            reorderLevel: values.reorderLevel,
            updatedAt: now,
          },
        ]);
        setWarehouses((prev) =>
          prev.map((w) => (w.id === targetWhId ? { ...w, lastActivityAt: now } : w))
        );
      }
    }

    setProductModalOpen(false);
    setEditingProduct(null);
    setEditingWarehouseId(null);
  };

  const handleSaveWarehouse = (values: WarehouseFormValues, editingId?: string) => {
    const now = new Date().toISOString();
    if (editingId) {
      setWarehouses((prev) =>
        prev.map((w) =>
          w.id === editingId
            ? {
                ...w,
                ...values,
                lastActivityAt: now,
              }
            : w
        )
      );
    } else {
      const newWh: Warehouse = {
        id: `wh-${Date.now()}`,
        ...values,
        status: 'Active',
        lastActivityAt: now,
        createdAt: now,
      };
      setWarehouses((prev) => [...prev, newWh]);
    }
  };

  const handleToggleArchiveWarehouse = (warehouseId: string) => {
    const now = new Date().toISOString();
    setWarehouses((prev) =>
      prev.map((w) => {
        if (w.id !== warehouseId) return w;
        const nextStatus = w.status === 'Active' ? 'Archived' : 'Active';
        if (nextStatus === 'Archived' && selectedWarehouseId === warehouseId) {
          setSelectedWarehouseId('ALL');
        }
        return {
          ...w,
          status: nextStatus,
          lastActivityAt: now,
        };
      })
    );
  };

  const handleRecordMovement = (input: StockMovementInput) => {
    const result = applyStockMovement(
      products,
      movements,
      input,
      settings.managerName,
      new Date().toISOString(),
      warehouseStocks,
      warehouses
    );
    setProducts(result.updatedProducts);
    setWarehouseStocks(result.updatedWarehouseStocks);
    setWarehouses(result.updatedWarehouses);
    setMovements(result.updatedMovements);
  };

  const handleExecuteTransfer = (input: StockTransferInput): StockTransfer => {
    const result = applyStockTransfer(
      input,
      products,
      warehouseStocks,
      warehouses,
      transfers,
      movements,
      settings.managerName
    );
    setWarehouseStocks(result.updatedWarehouseStocks);
    setWarehouses(result.updatedWarehouses);
    setTransfers(result.updatedTransfers);
    setMovements(result.updatedMovements);
    return result.newTransfer;
  };

  const handleRestockShortcut = (
    warehouseId: string,
    productId: string,
    suggestedQuantity?: number
  ) => {
    const whRecord = warehouseStocks.find(
      (ws) => ws.warehouseId === warehouseId && ws.productId === productId
    );
    const catalogProd = products.find((p) => p.id === productId);
    const target = whRecord ?? catalogProd;
    const qty =
      suggestedQuantity ??
      (target
        ? getSuggestedRestockQuantity(target, settings.defaultReorderMultiplier)
        : 10);
    setRestockTarget({ warehouseId, productId, quantity: qty });
    setActivePage('stock-movement');
  };

  const handleCycleTheme = () => {
    const order: ThemePreference[] = ['light', 'dark', 'system'];
    const nextTheme = order[(order.indexOf(settings.theme) + 1) % order.length];
    setSettings((prev) => ({ ...prev, theme: nextTheme }));
  };

  const handleResetPrototypeData = () => {
    const fresh = inventoryService.getInitialState();
    setWarehouses(fresh.warehouses);
    setProducts(fresh.products);
    setWarehouseStocks(fresh.warehouseStocks);
    setMovements(fresh.movements);
    setTransfers(fresh.transfers);
    setSettings(fresh.settings);
    setSelectedWarehouseId('ALL');
    setRestockTarget({ warehouseId: null, productId: null, quantity: null });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="h-screen supports-[height:100dvh]:h-dvh bg-[#F5F8FD] dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 flex">
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          lowStockCount={settings.lowStockEmailAlerts ? metrics.lowStockCount : 0}
          storeName={settings.storeName}
          managerName={settings.managerName}
          managerRole={settings.managerRole}
        />

        <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full">
          <TopBar
            activePage={activePage}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onToggleDesktopSidebar={() => setSidebarCollapsed((c) => !c)}
            sidebarCollapsed={sidebarCollapsed}
            onNavigate={setActivePage}
            settings={settings}
            selectedWarehouseId={selectedWarehouseId}
            onSelectWarehouse={setSelectedWarehouseId}
            warehouseSummaries={warehouseSummaries}
            totalUniqueProducts={allMetrics.totalProducts}
            combinedStockUnits={allMetrics.totalStockUnits}
            onCycleTheme={handleCycleTheme}
            products={products}
            lowStockItems={scopedLowStockItems}
            onRestockProduct={(whId, prodId) => handleRestockShortcut(whId, prodId)}
          />

          <main className="flex-1 min-w-0 min-h-0 overflow-y-auto">
            <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0">
              <motion.div
                key={`${activePage}-${selectedWarehouseId}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                className="min-w-0"
              >
                {activePage === 'dashboard' && (
                  <DashboardView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    movements={movements}
                    metrics={metrics}
                    selectedWarehouseId={selectedWarehouseId}
                    isDark={isDark}
                    onSelectWarehouse={setSelectedWarehouseId}
                    onNavigate={setActivePage}
                    onOpenAddProduct={handleOpenAddProduct}
                    onRestockProduct={(whId, prodId) => handleRestockShortcut(whId, prodId)}
                  />
                )}

                {activePage === 'warehouses' && (
                  <WarehousesView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    movements={movements}
                    transfers={transfers}
                    settings={settings}
                    isDark={isDark}
                    onSaveWarehouse={handleSaveWarehouse}
                    onToggleArchiveWarehouse={handleToggleArchiveWarehouse}
                    onSelectWarehouseScope={setSelectedWarehouseId}
                    onNavigate={setActivePage}
                    onRestockItem={(whId, prodId) => handleRestockShortcut(whId, prodId)}
                  />
                )}

                {activePage === 'products' && (
                  <ProductsView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    settings={settings}
                    selectedWarehouseId={selectedWarehouseId}
                    onSelectWarehouse={setSelectedWarehouseId}
                    onOpenAddModal={handleOpenAddProduct}
                    onOpenEditModal={handleOpenEditProduct}
                    onQuickRestock={(whId, prodId) => handleRestockShortcut(whId, prodId)}
                  />
                )}

                {activePage === 'stock-movement' && (
                  <StockMovementView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    selectedWarehouseId={selectedWarehouseId}
                    preselectedWarehouseId={restockTarget.warehouseId}
                    preselectedProductId={restockTarget.productId}
                    preselectedQuantity={restockTarget.quantity}
                    onSubmitMovement={handleRecordMovement}
                    onNavigate={setActivePage}
                  />
                )}

                {activePage === 'stock-transfer' && (
                  <StockTransferView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    transfers={transfers}
                    selectedWarehouseId={selectedWarehouseId}
                    onExecuteTransfer={handleExecuteTransfer}
                  />
                )}

                {activePage === 'low-stock-alerts' && (
                  <LowStockAlertsView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    settings={settings}
                    selectedWarehouseId={selectedWarehouseId}
                    onSelectWarehouse={setSelectedWarehouseId}
                    onRestockProduct={(whId, prodId, qty) =>
                      handleRestockShortcut(whId, prodId, qty)
                    }
                  />
                )}

                {activePage === 'movement-history' && (
                  <MovementHistoryView
                    movements={movements}
                    warehouses={warehouses}
                    settings={settings}
                    selectedWarehouseId={selectedWarehouseId}
                    onSelectWarehouse={setSelectedWarehouseId}
                  />
                )}

                {activePage === 'reports' && (
                  <ReportsView
                    warehouses={warehouses}
                    products={products}
                    warehouseStocks={warehouseStocks}
                    movements={movements}
                    transfers={transfers}
                    settings={settings}
                    selectedWarehouseId={selectedWarehouseId}
                    onSelectWarehouse={setSelectedWarehouseId}
                    isDark={isDark}
                  />
                )}

                {activePage === 'ai-assistant' && (
                  <AiAssistantView
                    products={products}
                    movements={movements}
                    warehouses={warehouses}
                    warehouseStocks={warehouseStocks}
                    selectedWarehouseId={selectedWarehouseId}
                    isDark={isDark}
                  />
                )}

                {activePage === 'settings' && (
                  <SettingsView
                    settings={settings}
                    isDark={isDark}
                    onSaveSettings={setSettings}
                    onResetPrototypeData={handleResetPrototypeData}
                  />
                )}
              </motion.div>
            </div>
          </main>
        </div>

        <ProductModal
          isOpen={productModalOpen}
          editingProduct={editingProduct}
          editingWarehouseId={editingWarehouseId}
          existingProducts={products}
          warehouses={warehouses}
          warehouseStocks={warehouseStocks}
          selectedWarehouseId={selectedWarehouseId}
          onClose={() => {
            setProductModalOpen(false);
            setEditingProduct(null);
            setEditingWarehouseId(null);
          }}
          onSave={handleSaveProduct}
        />
      </div>
    </MotionConfig>
  );
}
