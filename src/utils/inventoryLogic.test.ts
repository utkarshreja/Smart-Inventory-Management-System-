import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_MOVEMENTS, SAMPLE_PRODUCTS } from '../data/sampleData';
import {
  applyStockMovement,
  buildActivityChartSeries,
  computeDashboardMetrics,
  filterMovements,
  filterProducts,
  generateDemoAssistantReply,
  getLowStockProducts,
  getStockHealthStatus,
  getSuggestedRestockQuantity,
  validateProductForm,
  validateStockMovement,
} from './inventoryLogic';

test('getStockHealthStatus classifies out of stock, critical, low, and nominal items', () => {
  assert.equal(getStockHealthStatus(0, 10), 'Out of Stock');
  assert.equal(getStockHealthStatus(5, 10), 'Critical');
  assert.equal(getStockHealthStatus(10, 10), 'Low Stock');
  assert.equal(getStockHealthStatus(11, 10), 'In Stock');
});

test('getLowStockProducts returns items at or below reorder level sorted by severity', () => {
  const lowItems = getLowStockProducts(SAMPLE_PRODUCTS);
  assert.ok(lowItems.length >= 5);
  assert.equal(lowItems[0].sku, 'AD-RLR-30');
  assert.equal(lowItems[0].availableStock, 0);
  for (const item of lowItems) {
    assert.ok(item.availableStock <= item.reorderLevel);
  }
});

test('computeDashboardMetrics calculates totals accurately', () => {
  const metrics = computeDashboardMetrics(SAMPLE_PRODUCTS, SAMPLE_MOVEMENTS);
  const expectedUnits = SAMPLE_PRODUCTS.reduce((acc, p) => acc + p.availableStock, 0);
  assert.equal(metrics.totalProducts, SAMPLE_PRODUCTS.length);
  assert.equal(metrics.totalStockUnits, expectedUnits);
  assert.equal(metrics.lowStockCount, getLowStockProducts(SAMPLE_PRODUCTS).length);
  assert.equal(metrics.recentMovementsCount, SAMPLE_MOVEMENTS.length);
});

test('validateProductForm catches missing fields and duplicate SKU', () => {
  const errors = validateProductForm(
    {
      name: '',
      sku: 'NB-A4-200',
      category: 'Notebooks & Paper',
      reorderLevel: -1,
      availableStock: 10,
      unitPrice: 4,
      supplier: '',
    },
    SAMPLE_PRODUCTS
  );

  assert.ok(errors.name);
  assert.ok(errors.sku?.includes('already belongs'));
  assert.ok(errors.reorderLevel);
  assert.ok(errors.supplier);
});

test('validateProductForm allows editing the same SKU on the same product', () => {
  const target = SAMPLE_PRODUCTS[0];
  const errors = validateProductForm(
    {
      name: target.name,
      sku: target.sku,
      category: target.category,
      reorderLevel: target.reorderLevel,
      availableStock: target.availableStock,
      unitPrice: target.unitPrice,
      supplier: target.supplier,
    },
    SAMPLE_PRODUCTS,
    target.id
  );
  assert.deepEqual(errors, {});
});

test('validateStockMovement blocks Stock OUT exceeding available stock', () => {
  const calc = SAMPLE_PRODUCTS.find((p) => p.sku === 'CL-SCI-991')!;
  const errors = validateStockMovement(
    {
      productId: calc.id,
      type: 'OUT',
      quantity: calc.availableStock + 5,
      reference: 'Department order',
    },
    SAMPLE_PRODUCTS
  );
  assert.ok(errors.quantity?.includes('Only'));
});

test('applyStockMovement updates product stock and prepends movement history', () => {
  const target = SAMPLE_PRODUCTS[0];
  const result = applyStockMovement(
    SAMPLE_PRODUCTS,
    SAMPLE_MOVEMENTS,
    {
      productId: target.id,
      type: 'IN',
      quantity: 16,
      reference: 'PO-2026-999 · Test Restock',
    },
    'Sarah Jenkins',
    '2026-12-08T18:00:00Z'
  );

  const updated = result.updatedProducts.find((p) => p.id === target.id)!;
  assert.equal(updated.availableStock, target.availableStock + 16);
  assert.equal(result.newMovement.previousStock, target.availableStock);
  assert.equal(result.newMovement.newStock, target.availableStock + 16);
  assert.equal(result.updatedMovements.length, SAMPLE_MOVEMENTS.length + 1);
  assert.equal(result.updatedMovements[0].id, result.newMovement.id);
});

test('filterProducts and filterMovements filter accurately', () => {
  const notebooks = filterProducts(SAMPLE_PRODUCTS, 'notebook', 'Notebooks & Paper');
  assert.ok(notebooks.length >= 2);
  assert.ok(notebooks.every((p) => p.category === 'Notebooks & Paper'));

  const outMoves = filterMovements(SAMPLE_MOVEMENTS, '', 'OUT');
  assert.ok(outMoves.length > 0);
  assert.ok(outMoves.every((m) => m.type === 'OUT'));
});

test('buildActivityChartSeries produces sorted daily points', () => {
  const series = buildActivityChartSeries(SAMPLE_MOVEMENTS, 6);
  assert.ok(series.length > 0 && series.length <= 6);
  for (let i = 1; i < series.length; i++) {
    assert.ok(series[i - 1].dateKey <= series[i].dateKey);
  }
});

test('generateDemoAssistantReply answers low stock and notebook queries dynamically', () => {
  const lowReply = generateDemoAssistantReply(
    'Which products are low in stock?',
    SAMPLE_PRODUCTS,
    SAMPLE_MOVEMENTS
  );
  assert.equal(lowReply.isDemoResponse, true);
  assert.ok(lowReply.content.includes('AD-RLR-30'));

  const notebookReply = generateDemoAssistantReply(
    'How many notebooks are available?',
    SAMPLE_PRODUCTS,
    SAMPLE_MOVEMENTS
  );
  assert.equal(notebookReply.isDemoResponse, true);
  assert.ok(notebookReply.content.includes('A4 Spiral Ruled Notebook'));
});

test('getSuggestedRestockQuantity computes positive restock recommendation', () => {
  assert.equal(getSuggestedRestockQuantity({ availableStock: 0, reorderLevel: 12 }), 24);
  assert.equal(getSuggestedRestockQuantity({ availableStock: 18, reorderLevel: 25 }), 32);
});
