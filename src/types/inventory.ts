export type NavigationPage =
  | 'dashboard'
  | 'products'
  | 'stock-movement'
  | 'low-stock-alerts'
  | 'movement-history'
  | 'ai-assistant'
  | 'settings';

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

export interface ProductFormValues {
  name: string;
  sku: string;
  category: ProductCategory;
  reorderLevel: number;
  availableStock: number;
  unitPrice: number;
  supplier: string;
}

export interface StockMovement {
  id: string;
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
  productId: string;
  type: MovementType;
  quantity: number;
  reference: string;
}

export interface DashboardMetrics {
  totalProducts: number;
  totalStockUnits: number;
  lowStockCount: number;
  recentMovementsCount: number;
  totalStockInUnits: number;
  totalStockOutUnits: number;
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
}
