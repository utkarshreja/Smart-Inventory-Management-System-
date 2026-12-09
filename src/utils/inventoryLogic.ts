import {
  ChatMessage,
  ConsolidatedProductItem,
  DailyActivityPoint,
  DashboardMetrics,
  MovementType,
  Product,
  ProductCategory,
  ProductFormValues,
  StockHealthStatus,
  StockMovement,
  StockMovementInput,
  StockTransfer,
  StockTransferInput,
  StockValuationSummary,
  Warehouse,
  WarehouseFormValues,
  WarehouseProductItem,
  WarehouseStock,
  WarehouseSummaryMetrics,
} from '../types/inventory';

export interface ProductValidationErrors {
  name?: string;
  sku?: string;
  category?: string;
  reorderLevel?: string;
  availableStock?: string;
  sellingPrice?: string;
  purchaseCost?: string;
  supplier?: string;
  warehouseId?: string;
}

export interface MovementValidationErrors {
  warehouseId?: string;
  productId?: string;
  quantity?: string;
  reference?: string;
}

export interface WarehouseValidationErrors {
  name?: string;
  code?: string;
  location?: string;
  managerName?: string;
  capacityUnits?: string;
}

export interface TransferValidationErrors {
  sourceWarehouseId?: string;
  destinationWarehouseId?: string;
  productId?: string;
  quantity?: string;
  reference?: string;
}

export function getStockHealthStatus(availableStock: number, reorderLevel: number): StockHealthStatus {
  if (availableStock <= 0) return 'Out of Stock';
  if (availableStock <= Math.ceil(reorderLevel * 0.5)) return 'Critical';
  if (availableStock <= reorderLevel) return 'Low Stock';
  return 'In Stock';
}

export function getSuggestedRestockQuantity(
  product: Pick<Product, 'availableStock' | 'reorderLevel'>,
  multiplier = 2
): number {
  const targetStock = Math.max(product.reorderLevel * multiplier, product.reorderLevel + 10);
  return Math.max(targetStock - product.availableStock, 10);
}

/**
 * Resolves per-warehouse product records for a specific warehouse or all active warehouses.
 * Preserves independent warehouse stock and reorder levels without mixing quantities.
 */
export function resolveWarehouseProductItems(
  products: Product[],
  warehouseStocks: WarehouseStock[],
  warehouses: Warehouse[],
  warehouseId: string = 'ALL'
): WarehouseProductItem[] {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const warehouseMap = new Map(warehouses.map((w) => [w.id, w]));

  return warehouseStocks
    .filter((ws) => {
      const wh = warehouseMap.get(ws.warehouseId);
      if (!wh || wh.status === 'Archived') return false;
      if (warehouseId !== 'ALL' && ws.warehouseId !== warehouseId) return false;
      return productMap.has(ws.productId);
    })
    .map((ws) => {
      const prod = productMap.get(ws.productId)!;
      const wh = warehouseMap.get(ws.warehouseId)!;
      return {
        ...prod,
        availableStock: ws.availableStock,
        reorderLevel: ws.reorderLevel,
        updatedAt: ws.updatedAt,
        warehouseId: wh.id,
        warehouseName: wh.name,
        warehouseCode: wh.code,
        stockRecordId: ws.id,
      };
    });
}

/**
 * Builds deduplicated consolidated product views across all active warehouses.
 * Guarantees each unique SKU is counted once while summing its combined stock.
 */
export function buildConsolidatedProducts(
  products: Product[],
  warehouseStocks: WarehouseStock[],
  warehouses: Warehouse[]
): ConsolidatedProductItem[] {
  const activeWarehouseMap = new Map(
    warehouses.filter((w) => w.status === 'Active').map((w) => [w.id, w])
  );

  return products.map((product) => {
    const allocations = warehouseStocks.filter(
      (ws) => ws.productId === product.id && activeWarehouseMap.has(ws.warehouseId)
    );

    const breakdown = allocations.map((ws) => {
      const wh = activeWarehouseMap.get(ws.warehouseId)!;
      return {
        warehouseId: wh.id,
        warehouseName: wh.name,
        warehouseCode: wh.code,
        availableStock: ws.availableStock,
        reorderLevel: ws.reorderLevel,
      };
    });

    const combinedStock = breakdown.reduce((sum, b) => sum + b.availableStock, 0);
    const combinedReorder = breakdown.reduce((sum, b) => sum + b.reorderLevel, 0);
    const lowStockWarehouseCount = breakdown.filter(
      (b) => b.availableStock <= b.reorderLevel
    ).length;
    const outOfStockWarehouseCount = breakdown.filter(
      (b) => b.availableStock === 0
    ).length;

    return {
      ...product,
      availableStock: combinedStock,
      reorderLevel: breakdown.length > 0 ? combinedReorder : product.reorderLevel,
      warehouseCount: breakdown.length,
      lowStockWarehouseCount,
      outOfStockWarehouseCount,
      breakdown,
    };
  });
}

export function getLowStockProducts<T extends Pick<Product, 'availableStock' | 'reorderLevel'>>(
  items: T[]
): T[] {
  return items
    .filter((item) => item.availableStock <= item.reorderLevel)
    .sort((a, b) => {
      const ratioA = a.reorderLevel > 0 ? a.availableStock / a.reorderLevel : 0;
      const ratioB = b.reorderLevel > 0 ? b.availableStock / b.reorderLevel : 0;
      return ratioA - ratioB;
    });
}

export function computeDashboardMetrics(
  products: Product[],
  movements: StockMovement[],
  warehouseStocks?: WarehouseStock[],
  warehouses?: Warehouse[],
  selectedWarehouseId: string = 'ALL'
): DashboardMetrics {
  // Backward-compatible path when called with just (products, movements)
  if (!warehouseStocks || !warehouses) {
    const totalProducts = products.length;
    const totalStockUnits = products.reduce((sum, p) => sum + p.availableStock, 0);
    const lowStockCount = getLowStockProducts(products).length;
    const outOfStockCount = products.filter((p) => p.availableStock === 0).length;
    const recentMovementsCount = movements.length;
    const totalStockInUnits = movements
      .filter((m) => m.type === 'IN')
      .reduce((sum, m) => sum + m.quantity, 0);
    const totalStockOutUnits = movements
      .filter((m) => m.type === 'OUT')
      .reduce((sum, m) => sum + m.quantity, 0);

    return {
      totalProducts,
      totalStockUnits,
      lowStockCount,
      outOfStockCount,
      recentMovementsCount,
      totalStockInUnits,
      totalStockOutUnits,
      activeWarehousesCount: 1,
    };
  }

  const activeWarehouses = warehouses.filter((w) => w.status === 'Active');
  const scopedItems = resolveWarehouseProductItems(
    products,
    warehouseStocks,
    warehouses,
    selectedWarehouseId
  );
  const scopedMovements =
    selectedWarehouseId === 'ALL'
      ? movements
      : movements.filter((m) => m.warehouseId === selectedWarehouseId);

  const uniqueProductIds = new Set(scopedItems.map((item) => item.id));
  // If consolidated view, also include catalog products even if currently at 0 allocations
  const totalProducts =
    selectedWarehouseId === 'ALL'
      ? new Set([...products.map((p) => p.id), ...uniqueProductIds]).size
      : uniqueProductIds.size;

  const totalStockUnits = scopedItems.reduce((sum, item) => sum + item.availableStock, 0);
  const lowStockCount = getLowStockProducts(scopedItems).length;
  const outOfStockCount = scopedItems.filter((item) => item.availableStock === 0).length;
  const recentMovementsCount = scopedMovements.length;
  const totalStockInUnits = scopedMovements
    .filter((m) => m.type === 'IN')
    .reduce((sum, m) => sum + m.quantity, 0);
  const totalStockOutUnits = scopedMovements
    .filter((m) => m.type === 'OUT')
    .reduce((sum, m) => sum + m.quantity, 0);

  return {
    totalProducts,
    totalStockUnits,
    lowStockCount,
    outOfStockCount,
    recentMovementsCount,
    totalStockInUnits,
    totalStockOutUnits,
    activeWarehousesCount:
      selectedWarehouseId === 'ALL' ? activeWarehouses.length : 1,
  };
}

export function computeWarehouseSummaries(
  warehouses: Warehouse[],
  products: Product[],
  warehouseStocks: WarehouseStock[],
  movements: StockMovement[]
): WarehouseSummaryMetrics[] {
  return warehouses.map((warehouse) => {
    const productIds = new Set(products.map((p) => p.id));
    const items = warehouseStocks.filter(
      (ws) => ws.warehouseId === warehouse.id && productIds.has(ws.productId)
    );
    const whMoves = movements.filter((m) => m.warehouseId === warehouse.id);

    return {
      warehouse,
      totalProducts: items.length,
      totalStockUnits: items.reduce((sum, i) => sum + i.availableStock, 0),
      lowStockCount: items.filter((i) => i.availableStock <= i.reorderLevel).length,
      outOfStockCount: items.filter((i) => i.availableStock === 0).length,
      stockInUnits: whMoves.filter((m) => m.type === 'IN').reduce((s, m) => s + m.quantity, 0),
      stockOutUnits: whMoves.filter((m) => m.type === 'OUT').reduce((s, m) => s + m.quantity, 0),
    };
  });
}

/**
 * Calculates Total Stock Value strictly from confirmed purchase costs multiplied by available stock.
 * Unconfirmed or null purchase costs are excluded so valuation never relies on selling prices or invented costs.
 */
export function computeStockValuation(
  scopedItems: Array<
    Pick<Product, 'id' | 'purchaseCost' | 'costConfirmed'> & { availableStock: number }
  >,
  scopedCatalogProducts?: Pick<Product, 'id' | 'purchaseCost' | 'costConfirmed'>[]
): StockValuationSummary {
  const skuSeen = new Map<string, boolean>();
  let totalConfirmedValue = 0;
  let confirmedUnitsCount = 0;
  let totalUnitsCount = 0;

  for (const item of scopedItems) {
    totalUnitsCount += item.availableStock;
    const isConfirmed =
      item.costConfirmed === true &&
      item.purchaseCost !== null &&
      Number.isFinite(item.purchaseCost) &&
      item.purchaseCost >= 0;

    if (isConfirmed) {
      totalConfirmedValue += item.availableStock * (item.purchaseCost as number);
      confirmedUnitsCount += item.availableStock;
    }

    if (!skuSeen.has(item.id)) {
      skuSeen.set(item.id, isConfirmed);
    } else if (isConfirmed) {
      skuSeen.set(item.id, true);
    }
  }

  if (scopedCatalogProducts) {
    for (const p of scopedCatalogProducts) {
      if (!skuSeen.has(p.id)) {
        const isConfirmed =
          p.costConfirmed === true &&
          p.purchaseCost !== null &&
          Number.isFinite(p.purchaseCost) &&
          p.purchaseCost >= 0;
        skuSeen.set(p.id, isConfirmed);
      }
    }
  }

  let confirmedSkuCount = 0;
  for (const confirmed of skuSeen.values()) {
    if (confirmed) confirmedSkuCount += 1;
  }

  const totalSkuCount = skuSeen.size;
  return {
    totalConfirmedValue: Math.round(totalConfirmedValue * 100) / 100,
    confirmedSkuCount,
    unconfirmedSkuCount: totalSkuCount - confirmedSkuCount,
    totalSkuCount,
    confirmedUnitsCount,
    totalUnitsCount,
  };
}

export function buildActivityChartSeries(movements: StockMovement[], days = 6): DailyActivityPoint[] {
  const grouped = new Map<string, { stockIn: number; stockOut: number }>();

  for (const mov of movements) {
    const dateKey = mov.createdAt.slice(0, 10);
    const current = grouped.get(dateKey) ?? { stockIn: 0, stockOut: 0 };
    if (mov.type === 'IN') {
      current.stockIn += mov.quantity;
    } else {
      current.stockOut += mov.quantity;
    }
    grouped.set(dateKey, current);
  }

  const sortedDates = Array.from(grouped.keys()).sort();
  const recentDates = sortedDates.slice(-days);

  return recentDates.map((dateKey) => {
    const entry = grouped.get(dateKey) ?? { stockIn: 0, stockOut: 0 };
    const [, month, day] = dateKey.split('-');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthLabel = monthNames[Math.max(0, Number(month) - 1)] ?? month;
    return {
      dateKey,
      label: `${monthLabel} ${Number(day)}`,
      stockIn: entry.stockIn,
      stockOut: entry.stockOut,
    };
  });
}

export function validateWarehouseForm(
  values: WarehouseFormValues,
  existingWarehouses: Warehouse[],
  editingWarehouseId?: string
): WarehouseValidationErrors {
  const errors: WarehouseValidationErrors = {};
  if (!values.name.trim()) {
    errors.name = 'Warehouse name is required.';
  } else if (values.name.trim().length < 3) {
    errors.name = 'Warehouse name must be at least 3 characters.';
  }

  const code = values.code.trim().toUpperCase();
  if (!code) {
    errors.code = 'Warehouse code is required.';
  } else if (!/^[A-Z0-9-]+$/.test(code)) {
    errors.code = 'Code may only contain uppercase letters, numbers, and hyphens.';
  } else {
    const dup = existingWarehouses.find(
      (w) => w.code.toUpperCase() === code && w.id !== editingWarehouseId
    );
    if (dup) {
      errors.code = `Code "${code}" already belongs to ${dup.name}.`;
    }
  }

  if (!values.location.trim()) {
    errors.location = 'Location is required.';
  }
  if (!values.managerName.trim()) {
    errors.managerName = 'Manager name is required.';
  }
  if (!Number.isFinite(values.capacityUnits) || !Number.isInteger(values.capacityUnits) || values.capacityUnits <= 0) {
    errors.capacityUnits = 'Capacity must be a positive whole number.';
  }

  return errors;
}

export function validateProductForm(
  values: ProductFormValues,
  existingProducts: Product[],
  editingProductId?: string
): ProductValidationErrors {
  const errors: ProductValidationErrors = {};

  const trimmedName = values.name.trim();
  if (!trimmedName) {
    errors.name = 'Product name is required.';
  } else if (trimmedName.length < 2) {
    errors.name = 'Product name must be at least 2 characters.';
  }

  const trimmedSku = values.sku.trim().toUpperCase();
  if (!trimmedSku) {
    errors.sku = 'SKU is required.';
  } else if (!/^[A-Z0-9-]+$/.test(trimmedSku)) {
    errors.sku = 'SKU can only contain letters, numbers, and hyphens.';
  } else {
    const duplicate = existingProducts.find(
      (p) => p.sku.toUpperCase() === trimmedSku && p.id !== editingProductId
    );
    if (duplicate) {
      errors.sku = `SKU "${trimmedSku}" already belongs to ${duplicate.name}.`;
    }
  }

  if (!values.category) {
    errors.category = 'Category is required.';
  }

  if (!Number.isFinite(values.reorderLevel) || !Number.isInteger(values.reorderLevel) || values.reorderLevel < 0) {
    errors.reorderLevel = 'Reorder level must be a whole number of 0 or greater.';
  }

  if (!Number.isFinite(values.availableStock) || !Number.isInteger(values.availableStock) || values.availableStock < 0) {
    errors.availableStock = 'Available stock must be a whole number of 0 or greater.';
  }

  if (!Number.isFinite(values.sellingPrice) || values.sellingPrice < 0) {
    errors.sellingPrice = 'Demo selling price must be 0 or greater.';
  }

  if (values.purchaseCost !== null) {
    if (!Number.isFinite(values.purchaseCost) || values.purchaseCost < 0) {
      errors.purchaseCost = 'Purchase cost must be 0 or greater.';
    }
  }

  if (
    values.costConfirmed &&
    (values.purchaseCost === null ||
      !Number.isFinite(values.purchaseCost) ||
      values.purchaseCost < 0)
  ) {
    errors.purchaseCost = 'Enter a valid purchase cost (0 or greater) before confirming.';
  }

  if (!values.supplier.trim()) {
    errors.supplier = 'Supplier name is required.';
  }

  return errors;
}

export function validateStockMovement(
  input: StockMovementInput,
  products: Product[],
  warehouseStocks?: WarehouseStock[]
): MovementValidationErrors {
  const errors: MovementValidationErrors = {};
  const product = products.find((p) => p.id === input.productId);

  if (!input.warehouseId) {
    errors.warehouseId = 'Please select a warehouse.';
  }

  if (!product) {
    errors.productId = 'Please select a valid product.';
  }

  const stockRecord = warehouseStocks
    ? warehouseStocks.find(
        (ws) => ws.warehouseId === input.warehouseId && ws.productId === input.productId
      )
    : null;
  const available = warehouseStocks ? (stockRecord?.availableStock ?? 0) : (product?.availableStock ?? 0);

  if (!Number.isFinite(input.quantity) || !Number.isInteger(input.quantity) || input.quantity <= 0) {
    errors.quantity = 'Quantity must be a positive whole number.';
  } else if (product && input.type === 'OUT' && input.quantity > available) {
    errors.quantity = `Cannot issue ${input.quantity} units. Only ${available} available in this warehouse.`;
  }

  const trimmedRef = input.reference.trim();
  if (!trimmedRef) {
    errors.reference = 'Reference or transaction note is required.';
  } else if (trimmedRef.length < 3) {
    errors.reference = 'Reference note must be at least 3 characters.';
  }

  return errors;
}

export function applyStockMovement(
  products: Product[],
  movements: StockMovement[],
  input: StockMovementInput,
  recordedBy: string,
  timestamp = new Date().toISOString(),
  warehouseStocks?: WarehouseStock[],
  warehouses?: Warehouse[]
): {
  updatedProducts: Product[];
  updatedWarehouseStocks: WarehouseStock[];
  updatedWarehouses: Warehouse[];
  newMovement: StockMovement;
  updatedMovements: StockMovement[];
} {
  const product = products.find((p) => p.id === input.productId);
  if (!product) {
    throw new Error('Selected product not found.');
  }

  const errors = validateStockMovement(input, products, warehouseStocks);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0] ?? 'Invalid stock movement.');
  }

  const warehouse = warehouses?.find((w) => w.id === input.warehouseId);
  const warehouseName = warehouse?.name ?? 'Main Warehouse';

  if (warehouseStocks) {
    const existingRecord = warehouseStocks.find(
      (ws) => ws.warehouseId === input.warehouseId && ws.productId === input.productId
    );
    const previousStock = existingRecord?.availableStock ?? 0;
    const reorderLevel = existingRecord?.reorderLevel ?? product.reorderLevel;
    const newStock =
      input.type === 'IN' ? previousStock + input.quantity : previousStock - input.quantity;

    const updatedWarehouseStocks = existingRecord
      ? warehouseStocks.map((ws) =>
          ws.id === existingRecord.id
            ? { ...ws, availableStock: newStock, updatedAt: timestamp }
            : ws
        )
      : [
          ...warehouseStocks,
          {
            id: `ws-${Date.now()}`,
            warehouseId: input.warehouseId,
            productId: input.productId,
            availableStock: newStock,
            reorderLevel,
            updatedAt: timestamp,
          },
        ];

    const updatedWarehouses = (warehouses ?? []).map((w) =>
      w.id === input.warehouseId ? { ...w, lastActivityAt: timestamp } : w
    );

    const newMovement: StockMovement = {
      id: `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      warehouseId: input.warehouseId,
      warehouseName,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      type: input.type,
      quantity: input.quantity,
      previousStock,
      newStock,
      reference: input.reference.trim(),
      status: newStock <= reorderLevel ? 'Needs Review' : 'Completed',
      createdAt: timestamp,
      recordedBy,
    };

    return {
      updatedProducts: products.map((p) =>
        p.id === product.id ? { ...p, updatedAt: timestamp } : p
      ),
      updatedWarehouseStocks,
      updatedWarehouses,
      newMovement,
      updatedMovements: [newMovement, ...movements],
    };
  }

  const previousStock = product.availableStock;
  const newStock =
    input.type === 'IN' ? previousStock + input.quantity : previousStock - input.quantity;

  const updatedProducts = products.map((p) =>
    p.id === product.id
      ? { ...p, availableStock: newStock, updatedAt: timestamp }
      : p
  );

  const newMovement: StockMovement = {
    id: `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    warehouseId: input.warehouseId,
    warehouseName,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    type: input.type,
    quantity: input.quantity,
    previousStock,
    newStock,
    reference: input.reference.trim(),
    status: newStock <= product.reorderLevel ? 'Needs Review' : 'Completed',
    createdAt: timestamp,
    recordedBy,
  };

  return {
    updatedProducts,
    updatedWarehouseStocks: [],
    updatedWarehouses: warehouses ?? [],
    newMovement,
    updatedMovements: [newMovement, ...movements],
  };
}

export function validateStockTransfer(
  input: StockTransferInput,
  warehouseStocks: WarehouseStock[],
  warehouses: Warehouse[],
  products: Product[],
  destinationWarehouses?: Array<Pick<Warehouse, 'id' | 'status'>>
): TransferValidationErrors {
  const errors: TransferValidationErrors = {};
  const sourceWh = warehouses.find((w) => w.id === input.sourceWarehouseId && w.status === 'Active');
  const destPool = destinationWarehouses ?? warehouses;
  const destWh = destPool.find((w) => w.id === input.destinationWarehouseId && w.status === 'Active');

  if (!sourceWh) {
    errors.sourceWarehouseId = 'Please select an active source warehouse.';
  }
  if (!destWh) {
    errors.destinationWarehouseId = 'Please select an active destination warehouse.';
  } else if (sourceWh && destWh.id === sourceWh.id) {
    errors.destinationWarehouseId = 'Destination warehouse must differ from source warehouse.';
  }

  const product = products.find((p) => p.id === input.productId);
  if (!product) {
    errors.productId = 'Please select a valid product to transfer.';
  }

  const sourceStock = warehouseStocks.find(
    (ws) => ws.warehouseId === input.sourceWarehouseId && ws.productId === input.productId
  );
  const available = sourceStock?.availableStock ?? 0;

  if (!Number.isFinite(input.quantity) || !Number.isInteger(input.quantity) || input.quantity <= 0) {
    errors.quantity = 'Transfer quantity must be a positive whole number.';
  } else if (available <= 0) {
    errors.quantity = 'Selected product has 0 units available in the source warehouse.';
  } else if (input.quantity > available) {
    errors.quantity = `Cannot transfer ${input.quantity} units. Source warehouse only has ${available} available.`;
  }

  const ref = input.reference.trim();
  if (!ref) {
    errors.reference = 'Transfer reference code is required.';
  } else if (ref.length < 3) {
    errors.reference = 'Transfer reference must be at least 3 characters.';
  }

  return errors;
}

export function applyStockTransfer(
  input: StockTransferInput,
  products: Product[],
  warehouseStocks: WarehouseStock[],
  warehouses: Warehouse[],
  transfers: StockTransfer[],
  movements: StockMovement[],
  initiatedBy: string,
  timestamp = new Date().toISOString()
): {
  updatedWarehouseStocks: WarehouseStock[];
  updatedWarehouses: Warehouse[];
  newTransfer: StockTransfer;
  updatedTransfers: StockTransfer[];
  updatedMovements: StockMovement[];
} {
  const errors = validateStockTransfer(input, warehouseStocks, warehouses, products);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0] ?? 'Invalid stock transfer.');
  }

  const product = products.find((p) => p.id === input.productId)!;
  const sourceWh = warehouses.find((w) => w.id === input.sourceWarehouseId)!;
  const destWh = warehouses.find((w) => w.id === input.destinationWarehouseId)!;

  const sourceRec = warehouseStocks.find(
    (ws) => ws.warehouseId === sourceWh.id && ws.productId === product.id
  )!;
  const destRec = warehouseStocks.find(
    (ws) => ws.warehouseId === destWh.id && ws.productId === product.id
  );

  const sourcePrev = sourceRec.availableStock;
  const sourceNext = sourcePrev - input.quantity;
  const destPrev = destRec?.availableStock ?? 0;
  const destNext = destPrev + input.quantity;
  const destReorder = destRec?.reorderLevel ?? product.reorderLevel;

  let updatedWarehouseStocks = warehouseStocks.map((ws) => {
    if (ws.id === sourceRec.id) {
      return { ...ws, availableStock: sourceNext, updatedAt: timestamp };
    }
    if (destRec && ws.id === destRec.id) {
      return { ...ws, availableStock: destNext, updatedAt: timestamp };
    }
    return ws;
  });

  if (!destRec) {
    updatedWarehouseStocks = [
      ...updatedWarehouseStocks,
      {
        id: `ws-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        warehouseId: destWh.id,
        productId: product.id,
        availableStock: destNext,
        reorderLevel: destReorder,
        updatedAt: timestamp,
      },
    ];
  }

  const updatedWarehouses = warehouses.map((w) =>
    w.id === sourceWh.id || w.id === destWh.id ? { ...w, lastActivityAt: timestamp } : w
  );

  const transferId = `TRF-${new Date(timestamp).getFullYear()}-${String(
    105 + transfers.length
  )}`;

  const newTransfer: StockTransfer = {
    id: transferId,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    sourceWarehouseId: sourceWh.id,
    sourceWarehouseName: sourceWh.name,
    destinationWarehouseId: destWh.id,
    destinationWarehouseName: destWh.name,
    quantity: input.quantity,
    reference: input.reference.trim(),
    notes: input.notes.trim(),
    status: 'approved',
    createdAt: timestamp,
    initiatedBy,
  };

  const outMovement: StockMovement = {
    id: `mov-trf-out-${Date.now()}`,
    warehouseId: sourceWh.id,
    warehouseName: sourceWh.name,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    type: 'OUT',
    quantity: input.quantity,
    previousStock: sourcePrev,
    newStock: sourceNext,
    reference: `${transferId} · Transfer to ${destWh.code}`,
    status: 'Completed',
    createdAt: timestamp,
    recordedBy: initiatedBy,
  };

  const inMovement: StockMovement = {
    id: `mov-trf-in-${Date.now() + 1}`,
    warehouseId: destWh.id,
    warehouseName: destWh.name,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    type: 'IN',
    quantity: input.quantity,
    previousStock: destPrev,
    newStock: destNext,
    reference: `${transferId} · Transfer from ${sourceWh.code}`,
    status: 'Completed',
    createdAt: timestamp,
    recordedBy: initiatedBy,
  };

  return {
    updatedWarehouseStocks,
    updatedWarehouses,
    newTransfer,
    updatedTransfers: [newTransfer, ...transfers],
    updatedMovements: [inMovement, outMovement, ...movements],
  };
}

export function filterProducts<T extends Product>(
  products: T[],
  searchQuery: string,
  categoryFilter: ProductCategory | 'All',
  stockFilter: 'All' | 'Low Stock' | 'In Stock' = 'All'
): T[] {
  const q = searchQuery.trim().toLowerCase();

  return products.filter((product) => {
    const matchesSearch =
      !q ||
      product.name.toLowerCase().includes(q) ||
      product.sku.toLowerCase().includes(q) ||
      product.supplier.toLowerCase().includes(q);

    const matchesCategory = categoryFilter === 'All' || product.category === categoryFilter;

    const isLow = product.availableStock <= product.reorderLevel;
    const matchesStock =
      stockFilter === 'All' ||
      (stockFilter === 'Low Stock' && isLow) ||
      (stockFilter === 'In Stock' && !isLow);

    return matchesSearch && matchesCategory && matchesStock;
  });
}

export function filterMovements(
  movements: StockMovement[],
  searchQuery: string,
  typeFilter: MovementType | 'ALL',
  statusFilter: 'ALL' | 'Completed' | 'Needs Review' = 'ALL',
  warehouseFilter: string = 'ALL'
): StockMovement[] {
  const q = searchQuery.trim().toLowerCase();
  return movements.filter((mov) => {
    const matchesSearch =
      !q ||
      mov.productName.toLowerCase().includes(q) ||
      mov.sku.toLowerCase().includes(q) ||
      mov.reference.toLowerCase().includes(q) ||
      mov.recordedBy.toLowerCase().includes(q) ||
      mov.warehouseName.toLowerCase().includes(q);

    const matchesType = typeFilter === 'ALL' || mov.type === typeFilter;
    const matchesStatus = statusFilter === 'ALL' || mov.status === statusFilter;
    const matchesWarehouse = warehouseFilter === 'ALL' || mov.warehouseId === warehouseFilter;

    return matchesSearch && matchesType && matchesStatus && matchesWarehouse;
  });
}

export function generateDemoAssistantReply(
  question: string,
  products: Product[],
  movements: StockMovement[],
  warehouses?: Warehouse[],
  warehouseStocks?: WarehouseStock[],
  selectedWarehouseId: string = 'ALL'
): Omit<ChatMessage, 'id' | 'role' | 'timestamp'> {
  const normalized = question.trim().toLowerCase();
  const activeWh = warehouses?.find((w) => w.id === selectedWarehouseId);
  const scopeLabel = activeWh ? activeWh.name : 'all active warehouses';

  const scopedItems =
    warehouses && warehouseStocks
      ? resolveWarehouseProductItems(products, warehouseStocks, warehouses, selectedWarehouseId)
      : products.map((p) => ({
          ...p,
          warehouseId: 'default',
          warehouseName: 'Campus Store',
          warehouseCode: 'WH-01',
          stockRecordId: p.id,
        }));

  const scopedMovements =
    selectedWarehouseId === 'ALL'
      ? movements
      : movements.filter((m) => m.warehouseId === selectedWarehouseId);

  const lowStock = getLowStockProducts(scopedItems);
  const metrics = computeDashboardMetrics(
    products,
    movements,
    warehouseStocks,
    warehouses,
    selectedWarehouseId
  );

  if (
    warehouses &&
    warehouseStocks &&
    (normalized.includes('warehouse') || normalized.includes('compare') || normalized.includes('distribution'))
  ) {
    const summaries = computeWarehouseSummaries(
      warehouses.filter((w) => w.status === 'Active'),
      products,
      warehouseStocks,
      movements
    );
    const lines = summaries.map(
      (s) =>
        `• ${s.warehouse.name} (${s.warehouse.code}): ${s.totalStockUnits} units across ${s.totalProducts} SKUs · ${s.lowStockCount} low-stock alerts (${s.outOfStockCount} out of stock)`
    );
    return {
      isDemoResponse: true,
      content: `Here is the live stock comparison across ${summaries.length} active warehouses:\n\n${lines.join('\n')}`,
      highlights: [
        { label: 'Active Warehouses', value: `${summaries.length}` },
        {
          label: 'Combined Stock',
          value: `${summaries.reduce((a, b) => a + b.totalStockUnits, 0)}`,
        },
        {
          label: 'Total Alerts',
          value: `${summaries.reduce((a, b) => a + b.lowStockCount, 0)}`,
        },
      ],
    };
  }

  if (
    normalized.includes('low in stock') ||
    normalized.includes('low stock') ||
    normalized.includes('low-stock') ||
    normalized.includes('restock') ||
    normalized.includes('need ordering')
  ) {
    if (lowStock.length === 0) {
      return {
        isDemoResponse: true,
        content: `All products in ${scopeLabel} are above their reorder levels. No restocking is needed right now.`,
        highlights: [
          { label: 'Low Stock Items', value: '0' },
          { label: 'Catalog Health', value: '100% Nominal' },
        ],
      };
    }

    const lines = lowStock.slice(0, 8).map((item) => {
      const status = getStockHealthStatus(item.availableStock, item.reorderLevel);
      const suggested = getSuggestedRestockQuantity(item);
      return `• [${item.warehouseCode}] ${item.name} (${item.sku}): ${item.availableStock} left vs. reorder ${item.reorderLevel} [${status}] — suggest +${suggested} units.`;
    });

    return {
      isDemoResponse: true,
      content: `There are currently ${lowStock.length} low-stock alerts in ${scopeLabel}:\n\n${lines.join(
        '\n'
      )}`,
      highlights: [
        { label: 'Items Needing Restock', value: `${lowStock.length}` },
        {
          label: 'Out of Stock',
          value: `${lowStock.filter((p) => p.availableStock === 0).length}`,
        },
        {
          label: 'Recommended Units',
          value: `+${lowStock.reduce((acc, p) => acc + getSuggestedRestockQuantity(p), 0)}`,
        },
      ],
    };
  }

  if (normalized.includes('notebook') || normalized.includes('paper')) {
    const notebooks = scopedItems.filter(
      (p) => p.category === 'Notebooks & Paper' || p.name.toLowerCase().includes('notebook')
    );
    const totalUnits = notebooks.reduce((sum, p) => sum + p.availableStock, 0);
    const breakdown = notebooks.slice(0, 6).map(
      (n) => `• [${n.warehouseCode}] ${n.name} (${n.sku}): ${n.availableStock} units (reorder at ${n.reorderLevel})`
    );

    return {
      isDemoResponse: true,
      content: `There are ${totalUnits} total notebook & paper units in ${scopeLabel}:\n\n${breakdown.join(
        '\n'
      )}`,
      highlights: [
        { label: 'Stocked Lines', value: `${notebooks.length}` },
        { label: 'Total Available Units', value: `${totalUnits}` },
      ],
    };
  }

  if (
    normalized.includes('summarize') ||
    normalized.includes('movement') ||
    normalized.includes('recent') ||
    normalized.includes('activity') ||
    normalized.includes('transaction')
  ) {
    const latest = scopedMovements.slice(0, 4);
    const lines = latest.map(
      (m) =>
        `• [${m.warehouseName}] ${m.type === 'IN' ? 'Stock IN' : 'Stock OUT'} · ${m.quantity} × ${m.productName} (${m.reference})`
    );

    return {
      isDemoResponse: true,
      content: `Across ${scopedMovements.length} recorded transactions in ${scopeLabel}, the network logged +${metrics.totalStockInUnits} units received (IN) and -${metrics.totalStockOutUnits} units issued (OUT).\n\nMost recent activity:\n${lines.join(
        '\n'
      )}`,
      highlights: [
        { label: 'Transactions', value: `${scopedMovements.length}` },
        { label: 'Units Received (IN)', value: `+${metrics.totalStockInUnits}` },
        { label: 'Units Issued (OUT)', value: `-${metrics.totalStockOutUnits}` },
      ],
    };
  }

  const matchedProducts = scopedItems.filter(
    (p) =>
      p.name.toLowerCase().includes(normalized) ||
      p.category.toLowerCase().includes(normalized) ||
      p.sku.toLowerCase().includes(normalized)
  );

  if (matchedProducts.length > 0) {
    const details = matchedProducts
      .slice(0, 6)
      .map(
        (p) =>
          `• [${p.warehouseCode}] ${p.name} (${p.sku}): ${p.availableStock} in stock · Reorder ${p.reorderLevel} · ${getStockHealthStatus(
            p.availableStock,
            p.reorderLevel
          )}`
      );
    return {
      isDemoResponse: true,
      content: `Found ${matchedProducts.length} stock lines matching "${question.trim()}" in ${scopeLabel}:\n\n${details.join(
        '\n'
      )}`,
      highlights: [{ label: 'Matching Records', value: `${matchedProducts.length}` }],
    };
  }

  return {
    isDemoResponse: true,
    content: `In ${scopeLabel}, Invento tracks ${metrics.totalProducts} unique SKUs totaling ${metrics.totalStockUnits} units, with ${metrics.lowStockCount} low-stock alerts.\n\nTry asking "Compare stock across warehouses", "Which products are low in stock?", or "Summarize recent stock movements."`,
    highlights: [
      { label: 'Unique SKUs', value: `${metrics.totalProducts}` },
      { label: 'Total Units', value: `${metrics.totalStockUnits}` },
      { label: 'Low Stock Alerts', value: `${metrics.lowStockCount}` },
    ],
  };
}
