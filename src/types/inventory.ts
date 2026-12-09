export type NavigationPage =
  | 'dashboard'
  | 'warehouses'
  | 'products'
  | 'stock-movement'
  | 'stock-transfer'
  | 'low-stock-alerts'
  | 'movement-history'
  | 'reports'
  | 'ai-assistant'
  | 'settings';

export type ThemePreference = 'light' | 'dark' | 'system';

export type WarehouseStatus = 'Active' | 'Archived';

export type ProductCategory =
  | 'Notebooks & Paper'
  | 'Writing Instruments'
  | 'Art & Drafting'
  | 'Filing & Binders'
  | 'Calculators & Tech'
  | 'Desk Essentials';

export type MovementType = 'IN' | 'OUT';

export type MovementStatus = 'Completed' | 'Needs Review';

export type StockHealthStatus = 'In Stock' | 'Low Stock' | 'Critical' | 'Out of Stock';

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  location: string;
  status: WarehouseStatus;
  managerName: string;
  capacityUnits: number;
  lastActivityAt: string;
  createdAt: string;
}

export interface WarehouseFormValues {
  name: string;
  code: string;
  location: string;
  managerName: string;
  capacityUnits: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  reorderLevel: number;
  availableStock: number;
  unitPrice: number;
  supplier: string;
  updatedAt: string;
}

export interface WarehouseStock {
  id: string;
  warehouseId: string;
  productId: string;
  availableStock: number;
  reorderLevel: number;
  updatedAt: string;
}

export interface WarehouseProductItem extends Product {
  warehouseId: string;
  warehouseName: string;
  warehouseCode: string;
  stockRecordId: string;
}

export interface ConsolidatedProductItem extends Product {
  warehouseCount: number;
  lowStockWarehouseCount: number;
  outOfStockWarehouseCount: number;
  breakdown: Array<{
    warehouseId: string;
    warehouseName: string;
    warehouseCode: string;
    availableStock: number;
    reorderLevel: number;
  }>;
}

export interface ProductFormValues {
  name: string;
  sku: string;
  category: ProductCategory;
  reorderLevel: number;
  availableStock: number;
  unitPrice: number;
  supplier: string;
  warehouseId?: string;
}

export interface StockMovement {
  id: string;
  warehouseId: string;
  warehouseName: string;
  productId: string;
  productName: string;
  sku: string;
  type: MovementType;
  quantity: number;
  previousStock: number;
  newStock: number;
  reference: string;
  status: MovementStatus;
  createdAt: string;
  recordedBy: string;
}

export interface StockMovementInput {
  warehouseId: string;
  productId: string;
  type: MovementType;
  quantity: number;
  reference: string;
}

export type TransferStatus = 'Completed (Demo)' | 'Pending Review';

export interface StockTransfer {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  sourceWarehouseId: string;
  sourceWarehouseName: string;
  destinationWarehouseId: string;
  destinationWarehouseName: string;
  quantity: number;
  reference: string;
  notes: string;
  status: TransferStatus;
  createdAt: string;
  initiatedBy: string;
}

export interface StockTransferInput {
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  productId: string;
  quantity: number;
  reference: string;
  notes: string;
}

export interface DashboardMetrics {
  totalProducts: number;
  totalStockUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  recentMovementsCount: number;
  totalStockInUnits: number;
  totalStockOutUnits: number;
  activeWarehousesCount: number;
}

export interface WarehouseSummaryMetrics {
  warehouse: Warehouse;
  totalProducts: number;
  totalStockUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  stockInUnits: number;
  stockOutUnits: number;
}

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  stockIn: number;
  stockOut: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isDemoResponse?: boolean;
  highlights?: Array<{ label: string; value: string }>;
}

export interface StoreSettings {
  storeName: string;
  campusLocation: string;
  managerName: string;
  managerRole: string;
  managerEmail: string;
  defaultReorderMultiplier: number;
  lowStockEmailAlerts: boolean;
  dailyDigestSummary: boolean;
  compactTableDensity: boolean;
  currencySymbol: string;
  theme: ThemePreference;
}
