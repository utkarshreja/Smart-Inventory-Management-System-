import {
  DEFAULT_SETTINGS,
  SAMPLE_MOVEMENTS,
  SAMPLE_PRODUCTS,
} from '../data/sampleData';
import { Product, StockMovement, StoreSettings } from '../types/inventory';

/**
 * Prototype service boundary structured for Phase 2 Supabase & Gemini API integration.
 * Currently returns deterministic local sample data with zero external network calls.
 */
export const inventoryService = {
  getInitialState(): {
    products: Product[];
    movements: StockMovement[];
    settings: StoreSettings;
  } {
    return {
      products: SAMPLE_PRODUCTS.map((p) => ({ ...p })),
      movements: SAMPLE_MOVEMENTS.map((m) => ({ ...m })),
      settings: { ...DEFAULT_SETTINGS },
    };
  },
};
