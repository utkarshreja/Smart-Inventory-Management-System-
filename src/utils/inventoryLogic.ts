import {
  ChatMessage,
  DailyActivityPoint,
  DashboardMetrics,
  MovementType,
  Product,
  ProductCategory,
  ProductFormValues,
  StockHealthStatus,
  StockMovement,
  StockMovementInput,
} from '../types/inventory';

export interface ProductValidationErrors {
  name?: string;
  sku?: string;
  category?: string;
  reorderLevel?: string;
  availableStock?: string;
  unitPrice?: string;
  supplier?: string;
}

export interface MovementValidationErrors {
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

export function getLowStockProducts(products: Product[]): Product[] {
  return products
    .filter((product) => product.availableStock <= product.reorderLevel)
    .sort((a, b) => {
      // Sort out-of-stock and lowest ratio first
      const ratioA = a.reorderLevel > 0 ? a.availableStock / a.reorderLevel : 0;
      const ratioB = b.reorderLevel > 0 ? b.availableStock / b.reorderLevel : 0;
      return ratioA - ratioB;
    });
}

export function getSuggestedRestockQuantity(
  product: Pick<Product, 'availableStock' | 'reorderLevel'>,
  multiplier = 2
): number {
  const targetStock = Math.max(product.reorderLevel * multiplier, product.reorderLevel + 10);
  return Math.max(targetStock - product.availableStock, 10);
}

export function computeDashboardMetrics(
  products: Product[],
  movements: StockMovement[]
): DashboardMetrics {
  const totalProducts = products.length;
  const totalStockUnits = products.reduce((sum, p) => sum + p.availableStock, 0);
  const lowStockCount = getLowStockProducts(products).length;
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
    recentMovementsCount,
    totalStockInUnits,
    totalStockOutUnits,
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

  if (!Number.isFinite(values.unitPrice) || values.unitPrice < 0) {
    errors.unitPrice = 'Unit price must be 0 or greater.';
  }

  if (!values.supplier.trim()) {
    errors.supplier = 'Supplier name is required.';
  }

  return errors;
}

export function validateStockMovement(
  input: StockMovementInput,
  products: Product[]
): MovementValidationErrors {
  const errors: MovementValidationErrors = {};
  const product = products.find((p) => p.id === input.productId);

  if (!product) {
    errors.productId = 'Please select a valid product.';
  }

  if (!Number.isFinite(input.quantity) || !Number.isInteger(input.quantity) || input.quantity <= 0) {
    errors.quantity = 'Quantity must be a positive whole number.';
  } else if (product && input.type === 'OUT' && input.quantity > product.availableStock) {
    errors.quantity = `Cannot issue ${input.quantity} units. Only ${product.availableStock} available in stock.`;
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
  timestamp = new Date().toISOString()
): { updatedProducts: Product[]; newMovement: StockMovement; updatedMovements: StockMovement[] } {
  const product = products.find((p) => p.id === input.productId);
  if (!product) {
    throw new Error('Selected product not found.');
  }

  const errors = validateStockMovement(input, products);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0] ?? 'Invalid stock movement.');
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
    newMovement,
    updatedMovements: [newMovement, ...movements],
  };
}

export function filterProducts(
  products: Product[],
  searchQuery: string,
  categoryFilter: ProductCategory | 'All',
  stockFilter: 'All' | 'Low Stock' | 'In Stock' = 'All'
): Product[] {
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
  statusFilter: 'ALL' | 'Completed' | 'Needs Review' = 'ALL'
): StockMovement[] {
  const q = searchQuery.trim().toLowerCase();
  return movements.filter((mov) => {
    const matchesSearch =
      !q ||
      mov.productName.toLowerCase().includes(q) ||
      mov.sku.toLowerCase().includes(q) ||
      mov.reference.toLowerCase().includes(q) ||
      mov.recordedBy.toLowerCase().includes(q);

    const matchesType = typeFilter === 'ALL' || mov.type === typeFilter;
    const matchesStatus = statusFilter === 'ALL' || mov.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });
}

export function generateDemoAssistantReply(
  question: string,
  products: Product[],
  movements: StockMovement[]
): Omit<ChatMessage, 'id' | 'role' | 'timestamp'> {
  const normalized = question.trim().toLowerCase();
  const lowStock = getLowStockProducts(products);
  const metrics = computeDashboardMetrics(products, movements);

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
        content:
          'All products in the current prototype catalog are above their reorder levels. No restocking is needed right now.',
        highlights: [
          { label: 'Low Stock Items', value: '0' },
          { label: 'Catalog Health', value: '100% Nominal' },
        ],
      };
    }

    const lines = lowStock.map((item) => {
      const status = getStockHealthStatus(item.availableStock, item.reorderLevel);
      const suggested = getSuggestedRestockQuantity(item);
      return `• ${item.name} (${item.sku}): ${item.availableStock} left vs. reorder level ${item.reorderLevel} [${status}] — suggest ordering +${suggested} units.`;
    });

    return {
      isDemoResponse: true,
      content: `There are currently ${lowStock.length} products at or below their reorder thresholds in the prototype inventory:\n\n${lines.join(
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
    const notebooks = products.filter(
      (p) => p.category === 'Notebooks & Paper' || p.name.toLowerCase().includes('notebook')
    );
    const totalUnits = notebooks.reduce((sum, p) => sum + p.availableStock, 0);
    const breakdown = notebooks.map(
      (n) => `• ${n.name} (${n.sku}): ${n.availableStock} units (reorder at ${n.reorderLevel})`
    );

    return {
      isDemoResponse: true,
      content: `There are ${totalUnits} total units across ${notebooks.length} notebook & paper products currently in stock:\n\n${breakdown.join(
        '\n'
      )}`,
      highlights: [
        { label: 'Notebook SKUs', value: `${notebooks.length}` },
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
    const latest = movements.slice(0, 4);
    const lines = latest.map(
      (m) =>
        `• ${m.type === 'IN' ? 'Stock IN' : 'Stock OUT'} · ${m.quantity} × ${m.productName} (${m.reference})`
    );

    return {
      isDemoResponse: true,
      content: `Across ${movements.length} recorded prototype transactions, the store has logged +${metrics.totalStockInUnits} units received (Stock IN) and -${metrics.totalStockOutUnits} units issued (Stock OUT).\n\nMost recent activity:\n${lines.join(
        '\n'
      )}`,
      highlights: [
        { label: 'Total Transactions', value: `${movements.length}` },
        { label: 'Units Received (IN)', value: `+${metrics.totalStockInUnits}` },
        { label: 'Units Issued (OUT)', value: `-${metrics.totalStockOutUnits}` },
      ],
    };
  }

  // Generic keyword search across product names or categories
  const matchedProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(normalized) ||
      p.category.toLowerCase().includes(normalized) ||
      p.sku.toLowerCase().includes(normalized)
  );

  if (matchedProducts.length > 0) {
    const details = matchedProducts
      .slice(0, 5)
      .map(
        (p) =>
          `• ${p.name} (${p.sku}): ${p.availableStock} in stock · Reorder level ${p.reorderLevel} · ${getStockHealthStatus(
            p.availableStock,
            p.reorderLevel
          )}`
      );
    return {
      isDemoResponse: true,
      content: `Here is what I found in the prototype catalog matching "${question.trim()}":\n\n${details.join(
        '\n'
      )}`,
      highlights: [{ label: 'Matching Products', value: `${matchedProducts.length}` }],
    };
  }

  return {
    isDemoResponse: true,
    content: `In this frontend prototype, the catalog holds ${metrics.totalProducts} stationery SKUs totaling ${metrics.totalStockUnits} units, with ${metrics.lowStockCount} items flagged at or below reorder level.\n\nTry asking about low-stock items, notebooks availability, recent stock movements, or a specific SKU like "FX-991EX".`,
    highlights: [
      { label: 'Total SKUs', value: `${metrics.totalProducts}` },
      { label: 'Total Units', value: `${metrics.totalStockUnits}` },
      { label: 'Low Stock Alerts', value: `${metrics.lowStockCount}` },
    ],
  };
}
