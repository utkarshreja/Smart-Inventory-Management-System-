import { supabase } from '../lib/supabaseClient';
import {
  Product,
  ProductFormValues,
  StockMovement,
  StockMovementInput,
  StockTransfer,
  StockTransferInput,
  StockValuationSummary,
  TransferDestinationOption,
  UserProfile,
  UserRole,
  Warehouse,
  WarehouseFormValues,
  WarehouseMember,
  WarehouseStatus,
  WarehouseStock,
} from '../types/inventory';
import {
  DbOrganizationSettingsRow,
  DbProductCostRow,
  DbProductRow,
  DbProfileRow,
  DbStockMovementRow,
  DbStockTransferRow,
  DbTransferDestinationRow,
  DbValuationSummaryRow,
  DbWarehouseMemberRow,
  DbWarehouseRow,
  DbWarehouseStockRow,
  mapDestinationRow,
  mapProductRow,
  mapProfileRow,
  mapStockMovementRow,
  mapStockTransferRow,
  mapValuationSummaryRow,
  mapWarehouseMemberRow,
  mapWarehouseRow,
  mapWarehouseStockRow,
} from '../utils/supabaseMappers';

export interface SupabaseInventorySnapshot {
  warehouses: Warehouse[];
  transferDestinations: TransferDestinationOption[];
  products: Product[];
  warehouseStocks: WarehouseStock[];
  movements: StockMovement[];
  transfers: StockTransfer[];
  organizationSettings: {
    storeName: string;
    campusLocation: string;
    defaultReorderMultiplier: number;
    currencyCode: string;
    currencySymbol: string;
  } | null;
  valuationSummary: StockValuationSummary | null;
  teamProfiles: UserProfile[];
  teamWarehouseMembers: WarehouseMember[];
}

function assertClient() {
  if (!supabase) {
    throw new Error(
      'Supabase client is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
    );
  }
  return supabase;
}

export const inventoryService = {
  async fetchInventorySnapshot(role: UserRole): Promise<SupabaseInventorySnapshot> {
    const client = assertClient();

    const [
      warehousesRes,
      productsRes,
      warehouseStocksRes,
      movementsRes,
      transfersRes,
      orgSettingsRes,
      destinationsRes,
    ] = await Promise.all([
      client.from('warehouses').select('*').order('created_at', { ascending: true }),
      client.from('products').select('*').order('name', { ascending: true }),
      client.from('warehouse_stock').select('*'),
      client
        .from('stock_movements')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500),
      client
        .from('stock_transfers')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200),
      client.from('organization_settings').select('*').eq('id', true).maybeSingle(),
      client.rpc('list_active_transfer_destinations'),
    ]);

    if (warehousesRes.error) {
      throw new Error(`Failed to load warehouses: ${warehousesRes.error.message}`);
    }
    if (productsRes.error) {
      throw new Error(`Failed to load products: ${productsRes.error.message}`);
    }
    if (warehouseStocksRes.error) {
      throw new Error(`Failed to load warehouse stock: ${warehouseStocksRes.error.message}`);
    }
    if (movementsRes.error) {
      throw new Error(`Failed to load stock movements: ${movementsRes.error.message}`);
    }
    if (transfersRes.error) {
      throw new Error(`Failed to load stock transfers: ${transfersRes.error.message}`);
    }
    if (orgSettingsRes.error) {
      throw new Error(
        `Failed to load organization settings: ${orgSettingsRes.error.message}`
      );
    }
    if (destinationsRes.error) {
      throw new Error(
        `Failed to load transfer destinations: ${destinationsRes.error.message}`
      );
    }

    const warehouseStocks = ((warehouseStocksRes.data ?? []) as DbWarehouseStockRow[]).map(
      mapWarehouseStockRow
    );

    const stockByProduct = new Map<string, number>();
    for (const ws of warehouseStocks) {
      stockByProduct.set(ws.productId, (stockByProduct.get(ws.productId) ?? 0) + ws.availableStock);
    }

    let costByProduct = new Map<string, DbProductCostRow>();
    let valuationSummary: StockValuationSummary | null = null;
    let teamProfiles: UserProfile[] = [];
    let teamWarehouseMembers: WarehouseMember[] = [];

    // Admin-only queries: warehouse_staff never queries product_costs or valuation RPC
    if (role === 'admin') {
      const [costsRes, valuationRes, profilesRes, membersRes] = await Promise.all([
        client.from('product_costs').select('*'),
        client.rpc('get_stock_valuation_summary', { p_warehouse_id: null }),
        client.from('profiles').select('*').order('created_at', { ascending: true }),
        client.from('warehouse_members').select('*'),
      ]);

      if (costsRes.error) {
        throw new Error(`Failed to load product costs: ${costsRes.error.message}`);
      }
      if (valuationRes.error) {
        throw new Error(`Failed to load stock valuation: ${valuationRes.error.message}`);
      }
      if (profilesRes.error) {
        throw new Error(`Failed to load user profiles: ${profilesRes.error.message}`);
      }
      if (membersRes.error) {
        throw new Error(`Failed to load warehouse assignments: ${membersRes.error.message}`);
      }

      costByProduct = new Map(
        ((costsRes.data ?? []) as DbProductCostRow[]).map((row) => [row.product_id, row])
      );

      const valRows = (valuationRes.data ?? []) as DbValuationSummaryRow[];
      if (valRows.length > 0) {
        valuationSummary = mapValuationSummaryRow(valRows[0]);
      }

      teamProfiles = ((profilesRes.data ?? []) as DbProfileRow[]).map(mapProfileRow);
      teamWarehouseMembers = ((membersRes.data ?? []) as DbWarehouseMemberRow[]).map(
        mapWarehouseMemberRow
      );
    }

    const products = ((productsRes.data ?? []) as DbProductRow[]).map((row) =>
      mapProductRow(row, costByProduct.get(row.id) ?? null, stockByProduct.get(row.id) ?? 0)
    );

    const warehouses = ((warehousesRes.data ?? []) as DbWarehouseRow[]).map(mapWarehouseRow);
    const movements = ((movementsRes.data ?? []) as DbStockMovementRow[]).map(
      mapStockMovementRow
    );
    const transfers = ((transfersRes.data ?? []) as DbStockTransferRow[]).map(
      mapStockTransferRow
    );
    const transferDestinations = (
      (destinationsRes.data ?? []) as DbTransferDestinationRow[]
    ).map(mapDestinationRow);

    const orgRow = orgSettingsRes.data as DbOrganizationSettingsRow | null;
    const organizationSettings = orgRow
      ? {
          storeName: orgRow.store_name,
          campusLocation: orgRow.campus_location,
          defaultReorderMultiplier: orgRow.default_reorder_multiplier,
          currencyCode: orgRow.currency_code,
          currencySymbol: orgRow.currency_symbol,
        }
      : null;

    return {
      warehouses,
      transferDestinations,
      products,
      warehouseStocks,
      movements,
      transfers,
      organizationSettings,
      valuationSummary,
      teamProfiles,
      teamWarehouseMembers,
    };
  },

  async createWarehouse(values: WarehouseFormValues): Promise<Warehouse> {
    const client = assertClient();
    const { data, error } = await client
      .from('warehouses')
      .insert({
        name: values.name.trim(),
        code: values.code.trim().toUpperCase(),
        location: values.location.trim(),
        status: 'Active',
        manager_name: values.managerName.trim(),
        capacity_units: values.capacityUnits,
      })
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }
    return mapWarehouseRow(data as DbWarehouseRow);
  },

  async updateWarehouse(warehouseId: string, values: WarehouseFormValues): Promise<Warehouse> {
    const client = assertClient();
    const { data, error } = await client
      .from('warehouses')
      .update({
        name: values.name.trim(),
        code: values.code.trim().toUpperCase(),
        location: values.location.trim(),
        manager_name: values.managerName.trim(),
        capacity_units: values.capacityUnits,
        last_activity_at: new Date().toISOString(),
      })
      .eq('id', warehouseId)
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }
    return mapWarehouseRow(data as DbWarehouseRow);
  },

  async toggleWarehouseStatus(
    warehouseId: string,
    nextStatus: WarehouseStatus
  ): Promise<Warehouse> {
    const client = assertClient();
    const { data, error } = await client
      .from('warehouses')
      .update({
        status: nextStatus,
        last_activity_at: new Date().toISOString(),
      })
      .eq('id', warehouseId)
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }
    return mapWarehouseRow(data as DbWarehouseRow);
  },

  async saveProductAdmin(params: {
    values: ProductFormValues;
    editingProduct: Product | null;
    hasExistingWarehouseAllocation: boolean;
  }): Promise<string> {
    const client = assertClient();
    const { values, editingProduct, hasExistingWarehouseAllocation } = params;

    const { data: savedProdData, error: upsertErr } = await client.rpc('admin_upsert_product', {
      p_product_id: editingProduct ? editingProduct.id : null,
      p_name: values.name.trim(),
      p_sku: values.sku.trim().toUpperCase(),
      p_category: values.category,
      p_default_reorder_level: values.reorderLevel,
      p_selling_price: values.sellingPrice,
      p_supplier: values.supplier.trim(),
    });

    if (upsertErr) {
      throw new Error(upsertErr.message);
    }

    const savedProd = savedProdData as DbProductRow;
    const productId = savedProd.id;

    const costChanged = editingProduct
      ? values.purchaseCost !== editingProduct.purchaseCost ||
        values.costConfirmed !== editingProduct.costConfirmed
      : values.purchaseCost !== null || values.costConfirmed;

    if (costChanged) {
      const { error: costErr } = await client.rpc('admin_set_product_cost', {
        p_product_id: productId,
        p_purchase_cost: values.purchaseCost,
        p_cost_confirmed: values.costConfirmed,
      });
      if (costErr) {
        throw new Error(costErr.message);
      }
    }

    if (values.warehouseId) {
      if (!hasExistingWarehouseAllocation) {
        const { error: initErr } = await client.rpc('admin_initialize_warehouse_stock', {
          p_warehouse_id: values.warehouseId,
          p_product_id: productId,
          p_opening_stock: values.availableStock,
          p_reorder_level: values.reorderLevel,
          p_reference: 'OPENING-STOCK · Initial Warehouse Allocation',
        });
        if (initErr) {
          throw new Error(initErr.message);
        }
      } else if (editingProduct) {
        const { error: reorderErr } = await client.rpc('admin_update_warehouse_reorder_level', {
          p_warehouse_id: values.warehouseId,
          p_product_id: productId,
          p_reorder_level: values.reorderLevel,
        });
        if (reorderErr) {
          throw new Error(reorderErr.message);
        }
      }
    }

    return productId;
  },

  async recordStockMovement(input: StockMovementInput): Promise<StockMovement> {
    const client = assertClient();
    const { data, error } = await client.rpc('record_stock_movement', {
      p_warehouse_id: input.warehouseId,
      p_product_id: input.productId,
      p_type: input.type,
      p_quantity: input.quantity,
      p_reference: input.reference.trim(),
    });

    if (error) {
      throw new Error(error.message);
    }
    return mapStockMovementRow(data as DbStockMovementRow);
  },

  async requestStockTransfer(input: StockTransferInput): Promise<StockTransfer> {
    const client = assertClient();
    const { data, error } = await client.rpc('request_stock_transfer', {
      p_source_warehouse_id: input.sourceWarehouseId,
      p_destination_warehouse_id: input.destinationWarehouseId,
      p_product_id: input.productId,
      p_quantity: input.quantity,
      p_reference: input.reference.trim(),
      p_notes: input.notes.trim(),
    });

    if (error) {
      throw new Error(error.message);
    }
    return mapStockTransferRow(data as DbStockTransferRow);
  },

  async approveStockTransfer(transferId: string): Promise<StockTransfer> {
    const client = assertClient();
    const { data, error } = await client.rpc('approve_stock_transfer', {
      p_transfer_id: transferId,
    });

    if (error) {
      throw new Error(error.message);
    }
    return mapStockTransferRow(data as DbStockTransferRow);
  },

  async rejectStockTransfer(transferId: string, reason?: string): Promise<StockTransfer> {
    const client = assertClient();
    const { data, error } = await client.rpc('reject_stock_transfer', {
      p_transfer_id: transferId,
      p_rejection_reason: reason?.trim() || null,
    });

    if (error) {
      throw new Error(error.message);
    }
    return mapStockTransferRow(data as DbStockTransferRow);
  },

  async updateOrganizationSettings(input: {
    storeName: string;
    campusLocation: string;
    defaultReorderMultiplier: number;
  }): Promise<void> {
    const client = assertClient();
    const { error } = await client
      .from('organization_settings')
      .update({
        store_name: input.storeName.trim(),
        campus_location: input.campusLocation.trim(),
        default_reorder_multiplier: input.defaultReorderMultiplier,
      })
      .eq('id', true);

    if (error) {
      throw new Error(error.message);
    }
  },

  async assignWarehouseMember(
    userId: string,
    warehouseId: string,
    assignedBy: string
  ): Promise<WarehouseMember> {
    const client = assertClient();
    const { data, error } = await client
      .from('warehouse_members')
      .insert({
        user_id: userId,
        warehouse_id: warehouseId,
        assigned_by: assignedBy,
      })
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }
    return mapWarehouseMemberRow(data as DbWarehouseMemberRow);
  },

  async removeWarehouseMember(userId: string, warehouseId: string): Promise<void> {
    const client = assertClient();
    const { error } = await client
      .from('warehouse_members')
      .delete()
      .eq('user_id', userId)
      .eq('warehouse_id', warehouseId);

    if (error) {
      throw new Error(error.message);
    }
  },

  async updateUserProfileAdmin(
    userId: string,
    patch: { role?: UserRole; isActive?: boolean }
  ): Promise<UserProfile> {
    const client = assertClient();
    const payload: Record<string, unknown> = {};
    if (patch.role !== undefined) payload.role = patch.role;
    if (patch.isActive !== undefined) payload.is_active = patch.isActive;

    const { data, error } = await client
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }
    return mapProfileRow(data as DbProfileRow);
  },
};
