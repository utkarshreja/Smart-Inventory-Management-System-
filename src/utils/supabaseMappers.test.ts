import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DbProductCostRow,
  DbProductRow,
  DbStockTransferRow,
  DbValuationSummaryRow,
  mapProductRow,
  mapStockTransferRow,
  mapValuationSummaryRow,
  resolveAllowedSelectedWarehouse,
} from './supabaseMappers';
import { Warehouse } from '../types/inventory';

const SAMPLE_WAREHOUSES: Warehouse[] = [
  {
    id: 'wh-mathura',
    name: 'Main Warehouse – Mathura',
    code: 'WH-MTH-01',
    location: 'Mathura, UP',
    status: 'Active',
    managerName: 'Rajesh Sharma',
    capacityUnits: 2500,
    lastActivityAt: '2026-12-08T16:15:00Z',
    createdAt: '2025-08-10T09:00:00Z',
  },
  {
    id: 'wh-gla',
    name: 'Campus Store – GLA University',
    code: 'WH-GLA-02',
    location: 'Chaumuhan',
    status: 'Active',
    managerName: 'Sarah Jenkins',
    capacityUnits: 900,
    lastActivityAt: '2026-12-08T16:40:00Z',
    createdAt: '2025-09-01T09:00:00Z',
  },
  {
    id: 'wh-archived',
    name: 'Old Depot',
    code: 'WH-OLD-99',
    location: 'Delhi',
    status: 'Archived',
    managerName: 'None',
    capacityUnits: 500,
    lastActivityAt: '2026-11-01T10:00:00Z',
    createdAt: '2025-01-01T09:00:00Z',
  },
];

test('mapProductRow keeps purchaseCost null and unconfirmed when cost row is omitted (warehouse_staff isolation)', () => {
  const productRow: DbProductRow = {
    id: 'prod-1',
    name: 'A4 Spiral Ruled Notebook',
    sku: 'NB-A4-200',
    category: 'Notebooks & Paper',
    default_reorder_level: 40,
    selling_price: '120.50',
    supplier: 'ClassMate Supply',
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-08T10:00:00Z',
  };

  const staffView = mapProductRow(productRow, null, 210);
  assert.equal(staffView.purchaseCost, null);
  assert.equal(staffView.costConfirmed, false);
  assert.equal(staffView.sellingPrice, 120.5);
  assert.equal(staffView.availableStock, 210);

  const costRow: DbProductCostRow = {
    product_id: 'prod-1',
    purchase_cost: '78.25',
    cost_confirmed: true,
    confirmed_by: 'user-admin',
    confirmed_at: '2026-12-08T12:00:00Z',
    updated_at: '2026-12-08T12:00:00Z',
  };

  const adminView = mapProductRow(productRow, costRow, 210);
  assert.equal(adminView.purchaseCost, 78.25);
  assert.equal(adminView.costConfirmed, true);
});

test('mapStockTransferRow maps pending, approved, and rejected transfer statuses accurately', () => {
  const baseRow: DbStockTransferRow = {
    id: 'trf-1',
    product_id: 'prod-1',
    product_name: 'A4 Spiral Ruled Notebook',
    sku: 'NB-A4-200',
    source_warehouse_id: 'wh-gla',
    source_warehouse_name: 'Campus Store – GLA University',
    destination_warehouse_id: 'wh-mathura',
    destination_warehouse_name: 'Main Warehouse – Mathura',
    quantity: 25,
    reference: 'REQ-GLA-101',
    notes: 'Urgent restock',
    status: 'pending',
    initiated_by: 'Staff Operator',
    initiated_by_user_id: 'user-staff',
    reviewed_by_user_id: null,
    reviewed_at: null,
    rejection_reason: null,
    created_at: '2026-12-08T14:00:00Z',
  };

  assert.equal(mapStockTransferRow(baseRow).status, 'pending');
  assert.equal(mapStockTransferRow({ ...baseRow, status: 'approved' }).status, 'approved');
  assert.equal(
    mapStockTransferRow({
      ...baseRow,
      status: 'rejected',
      rejection_reason: 'Insufficient stock',
    }).status,
    'rejected'
  );
});

test('mapValuationSummaryRow parses numeric strings returned by PostgreSQL SUM/COUNT', () => {
  const summary = mapValuationSummaryRow({
    total_confirmed_value: '14500.75',
    confirmed_sku_count: '4',
    unconfirmed_sku_count: '8',
    total_sku_count: '12',
    confirmed_units_count: '320',
    total_units_count: '1100',
  } as DbValuationSummaryRow);

  assert.equal(summary.totalConfirmedValue, 14500.75);
  assert.equal(summary.confirmedSkuCount, 4);
  assert.equal(summary.unconfirmedSkuCount, 8);
  assert.equal(summary.totalSkuCount, 12);
});

test('resolveAllowedSelectedWarehouse enforces admin vs warehouse_staff warehouse scoping', () => {
  assert.equal(resolveAllowedSelectedWarehouse('ALL', 'admin', SAMPLE_WAREHOUSES), 'ALL');
  assert.equal(resolveAllowedSelectedWarehouse('wh-gla', 'admin', SAMPLE_WAREHOUSES), 'wh-gla');
  assert.equal(resolveAllowedSelectedWarehouse('wh-archived', 'admin', SAMPLE_WAREHOUSES), 'ALL');

  // Staff with 1 assigned active warehouse cannot select ALL or unassigned hubs
  assert.equal(
    resolveAllowedSelectedWarehouse('ALL', 'warehouse_staff', [SAMPLE_WAREHOUSES[1]]),
    'wh-gla'
  );
  assert.equal(
    resolveAllowedSelectedWarehouse('wh-mathura', 'warehouse_staff', [SAMPLE_WAREHOUSES[1]]),
    'wh-gla'
  );

  // Staff with 0 assigned active warehouses gets empty scope
  assert.equal(resolveAllowedSelectedWarehouse('ALL', 'warehouse_staff', []), '');

  // Staff with 2 assigned active warehouses can toggle ALL or either assigned hub
  assert.equal(
    resolveAllowedSelectedWarehouse('ALL', 'warehouse_staff', SAMPLE_WAREHOUSES),
    'ALL'
  );
  assert.equal(
    resolveAllowedSelectedWarehouse('wh-mathura', 'warehouse_staff', SAMPLE_WAREHOUSES),
    'wh-mathura'
  );
});
