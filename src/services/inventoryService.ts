import {
  DEFAULT_SETTINGS,
  SAMPLE_MOVEMENTS,
  SAMPLE_PRODUCTS,
  SAMPLE_TRANSFERS,
  SAMPLE_WAREHOUSES,
  SAMPLE_WAREHOUSE_STOCK,
} from '../data/sampleData';
import {
  Product,
  StockMovement,
  StockTransfer,
  StoreSettings,
  Warehouse,
  WarehouseStock,
} from '../types/inventory';

/**
 * Prototype service boundary structured for future backend integration.
 * Returns deterministic local multi-warehouse sample data with zero external network calls.
 */
export const inventoryService = {
  getInitialState(): {
    warehouses: Warehouse[];
    products: Product[];
    warehouseStocks: WarehouseStock[];
    movements: StockMovement[];
    transfers: StockTransfer[];
    settings: StoreSettings;
  } {
    return {
      warehouses: SAMPLE_WAREHOUSES.map((w) => ({ ...w })),
      products: SAMPLE_PRODUCTS.map((p) => ({ ...p })),
      warehouseStocks: SAMPLE_WAREHOUSE_STOCK.map((ws) => ({ ...ws })),
      movements: SAMPLE_MOVEMENTS.map((m) => ({ ...m })),
      transfers: SAMPLE_TRANSFERS.map((t) => ({ ...t })),
      settings: { ...DEFAULT_SETTINGS },
    };
  },
};
