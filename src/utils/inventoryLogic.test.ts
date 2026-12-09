import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_MOVEMENTS,
  SAMPLE_PRODUCTS,
  SAMPLE_TRANSFERS,
  SAMPLE_WAREHOUSES,
  SAMPLE_WAREHOUSE_STOCK,
} from '../data/sampleData';
import { formatCurrency } from './formatters';
import {
  applyStockMovement,
  applyStockTransfer,
  buildActivityChartSeries,
  buildConsolidatedProducts,
  computeDashboardMetrics,
  computeStockValuation,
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

test('validateProductForm catches missing fields, duplicate SKU, and unconfirmed cost confirm attempt', () => {
  const errors = validateProductForm(
    {
      name: '',
      sku: 'NB-A4-200',
      category: 'Notebooks & Paper',
      reorderLevel: -1,
      availableStock: 10,
      sellingPrice: 4,
      purchaseCost: null,
      costConfirmed: true,
      supplier: '',
    },
    SAMPLE_PRODUCTS
  );

  assert.ok(errors.name);
  assert.ok(errors.sku?.includes('already belongs'));
  assert.ok(errors.reorderLevel);
  assert.ok(errors.purchaseCost);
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
      sellingPrice: target.sellingPrice,
      purchaseCost: target.purchaseCost,
      costConfirmed: target.costConfirmed,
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

test('validateStockTransfer allows staff assigned to one warehouse to target another active network destination', () => {
  const glaOnly = SAMPLE_WAREHOUSES.filter((w) => w.id === 'wh-gla');
  const allDestinations = SAMPLE_WAREHOUSES.map((w) => ({ id: w.id, status: w.status }));

  const errors = validateStockTransfer(
    {
      sourceWarehouseId: 'wh-gla',
      destinationWarehouseId: 'wh-mathura',
      productId: 'prod-1',
      quantity: 10,
      reference: 'REQ-STAFF-102',
      notes: 'Return excess notebooks',
    },
    SAMPLE_WAREHOUSE_STOCK,
    glaOnly,
    SAMPLE_PRODUCTS,
    allDestinations
  );
  assert.deepEqual(errors, {});
});

test('applyStockTransfer marks both Stock OUT and Stock IN movements Completed even when source or destination stays at or below reorder level', () => {
  const customStocks = SAMPLE_WAREHOUSE_STOCK.map((ws) => {
    if (ws.warehouseId === 'wh-mathura' && ws.productId === 'prod-11') {
      return { ...ws, availableStock: 64, reorderLevel: 80 };
    }
    if (ws.warehouseId === 'wh-agra' && ws.productId === 'prod-11') {
      return { ...ws, availableStock: 110, reorderLevel: 45 };
    }
    return ws;
  });

  const res = applyStockTransfer(
    {
      sourceWarehouseId: 'wh-mathura',
      destinationWarehouseId: 'wh-agra',
      productId: 'prod-11',
      quantity: 4,
      reference: 'TRF-2026-105',
      notes: 'Exam blue books rebalance',
    },
    SAMPLE_PRODUCTS,
    customStocks,
    SAMPLE_WAREHOUSES,
    SAMPLE_TRANSFERS,
    SAMPLE_MOVEMENTS,
    'Admin User',
    '2026-12-09T03:00:00Z'
  );

  const mathuraRec = res.updatedWarehouseStocks.find(
    (ws) => ws.warehouseId === 'wh-mathura' && ws.productId === 'prod-11'
  )!;
  const agraRec = res.updatedWarehouseStocks.find(
    (ws) => ws.warehouseId === 'wh-agra' && ws.productId === 'prod-11'
  )!;

  assert.equal(mathuraRec.availableStock, 60);
  assert.equal(agraRec.availableStock, 114);
  assert.equal(res.newTransfer.status, 'approved');

  const addedMovements = res.updatedMovements.slice(0, 2);
  const inMove = addedMovements.find((m) => m.type === 'IN')!;
  const outMove = addedMovements.find((m) => m.type === 'OUT')!;

  assert.equal(outMove.previousStock, 64);
  assert.equal(outMove.newStock, 60);
  assert.equal(outMove.status, 'Completed');

  assert.equal(inMove.previousStock, 110);
  assert.equal(inMove.newStock, 114);
  assert.equal(inMove.status, 'Completed');
});

test('applyStockTransfer throws on insufficient stock without partially mutating source or destination stock', () => {
  const beforeMathura = SAMPLE_WAREHOUSE_STOCK.find(
    (ws) => ws.warehouseId === 'wh-mathura' && ws.productId === 'prod-11'
  )!.availableStock;
  const beforeAgra = SAMPLE_WAREHOUSE_STOCK.find(
    (ws) => ws.warehouseId === 'wh-agra' && ws.productId === 'prod-11'
  )!.availableStock;

  assert.throws(
    () =>
      applyStockTransfer(
        {
          sourceWarehouseId: 'wh-mathura',
          destinationWarehouseId: 'wh-agra',
          productId: 'prod-11',
          quantity: beforeMathura + 50,
          reference: 'TRF-OVER-LIMIT',
          notes: '',
        },
        SAMPLE_PRODUCTS,
        SAMPLE_WAREHOUSE_STOCK,
        SAMPLE_WAREHOUSES,
        SAMPLE_TRANSFERS,
        SAMPLE_MOVEMENTS,
        'Admin User'
      ),
    /Cannot transfer/
  );

  const afterMathura = SAMPLE_WAREHOUSE_STOCK.find(
    (ws) => ws.warehouseId === 'wh-mathura' && ws.productId === 'prod-11'
  )!.availableStock;
  const afterAgra = SAMPLE_WAREHOUSE_STOCK.find(
    (ws) => ws.warehouseId === 'wh-agra' && ws.productId === 'prod-11'
  )!.availableStock;

  assert.equal(afterMathura, beforeMathura);
  assert.equal(afterAgra, beforeAgra);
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

test('computeStockValuation returns 0 for unconfirmed sample products and sums only confirmed purchase costs', () => {
  const allItems = resolveWarehouseProductItems(
    SAMPLE_PRODUCTS,
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_WAREHOUSES,
    'ALL'
  );
  const initialVal = computeStockValuation(allItems, SAMPLE_PRODUCTS);
  assert.equal(initialVal.totalConfirmedValue, 0);
  assert.equal(initialVal.confirmedSkuCount, 0);
  assert.equal(initialVal.unconfirmedSkuCount, 12);
  assert.equal(initialVal.totalSkuCount, 12);

  // Confirm prod-1 (426 total units across 3 warehouses) with ₹35 purchase cost,
  // and give prod-2 a draft purchaseCost without costConfirmed: true (must be ignored).
  const updatedProducts = SAMPLE_PRODUCTS.map((p) => {
    if (p.id === 'prod-1') return { ...p, purchaseCost: 35, costConfirmed: true };
    if (p.id === 'prod-2') return { ...p, purchaseCost: 50, costConfirmed: false };
    return p;
  });
  const updatedItems = resolveWarehouseProductItems(
    updatedProducts,
    SAMPLE_WAREHOUSE_STOCK,
    SAMPLE_WAREHOUSES,
    'ALL'
  );
  const nextVal = computeStockValuation(updatedItems, updatedProducts);
  assert.equal(nextVal.totalConfirmedValue, (210 + 84 + 132) * 35);
  assert.equal(nextVal.confirmedSkuCount, 1);
  assert.equal(nextVal.unconfirmedSkuCount, 11);
});

test('formatCurrency formats INR with Indian number grouping', () => {
  assert.equal(formatCurrency(123456.5), '₹1,23,456.50');
});
