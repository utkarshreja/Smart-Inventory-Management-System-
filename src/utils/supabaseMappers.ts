import {
  MovementStatus,
  MovementType,
  Product,
  ProductCategory,
  StockMovement,
  StockTransfer,
  StockValuationSummary,
  TransferDestinationOption,
  TransferStatus,
  UserProfile,
  UserRole,
  Warehouse,
  WarehouseMember,
  WarehouseStatus,
  WarehouseStock,
} from '../types/inventory';

export interface DbProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DbWarehouseMemberRow {
  id: string;
  user_id: string;
  warehouse_id: string;
  assigned_by: string | null;
  created_at: string;
}

export interface DbWarehouseRow {
  id: string;
  name: string;
  code: string;
  location: string;
  status: string;
  manager_name: string;
  capacity_units: number;
  last_activity_at: string;
  created_at: string;
}

export interface DbProductRow {
  id: string;
  name: string;
  sku: string;
  category: string;
  default_reorder_level: number;
  selling_price: number | string;
  supplier: string;
  created_at: string;
  updated_at: string;
}

export interface DbProductCostRow {
  product_id: string;
  purchase_cost: number | string | null;
  cost_confirmed: boolean;
  confirmed_by: string | null;
  confirmed_at: string | null;
  updated_at: string;
}

export interface DbWarehouseStockRow {
  id: string;
  warehouse_id: string;
  product_id: string;
  available_stock: number;
  reorder_level: number;
  updated_at: string;
}

export interface DbStockMovementRow {
  id: string;
  warehouse_id: string;
  warehouse_name: string;
  product_id: string;
  product_name: string;
  sku: string;
  type: string;
  quantity: number;
  previous_stock: number;
  new_stock: number;
  reference: string;
  status: string;
  transfer_id: string | null;
  recorded_by: string;
  recorded_by_user_id: string | null;
  created_at: string;
}

export interface DbStockTransferRow {
  id: string;
  product_id: string;
  product_name: string;
  sku: string;
  source_warehouse_id: string;
  source_warehouse_name: string;
  destination_warehouse_id: string;
  destination_warehouse_name: string;
  quantity: number;
  reference: string;
  notes: string | null;
  status: string;
  initiated_by: string;
  initiated_by_user_id: string | null;
  reviewed_by_user_id: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
}

export interface DbOrganizationSettingsRow {
  id: boolean;
  store_name: string;
  campus_location: string;
  default_reorder_multiplier: number;
  currency_code: string;
  currency_symbol: string;
  updated_at: string;
}

export interface DbTransferDestinationRow {
  id: string;
  name: string;
  code: string;
  status: string;
}

export interface DbValuationSummaryRow {
  total_confirmed_value: number | string | null;
  confirmed_sku_count: number | string | null;
  unconfirmed_sku_count: number | string | null;
  total_sku_count: number | string | null;
  confirmed_units_count: number | string | null;
  total_units_count: number | string | null;
}

function toFiniteNumber(value: number | string | null | undefined, fallback = 0): number {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function normalizeRole(role: string): UserRole {
  return role === 'admin' ? 'admin' : 'warehouse_staff';
}

export function mapProfileRow(row: DbProfileRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: normalizeRole(row.role),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapWarehouseMemberRow(row: DbWarehouseMemberRow): WarehouseMember {
  return {
    id: row.id,
    userId: row.user_id,
    warehouseId: row.warehouse_id,
    assignedBy: row.assigned_by,
    createdAt: row.created_at,
  };
}

export function mapWarehouseRow(row: DbWarehouseRow): Warehouse {
  const status: WarehouseStatus = row.status === 'Archived' ? 'Archived' : 'Active';
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    location: row.location,
    status,
    managerName: row.manager_name,
    capacityUnits: toFiniteNumber(row.capacity_units, 1),
    lastActivityAt: row.last_activity_at,
    createdAt: row.created_at,
  };
}

export function mapDestinationRow(row: DbTransferDestinationRow): TransferDestinationOption {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    status: row.status === 'Archived' ? 'Archived' : 'Active',
  };
}

export function mapProductRow(
  row: DbProductRow,
  costRow?: DbProductCostRow | null,
  aggregatedStock = 0
): Product {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    category: row.category as ProductCategory,
    reorderLevel: toFiniteNumber(row.default_reorder_level, 0),
    availableStock: aggregatedStock,
    sellingPrice: toFiniteNumber(row.selling_price, 0),
    purchaseCost:
      costRow && costRow.purchase_cost !== null && costRow.purchase_cost !== undefined
        ? toFiniteNumber(costRow.purchase_cost, 0)
        : null,
    costConfirmed: Boolean(costRow?.cost_confirmed),
    supplier: row.supplier,
    updatedAt: row.updated_at,
  };
}

export function mapWarehouseStockRow(row: DbWarehouseStockRow): WarehouseStock {
  return {
    id: row.id,
    warehouseId: row.warehouse_id,
    productId: row.product_id,
    availableStock: toFiniteNumber(row.available_stock, 0),
    reorderLevel: toFiniteNumber(row.reorder_level, 0),
    updatedAt: row.updated_at,
  };
}

export function mapStockMovementRow(row: DbStockMovementRow): StockMovement {
  const type: MovementType = row.type === 'OUT' ? 'OUT' : 'IN';
  const status: MovementStatus = row.status === 'Needs Review' ? 'Needs Review' : 'Completed';
  return {
    id: row.id,
    warehouseId: row.warehouse_id,
    warehouseName: row.warehouse_name,
    productId: row.product_id,
    productName: row.product_name,
    sku: row.sku,
    type,
    quantity: toFiniteNumber(row.quantity, 0),
    previousStock: toFiniteNumber(row.previous_stock, 0),
    newStock: toFiniteNumber(row.new_stock, 0),
    reference: row.reference,
    status,
    transferId: row.transfer_id,
    createdAt: row.created_at,
    recordedBy: row.recorded_by,
  };
}

export function mapTransferStatus(status: string): TransferStatus {
  if (status === 'approved') return 'approved';
  if (status === 'rejected') return 'rejected';
  return 'pending';
}

export function mapStockTransferRow(row: DbStockTransferRow): StockTransfer {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    sku: row.sku,
    sourceWarehouseId: row.source_warehouse_id,
    sourceWarehouseName: row.source_warehouse_name,
    destinationWarehouseId: row.destination_warehouse_id,
    destinationWarehouseName: row.destination_warehouse_name,
    quantity: toFiniteNumber(row.quantity, 0),
    reference: row.reference,
    notes: row.notes ?? '',
    status: mapTransferStatus(row.status),
    createdAt: row.created_at,
    initiatedBy: row.initiated_by,
    reviewedAt: row.reviewed_at,
    rejectionReason: row.rejection_reason,
  };
}

export function mapValuationSummaryRow(row: DbValuationSummaryRow): StockValuationSummary {
  return {
    totalConfirmedValue: toFiniteNumber(row.total_confirmed_value, 0),
    confirmedSkuCount: toFiniteNumber(row.confirmed_sku_count, 0),
    unconfirmedSkuCount: toFiniteNumber(row.unconfirmed_sku_count, 0),
    totalSkuCount: toFiniteNumber(row.total_sku_count, 0),
    confirmedUnitsCount: toFiniteNumber(row.confirmed_units_count, 0),
    totalUnitsCount: toFiniteNumber(row.total_units_count, 0),
  };
}

export function resolveAllowedSelectedWarehouse(
  requestedId: string,
  role: UserRole,
  warehouses: Warehouse[]
): string {
  const activeWarehouses = warehouses.filter((w) => w.status === 'Active');
  if (role === 'admin') {
    if (requestedId === 'ALL') return 'ALL';
    if (activeWarehouses.some((w) => w.id === requestedId)) return requestedId;
    return 'ALL';
  }

  // warehouse_staff: scoped only to assigned warehouses returned by RLS
  if (activeWarehouses.length === 0) {
    return '';
  }
  if (activeWarehouses.length > 1 && requestedId === 'ALL') {
    return 'ALL';
  }
  if (activeWarehouses.some((w) => w.id === requestedId)) {
    return requestedId;
  }
  return activeWarehouses[0].id;
}
