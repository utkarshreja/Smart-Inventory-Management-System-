/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { AiAssistantView } from './components/AiAssistantView';
import { DashboardView } from './components/DashboardView';
import { LowStockAlertsView } from './components/LowStockAlertsView';
import { MovementHistoryView } from './components/MovementHistoryView';
import { ProductModal } from './components/ProductModal';
import { ProductsView } from './components/ProductsView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { StockMovementView } from './components/StockMovementView';
import { TopBar } from './components/TopBar';
import { inventoryService } from './services/inventoryService';
import {
  NavigationPage,
  Product,
  ProductFormValues,
  StockMovement,
  StockMovementInput,
  StoreSettings,
} from './types/inventory';
import {
  applyStockMovement,
  computeDashboardMetrics,
  getSuggestedRestockQuantity,
} from './utils/inventoryLogic';

export default function App() {
  const initialState = useMemo(() => inventoryService.getInitialState(), []);

  const [products, setProducts] = useState<Product[]>(initialState.products);
  const [movements, setMovements] = useState<StockMovement[]>(initialState.movements);
  const [settings, setSettings] = useState<StoreSettings>(initialState.settings);

  const [activePage, setActivePage] = useState<NavigationPage>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Add/Edit Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Pre-filled restock target when jumping from Low Stock Alerts / Dashboard
  const [restockTarget, setRestockTarget] = useState<{
    productId: string | null;
    quantity: number | null;
  }>({ productId: null, quantity: null });

  const metrics = useMemo(
    () => computeDashboardMetrics(products, movements),
    [products, movements]
  );

  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setProductModalOpen(true);
  };

  const handleOpenEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductModalOpen(true);
  };

  const handleSaveProduct = (values: ProductFormValues, editingId?: string) => {
    const now = new Date().toISOString();
    if (editingId) {
      setProducts((prev) =>
        prev.map((p) => (p.id === editingId ? { ...p, ...values, updatedAt: now } : p))
      );
    } else {
      const newProduct: Product = {
        id: `prod-${Date.now()}`,
        ...values,
        updatedAt: now,
      };
      setProducts((prev) => [newProduct, ...prev]);
    }
    setProductModalOpen(false);
    setEditingProduct(null);
  };

  const handleRecordMovement = (input: StockMovementInput) => {
    const result = applyStockMovement(
      products,
      movements,
      input,
      settings.managerName
    );
    setProducts(result.updatedProducts);
    setMovements(result.updatedMovements);
  };

  const handleRestockShortcut = (productId: string, suggestedQuantity?: number) => {
    const target = products.find((p) => p.id === productId);
    const qty =
      suggestedQuantity ??
      (target
        ? getSuggestedRestockQuantity(target, settings.defaultReorderMultiplier)
        : 10);
    setRestockTarget({ productId, quantity: qty });
    setActivePage('stock-movement');
  };

  const handleResetPrototypeData = () => {
    const fresh = inventoryService.getInitialState();
    setProducts(fresh.products);
    setMovements(fresh.movements);
    setSettings(fresh.settings);
    setRestockTarget({ productId: null, quantity: null });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="h-screen supports-[height:100dvh]:h-dvh bg-[#F8FAFC] text-slate-900 flex">
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          lowStockCount={settings.lowStockEmailAlerts ? metrics.lowStockCount : 0}
          storeName={settings.storeName}
        />

        <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full">
          <TopBar
            activePage={activePage}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onNavigate={setActivePage}
            settings={settings}
          />

          <main className="flex-1 min-w-0 min-h-0 overflow-y-auto">
            <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                className="min-w-0"
              >
              {activePage === 'dashboard' && (
                <DashboardView
                  products={products}
                  movements={movements}
                  metrics={metrics}
                  onNavigate={setActivePage}
                  onOpenAddProduct={handleOpenAddProduct}
                  onRestockProduct={(id) => handleRestockShortcut(id)}
                />
              )}

              {activePage === 'products' && (
                <ProductsView
                  products={products}
                  settings={settings}
                  onOpenAddModal={handleOpenAddProduct}
                  onOpenEditModal={handleOpenEditProduct}
                  onQuickRestock={(id) => handleRestockShortcut(id)}
                />
              )}

              {activePage === 'stock-movement' && (
                <StockMovementView
                  products={products}
                  preselectedProductId={restockTarget.productId}
                  preselectedQuantity={restockTarget.quantity}
                  onSubmitMovement={handleRecordMovement}
                  onNavigate={setActivePage}
                />
              )}

              {activePage === 'low-stock-alerts' && (
                <LowStockAlertsView
                  products={products}
                  settings={settings}
                  onRestockProduct={(id, qty) => handleRestockShortcut(id, qty)}
                />
              )}

              {activePage === 'movement-history' && (
                <MovementHistoryView movements={movements} settings={settings} />
              )}

              {activePage === 'ai-assistant' && (
                <AiAssistantView products={products} movements={movements} />
              )}

              {activePage === 'settings' && (
                <SettingsView
                  settings={settings}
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
          existingProducts={products}
          onClose={() => {
            setProductModalOpen(false);
            setEditingProduct(null);
          }}
          onSave={handleSaveProduct}
        />
      </div>
    </MotionConfig>
  );
}
