import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_MOVEMENTS,
  SAMPLE_PRODUCTS,
  SAMPLE_TRANSFERS,
  SAMPLE_WAREHOUSES,
  SAMPLE_WAREHOUSE_STOCK,
} from '../data/sampleData';
import {
  applyStockMovement,
  applyStockTransfer,
  buildActivityChartSeries,
  buildConsolidatedProducts,
  computeDashboardMetrics,
  computeWarehouseSummaries,
  filterMovements,
  filterProducts,
  generateDemoAssistantReply,
  getLowStockProducts,
  getStockHealthStatus,
  getSuggestedRestockQuantity,
  resolveWarehouseProductItems,
  validateProductForm,
  validateStockMovement,
  validateStockTransfer,
  validateWarehouseForm,
} from './inventoryLogic';

test('getStockHealthStatus classifies out of stock, critical, low, and nominal items', () => {
  assert.equal(getStockHealthStatus(0, 10), 'Out of Stock');
  assert.equal(getStockHealthStatus(5, 10), 'Critical');
  assert.equal(getStockHealthStatus(10, 10), 'Low Stock');
  assert.equal(getStockHealthStatus(11, 10), 'In Stock');
});

test('consolidated overview deduplicates unique products while summing combined stock across warehouses', () => {
  const consolidated = buildConsolidatedProducts(
    SAMPLE_PRODUCTS,
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_WAREHOUSES
  );
  assert.equal(consolidated.length, SAMPLE_PRODUCTS.length);

  const notebook = consolidated.find((p) => p.sku === 'NB-A4-200')!;
  assert.equal(notebook.warehouseCount, 3);
  assert.equal(notebook.availableStock, 210 + 84 + 132);

  const metricsAll = computeDashboardMetrics(
    SAMPLE_PRODUCTS,
    SAMPLE_MOVEMENTS,
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_WAREHOUSES,
    'ALL'
  );
  assert.equal(metricsAll.totalProducts, SAMPLE_PRODUCTS.length);
  assert.equal(metricsAll.activeWarehousesCount, 3);
});

test('individual warehouse metrics and low stock alerts remain strictly isolated per warehouse', () => {
  const mathuraItems = resolveWarehouseProductItems(
    SAMPLE_PRODUCTS,
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_WAREHOUSES,
    'wh-mathura'
  );
  const glaItems = resolveWarehouseProductItems(
    SAMPLE_PRODUCTS,
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_WAREHOUSES,
    'wh-gla'
  );

  assert.ok(mathuraItems.every((i) => i.warehouseId === 'wh-mathura'));
  assert.ok(glaItems.every((i) => i.warehouseId === 'wh-gla'));

  const glaLow = getLowStockProducts(glaItems);
  assert.equal(glaLow[0].sku, 'AD-RLR-30');
  assert.equal(glaLow[0].availableStock, 0);

  const metricsGla = computeDashboardMetrics(
    SAMPLE_PRODUCTS,
    SAMPLE_MOVEMENTS,
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_WAREHOUSES,
    'wh-gla'
  );
  assert.equal(metricsGla.totalProducts, glaItems.length);
  assert.equal(
    metricsGla.totalStockUnits,
    glaItems.reduce((sum, i) => sum + i.availableStock, 0)
  );
});

test('validateWarehouseForm catches duplicate warehouse code and invalid capacity', () => {
  const errors = validateWarehouseForm(
    {
      name: 'South Annex',
      code: 'WH-MTH-01',
      location: 'Mathura',
      managerName: 'Amit',
      capacityUnits: 0,
    },
    SAMPLE_WAREHOUSES
  );
  assert.ok(errors.code?.includes('already belongs'));
  assert.ok(errors.capacityUnits);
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

test('validateStockMovement blocks Stock OUT exceeding available warehouse stock', () => {
  const calc = SAMPLE_PRODUCTS.find((p) => p.sku === 'CL-SCI-991')!;
  const errors = validateStockMovement(
    {
      warehouseId: 'wh-gla',
      productId: calc.id,
      type: 'OUT',
      quantity: 20,
      reference: 'Department order',
    },
    SAMPLE_PRODUCTS,
    SAMPLE_WAREHOUSE_STOCK
  );
  assert.ok(errors.quantity?.includes('Only 6'));
});

test('applyStockMovement updates only the targeted warehouse stock and prepends movement history', () => {
  const target = SAMPLE_PRODUCTS[0];
  const result = applyStockMovement(
    SAMPLE_PRODUCTS,
    SAMPLE_MOVEMENTS,
    {
      warehouseId: 'wh-gla',
      productId: target.id,
      type: 'IN',
      quantity: 16,
      reference: 'PO-2026-999 · Test Restock',
    },
    'Sarah Jenkins',
    '2026-12-08T18:00:00Z',
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_WAREHOUSES
  );

  const glaRec = result.updatedWarehouseStocks.find(
    (ws) => ws.warehouseId === 'wh-gla' && ws.productId === target.id
  )!;
  const mathuraRec = result.updatedWarehouseStocks.find(
    (ws) => ws.warehouseId === 'wh-mathura' && ws.productId === target.id
  )!;
  assert.equal(glaRec.availableStock, 84 + 16);
  assert.equal(mathuraRec.availableStock, 210);
  assert.equal(result.newMovement.warehouseId, 'wh-gla');
  assert.equal(result.updatedMovements.length, SAMPLE_MOVEMENTS.length + 1);
});

test('stock transfer validates same-warehouse and over-stock, and transfers stock accurately', () => {
  const badErrors = validateStockTransfer(
    {
      sourceWarehouseId: 'wh-mathura',
      destinationWarehouseId: 'wh-mathura',
      productId: 'prod-1',
      quantity: 10,
      reference: 'TRF-TEST',
      notes: '',
    },
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_WAREHOUSES,
    SAMPLE_PRODUCTS
  );
  assert.ok(badErrors.destinationWarehouseId);

  const res = applyStockTransfer(
    {
      sourceWarehouseId: 'wh-mathura',
      destinationWarehouseId: 'wh-gla',
      productId: 'prod-7',
      quantity: 10,
      reference: 'REQ-GLA-500',
      notes: 'Urgent studio rulers restock',
    },
    SAMPLE_PRODUCTS,
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_WAREHOUSES,
    SAMPLE_TRANSFERS,
    SAMPLE_MOVEMENTS,
    'Sarah Jenkins',
    '2026-12-08T19:00:00Z'
  );

  const mathuraRuler = res.updatedWarehouseStocks.find(
    (ws) => ws.warehouseId === 'wh-mathura' && ws.productId === 'prod-7'
  )!;
  const glaRuler = res.updatedWarehouseStocks.find(
    (ws) => ws.warehouseId === 'wh-gla' && ws.productId === 'prod-7'
  )!;
  assert.equal(mathuraRuler.availableStock, 8);
  assert.equal(glaRuler.availableStock, 10);
  assert.equal(res.updatedTransfers.length, SAMPLE_TRANSFERS.length + 1);
  assert.equal(res.updatedMovements.length, SAMPLE_MOVEMENTS.length + 2);
});

test('computeWarehouseSummaries aggregates metrics per warehouse accurately', () => {
  const summaries = computeWarehouseSummaries(
    SAMPLE_WAREHOUSES,
    SAMPLE_PRODUCTS,
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_MOVEMENTS
  );
  assert.equal(summaries.length, 3);
  assert.ok(summaries.every((s) => s.totalStockUnits > 0));
});

test('filterProducts and filterMovements filter accurately including warehouse filter', () => {
  const notebooks = filterProducts(SAMPLE_PRODUCTS, 'notebook', 'Notebooks & Paper');
  assert.ok(notebooks.length >= 2);
  assert.ok(notebooks.every((p) => p.category === 'Notebooks & Paper'));

  const agraMoves = filterMovements(SAMPLE_MOVEMENTS, '', 'ALL', 'ALL', 'wh-agra');
  assert.ok(agraMoves.length > 0);
  assert.ok(agraMoves.every((m) => m.warehouseId === 'wh-agra'));
});

test('buildActivityChartSeries produces sorted daily points', () => {
  const series = buildActivityChartSeries(SAMPLE_MOVEMENTS, 6);
  assert.ok(series.length > 0 && series.length <= 6);
  for (let i = 1; i < series.length; i++) {
    assert.ok(series[i - 1].dateKey <= series[i].dateKey);
  }
});

test('generateDemoAssistantReply supports multi-warehouse comparison and scoped queries', () => {
  const compareReply = generateDemoAssistantReply(
    'Compare stock across warehouses',
    SAMPLE_PRODUCTS,
    SAMPLE_MOVEMENTS,
    SAMPLE_WAREHOUSES,
    SAMPLE_WAREHOUSE_STOCK,
    'ALL'
  );
  assert.equal(compareReply.isDemoResponse, true);
  assert.ok(compareReply.content.includes('Main Warehouse'));
  assert.ok(compareReply.content.includes('GLA University'));

  const lowReply = generateDemoAssistantReply(
    'Which products are low in stock?',
    SAMPLE_PRODUCTS,
    SAMPLE_MOVEMENTS,
    SAMPLE_WAREHOUSES,
    SAMPLE_WAREHOUSE_STOCK,
    'wh-gla'
  );
  assert.ok(lowReply.content.includes('AD-RLR-30'));
});

test('getSuggestedRestockQuantity computes positive restock recommendation', () => {
  assert.equal(getSuggestedRestockQuantity({ availableStock: 0, reorderLevel: 12 }), 24);
  assert.equal(getSuggestedRestockQuantity({ availableStock: 18, reorderLevel: 25 }), 32);
});
