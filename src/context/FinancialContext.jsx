import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useAuth } from "./AuthContext";
import { useInventory } from "./InventoryContext";
import { useClients } from "./ClientsContext";
import { supabase } from "../lib/supabaseClient";
import { normalizePaymentStatus } from "../utils/paymentStatus";
import { updateLinkedPaymentStatus } from "../utils/paymentStatusSync";
import { PRODUCT_LIMIT_MESSAGE, enforceLimit, getPlanFeatures } from "../utils/planFeatures";

const FinancialContext = createContext(null);

export function useFinancial() {
  const context = useContext(FinancialContext);
  if (!context) throw new Error("useFinancial must be used within a FinancialProvider");
  return context;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

const parseNumber = (value, fallback = 0) => {
  const num = typeof value === "number" ? value : parseFloat(value);
  return isNaN(num) ? fallback : num;
};

const normalizeText = (text) => String(text || "").toLowerCase().trim();

const generateId = () =>
  crypto.randomUUID?.() || String(Date.now() + Math.random());

const productSelect =
  "id, user_id, name, sku, unit, purchase_price, sale_price, stock_quantity, created_at";

const supplierSelect =
  "id, user_id, name, identification_number, email, phone, address, supplier_type, notes, created_at";

const purchaseSelect =
  "id, user_id, supplier_id, purchase_number, purchase_date, total_amount, additional_cost_amount, status, notes, created_at";

const purchaseItemSelect =
  "id, purchase_id, product_id, quantity, unit_cost, allocated_additional_cost, landed_unit_cost, total, created_at";

const stockMovementSelect =
  "id, user_id, product_id, purchase_id, sale_id, invoice_id, movement_type, movement_date, quantity, unit_cost, unit_price, note, created_at";

const saleSelect =
  "id, user_id, client_id, invoice_id, sale_number, sale_date, status, payment_method, subtotal, discount_amount, tax_amount, total_amount, notes, created_at, updated_at";

const saleItemSelect =
  "id, sale_id, product_id, description, quantity, unit_price, total, created_at";

const invoiceSelectForSales =
  "id, user_id, client_id, sale_id, invoice_number, issue_date, due_date, status, subtotal, tax_amount, total_amount, notes, created_at";

const invoiceItemSelectForSales =
  "id, invoice_id, product_id, description, quantity, unit_price, total, created_at";

const toInventoryProduct = (product) => {
  const qty = parseNumber(product.stock_quantity, 0);
  const purchasePrice = parseNumber(product.purchase_price, 0);
  const salePrice = parseNumber(product.sale_price, purchasePrice);

  return {
    id: product.id,
    userId: product.user_id,
    name: product.name || "",
    sku: product.sku || "",
    unit: product.unit || "ცალი",
    qty,
    quantity: qty,
    stockQuantity: qty,
    price: purchasePrice,
    basePrice: purchasePrice,
    costPrice: purchasePrice,
    purchasePrice,
    salePrice,
    totalValue: qty * purchasePrice,
    totalSoldValue: 0,
    hasAdditionalCosts: false,
    lowStockThreshold: 5,
    category: "ზოგადი",
    description: "",
    createdAt: product.created_at,
    created_at: product.created_at,
    raw: product,
  };
};

const toProductRow = (data, userId) => {
  const purchasePrice = parseNumber(
    data.purchasePrice ?? data.purchase_price ?? data.costPrice ?? data.basePrice ?? data.price,
    0,
  );
  const salePrice = parseNumber(
    data.salePrice ?? data.sale_price ?? data.price ?? data.costPrice ?? data.basePrice,
    purchasePrice,
  );

  return {
    ...(userId ? { user_id: userId } : {}),
    name: data.name?.trim() || "",
    sku: data.sku?.trim() || null,
    unit: data.unit || "ცალი",
    purchase_price: purchasePrice,
    sale_price: salePrice,
    stock_quantity: parseNumber(data.stockQuantity ?? data.stock_quantity ?? data.qty ?? data.quantity, 0),
  };
};

const getErrorMessage = (error, fallback) => error?.message || fallback;

const logSupabaseError = (label, error) => {
  console.error(label, {
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
    code: error?.code,
    error,
  });
};

const toSafeError = (error, fallback) => {
  const safeError = new Error(error?.message || fallback);
  safeError.details = error?.details;
  safeError.hint = error?.hint;
  safeError.code = error?.code;
  return safeError;
};

const invoiceSaleNote = (invoiceNumber, notes = "") => {
  const sourceNote = `ინვოისიდან გენერირებული: INV-${invoiceNumber || ""}`;
  return notes ? `${sourceNote}. ${notes}` : sourceNote;
};

const toVendorView = (supplier) => ({
  id: supplier.id,
  userId: supplier.user_id,
  name: supplier.name || "",
  code: supplier.identification_number || "",
  identificationNumber: supplier.identification_number || "",
  email: supplier.email || "",
  phone: supplier.phone || "",
  address: supplier.address || "",
  supplierType: supplier.supplier_type || "general",
  supplier_type: supplier.supplier_type || "general",
  notes: supplier.notes || "",
  createdAt: supplier.created_at,
  created_at: supplier.created_at,
  raw: supplier,
});

const toSupplierRow = (data, userId) => ({
  ...(userId ? { user_id: userId } : {}),
  name: data.name?.trim() || "",
  identification_number:
    data.code?.trim() || data.identification_number?.trim() || null,
  email: data.email?.trim() || null,
  phone: data.phone?.trim() || null,
  address: data.address?.trim() || null,
  supplier_type: data.supplierType || data.supplier_type || "general",
  notes: data.notes?.trim() || null,
});

const normalizeSaleStatus = (status) => {
  if (["paid", "unpaid", "refunded", "cancelled"].includes(status)) return status;
  return normalizePaymentStatus(status) === "paid" ? "paid" : "unpaid";
};

const toSaleItemView = (item, product = null) => {
  const quantity = parseNumber(item.quantity ?? item.qty, 0);
  const unitPrice = parseNumber(item.unit_price ?? item.unitPrice ?? item.price, 0);
  const description = item.description || product?.name || item.product || item.item || "";

  return {
    id: item.id,
    saleId: item.sale_id,
    sale_id: item.sale_id,
    productId: item.product_id,
    product_id: item.product_id,
    description,
    product: description,
    item: description,
    qty: quantity,
    quantity,
    price: unitPrice,
    unitPrice,
    unit_price: unitPrice,
    total: parseNumber(item.total, quantity * unitPrice),
    createdAt: item.created_at,
    created_at: item.created_at,
  };
};

const toSaleView = (sale, items = [], client = null, invoice = null, productsById = {}) => {
  const status = normalizeSaleStatus(sale.status || sale.paymentStatus);
  const mappedItems = items.map((item) => toSaleItemView(item, productsById[item.product_id]));
  const clientName = client?.name || sale.client || "";
  const invoiceNumber = invoice?.invoice_number || sale.invoiceNumber || "";

  return {
    id: sale.id,
    userId: sale.user_id,
    user_id: sale.user_id,
    clientId: sale.client_id,
    client_id: sale.client_id,
    client: clientName,
    invoiceId: sale.invoice_id,
    invoice_id: sale.invoice_id,
    invoiceNumber,
    invoice_number: invoiceNumber,
    invoiceDueDate: invoice?.due_date || sale.invoiceDueDate || null,
    invoiceStatus: invoice?.status || sale.invoiceStatus || null,
    saleNumber: sale.sale_number || `SAL-${String(sale.id || "").slice(-8).toUpperCase()}`,
    sale_number: sale.sale_number || "",
    date: sale.sale_date,
    saleDate: sale.sale_date,
    sale_date: sale.sale_date,
    status,
    paymentStatus: status === "paid" ? "paid" : "payable",
    paymentMethod: sale.payment_method || "",
    payment_method: sale.payment_method || "",
    subtotal: parseNumber(sale.subtotal, 0),
    discountAmount: parseNumber(sale.discount_amount, 0),
    discount_amount: parseNumber(sale.discount_amount, 0),
    taxAmount: parseNumber(sale.tax_amount, 0),
    tax_amount: parseNumber(sale.tax_amount, 0),
    totalAmount: parseNumber(sale.total_amount, 0),
    total_amount: parseNumber(sale.total_amount, 0),
    amount: parseNumber(sale.total_amount, 0),
    notes: sale.notes || "",
    comment: sale.notes || "",
    source: sale.invoice_id ? "invoice" : "sale",
    items: mappedItems,
    createdAt: sale.created_at,
    created_at: sale.created_at,
    updatedAt: sale.updated_at,
    updated_at: sale.updated_at,
    raw: sale,
  };
};

const toSaleRow = (data, userId, fallbackSaleNumber) => {
  const items = data.items || [];
  const subtotal = parseNumber(
    data.subtotal ?? data.total ?? data.amount,
    items.reduce((sum, item) => sum + parseNumber(item.qty ?? item.quantity, 0) * parseNumber(item.price ?? item.unitPrice ?? item.unit_price, 0), 0),
  );
  const discountAmount = parseNumber(data.discountAmount ?? data.discount_amount, 0);
  const taxAmount = parseNumber(data.taxAmount ?? data.tax_amount, 0);
  const totalAmount = parseNumber(data.totalAmount ?? data.total_amount ?? data.amount, subtotal - discountAmount + taxAmount);

  const clientId = data.clientId || data.client_id || null;

  return {
    ...(userId ? { user_id: userId } : {}),
    client_id: clientId,
    invoice_id: data.invoiceId || data.invoice_id || null,
    sale_number: data.saleNumber || data.sale_number || fallbackSaleNumber,
    sale_date: data.saleDate || data.sale_date || data.date || new Date().toISOString().slice(0, 10),
    status: normalizeSaleStatus(data.status || data.paymentStatus),
    payment_method: data.paymentMethod || data.payment_method || null,
    subtotal,
    discount_amount: discountAmount,
    tax_amount: taxAmount,
    total_amount: totalAmount,
    notes: data.notes ?? data.comment ?? "",
  };
};

const toSaleItemRow = (saleId, item) => {
  const quantity = parseNumber(item.quantity ?? item.qty, 0);
  const unitPrice = parseNumber(item.unitPrice ?? item.unit_price ?? item.price, 0);

  return {
    sale_id: saleId,
    product_id: item.productId || item.product_id || null,
    description: item.description || item.product || item.name || item.item || "",
    quantity,
    unit_price: unitPrice,
    total: parseNumber(item.total, quantity * unitPrice),
  };
};

const purchaseStatusToPaymentStatus = (status) => {
  if (status === "completed" || status === "paid") return "paid";
  return "payable";
};

const paymentStatusToPurchaseStatus = (status) => {
  const normalized = normalizePaymentStatus(status);
  return normalized === "paid" ? "paid" : "unpaid";
};

const purchaseStatusToExpensePaymentStatus = (status) => {
  if (status === "completed" || status === "paid") return "paid";
  if (status === "cancelled") return "cancelled";
  return "unpaid";
};

const getItemAdditionalCostsTotal = (item = {}) => {
  if (Array.isArray(item.additionalCosts) && item.additionalCosts.length > 0) {
    return item.additionalCosts.reduce((sum, cost) => sum + parseNumber(cost?.amount, 0), 0);
  }
  return parseNumber(
    item.additionalCostsTotal ??
      item.allocatedAdditionalCost ??
      item.allocated_additional_cost,
    0,
  );
};

const toPurchaseView = (purchase, items = [], suppliersById = {}, productsById = {}) => {
  const supplier = suppliersById[purchase.supplier_id];
  const mappedItems = items.map((item) => {
    const product = productsById[item.product_id];
    const quantity = parseNumber(item.quantity, 0);
    const unitCost = parseNumber(item.unit_cost, 0);
    const allocatedAdditionalCost = parseNumber(item.allocated_additional_cost, 0);
    const landedUnitCost = parseNumber(item.landed_unit_cost, unitCost);
    const baseAmount = quantity * unitCost;
    const total = parseNumber(item.total, baseAmount + allocatedAdditionalCost);

    return {
      id: item.id,
      purchaseItemId: item.id,
      purchase_id: item.purchase_id,
      productId: item.product_id,
      product_id: item.product_id,
      item: product?.name || "",
      product: product?.name || "",
      qty: quantity,
      quantity,
      price: unitCost,
      unitCost,
      unit_cost: unitCost,
      landedUnitCost,
      landed_unit_cost: landedUnitCost,
      allocatedAdditionalCost,
      allocated_additional_cost: allocatedAdditionalCost,
      costPrice: landedUnitCost,
      baseAmount,
      total,
      amount: total,
      additionalCosts: allocatedAdditionalCost > 0
        ? [{ id: `${item.id}-allocated-cost`, label: "დამატებითი ხარჯი", amount: allocatedAdditionalCost }]
        : [],
      additionalCostsTotal: allocatedAdditionalCost,
      createdAt: item.created_at,
      created_at: item.created_at,
    };
  });

  const amount = parseNumber(
    purchase.total_amount,
    mappedItems.reduce((sum, item) => sum + parseNumber(item.total), 0),
  );

  return {
    id: purchase.id,
    userId: purchase.user_id,
    user_id: purchase.user_id,
    supplierId: purchase.supplier_id,
    supplier_id: purchase.supplier_id,
    vendor: supplier?.name || "",
    supplier: supplier?.name || "",
    purchaseNumber: purchase.purchase_number || `PUR-${String(purchase.id || "").slice(-8).toUpperCase()}`,
    purchase_number: purchase.purchase_number || "",
    date: purchase.purchase_date,
    purchaseDate: purchase.purchase_date,
    purchase_date: purchase.purchase_date,
    status: purchase.status || "paid",
    paymentStatus: purchaseStatusToPaymentStatus(purchase.status),
    additionalCostAmount: parseNumber(purchase.additional_cost_amount, 0),
    additional_cost_amount: parseNumber(purchase.additional_cost_amount, 0),
    amount,
    totalAmount: amount,
    total_amount: amount,
    comment: purchase.notes || "",
    note: purchase.notes || "",
    items: mappedItems,
    createdAt: purchase.created_at,
    created_at: purchase.created_at,
    raw: purchase,
  };
};

const toStockMovementView = (movement, productsById = {}) => {
  const product = productsById[movement.product_id];
  return {
    id: movement.id,
    userId: movement.user_id,
    user_id: movement.user_id,
    type: movement.movement_type,
    movementType: movement.movement_type,
    movement_type: movement.movement_type,
    productId: movement.product_id,
    product_id: movement.product_id,
    productName: product?.name || "",
    purchaseId: movement.purchase_id,
    purchase_id: movement.purchase_id,
    saleId: movement.sale_id,
    sale_id: movement.sale_id,
    invoiceId: movement.invoice_id,
    invoice_id: movement.invoice_id,
    refId: movement.purchase_id || movement.sale_id || movement.invoice_id || null,
    refType: movement.purchase_id ? "purchase" : movement.sale_id ? "sale" : movement.invoice_id ? "invoice" : null,
    date: movement.movement_date,
    movementDate: movement.movement_date,
    movement_date: movement.movement_date,
    qty: parseNumber(movement.quantity, 0),
    quantity: parseNumber(movement.quantity, 0),
    unitCost: parseNumber(movement.unit_cost, 0),
    unit_cost: parseNumber(movement.unit_cost, 0),
    unitPrice: parseNumber(movement.unit_price, 0),
    unit_price: parseNumber(movement.unit_price, 0),
    note: movement.note || "",
    createdAt: movement.created_at,
    created_at: movement.created_at,
  };
};

const toPurchaseRow = (data, userId, supplierId, fallbackPurchaseNumber) => ({
  user_id: userId,
  supplier_id: supplierId || null,
  purchase_number: data.purchaseNumber || data.purchase_number || fallbackPurchaseNumber,
  purchase_date: data.purchaseDate || data.purchase_date || data.date || new Date().toISOString().slice(0, 10),
  total_amount: parseNumber(data.totalAmount ?? data.total_amount ?? data.amount, 0),
  additional_cost_amount: parseNumber(data.additionalCostAmount ?? data.additional_cost_amount ?? data.additionalCost, 0),
  status: data.paymentStatus !== undefined
    ? paymentStatusToPurchaseStatus(data.paymentStatus)
    : data.status || paymentStatusToPurchaseStatus(data.paymentStatus),
  notes: data.notes ?? data.note ?? data.comment ?? null,
});

// ─── localStorage ────────────────────────────────────────────────────────────

// ─── WAC (Weighted Average Cost) ────────────────────────────────────────────
//
// ყოველი შემოსვლის დროს:
//   newAvgCost = (oldQty * oldCost + incomingQty * incomingCost) / (oldQty + incomingQty)
//
// გასვლის დროს costPrice იგივე რჩება (WAC მეთოდი).

const applyWAC = (product, incomingQty, incomingUnitCost) => {
  const oldQty = parseNumber(product.qty, 0);
  const oldCost = parseNumber(product.costPrice, 0);
  const oldTotalValue = oldQty * oldCost;

  const incomingValue = incomingQty * incomingUnitCost;
  const newQty = oldQty + incomingQty;
  const newTotalValue = oldTotalValue + incomingValue;
  const newCostPrice = newQty > 0 ? newTotalValue / newQty : incomingUnitCost;

  return {
    qty: newQty,
    totalValue: newTotalValue,
    costPrice: parseFloat(newCostPrice.toFixed(6)),
  };
};

// ─── Stock movement ──────────────────────────────────────────────────────────
//
// Movement ტიპები:
//   "purchase"   — შესყიდვა (qty↑, WAC განახლება)
//   "sale"       — გაყიდვა  (qty↓, costPrice იგივე)
//   "adjustment" — ხელით კორექცია qty-ს (inventory გვერდიდან)
//   "correction" — costPrice-ს ხელით კორექცია (audit-ისთვის)

const buildMovement = ({ type, productId, productName, qty, unitCost, note, refId, refType, date }) => ({
  id: generateId(),
  type,           // "purchase" | "sale" | "adjustment" | "correction"
  productId,
  productName,
  qty,            // + შემოსვლა, − გასვლა
  unitCost,       // ერთეულის ფასი ამ მოვლენაში
  note: note || "",
  refId: refId || null,       // purchase.id / sale.id
  refType: refType || null,   // "purchase" | "sale"
  date: date || new Date().toISOString().split("T")[0], // ოპერაციის თარიღი
  createdAt: new Date().toISOString(),                   // ჩანაწერის თარიღი
});

// ─── Inventory recalculation (სრული, ქრონოლოგიური) ─────────────────────────

const recalculateInventory = (vendorsList, purchasesList, salesList, baseInventory = [], movementsList = []) => {
  // საბაზო ინვენტარი — qty=0, costPrice=0 ყველა პროდუქტისთვის
  let inv = baseInventory.map((p) => ({
    ...p,
    qty: 0,
    totalValue: 0,
    totalSoldValue: 0,
    costPrice: parseNumber(p.basePrice ?? p.price, 0),
  }));

  // purchase-/sale-დან დაგენერირებული movements-ები გამოვრიცხოთ (refType set)
  // — მხოლოდ ხელით adjustment/correction-ები გვჭირდება
  const manualMovements = movementsList.filter((m) =>
    m.type === "adjustment" || m.type === "correction"
  );

  const transactions = [
    ...purchasesList.map((p) => ({ ...p, _type: "purchase", _date: new Date(p.date) })),
    ...salesList.map((s) => ({ ...s, _type: "sale", _date: new Date(s.date) })),
    ...manualMovements.map((m) => ({ ...m, _type: m.type, _date: new Date(m.date || m.createdAt) })),
  ].sort((a, b) => (a._date - b._date));

  transactions.forEach((tx) => {
    // ── ADJUSTMENT / CORRECTION — ცალი movement, არა items-მასივი ──
    if (tx._type === "adjustment" || tx._type === "correction") {
      inv = inv.map((prod) => {
        if (prod.id !== tx.productId) return prod;

        if (tx._type === "correction") {
          // ფასის პირდაპირი კორექცია
          const newCostPrice = parseNumber(tx.unitCost, prod.costPrice);
          return {
            ...prod,
            costPrice: parseFloat(newCostPrice.toFixed(6)),
            totalValue: prod.qty * newCostPrice,
          };
        }

        // adjustment
        const qtySigned = parseNumber(tx.qty, 0);
        if (qtySigned > 0) {
          // შემოსვლა
          const wac = applyWAC(prod, qtySigned, parseNumber(tx.unitCost, prod.costPrice));
          return { ...prod, ...wac };
        } else {
          // ჩამოწერა
          const outQty = Math.abs(qtySigned);
          const costAtOut = parseNumber(tx.unitCost ?? prod.costPrice, 0);
          const outValue = outQty * costAtOut;
          const newQty = Math.max(0, prod.qty - outQty);
          const newTotalValue = Math.max(0, prod.totalValue - outValue);
          const newCostPrice = newQty > 0 ? newTotalValue / newQty : prod.costPrice;
          return {
            ...prod,
            qty: newQty,
            totalValue: newTotalValue,
            costPrice: parseFloat(newCostPrice.toFixed(6)),
          };
        }
      });
      return;
    }

    // ── PURCHASE / SALE — items-მასივი ──
    (tx.items || []).forEach((item) => {
      const name = tx._type === "purchase"
        ? (item.item?.trim() || item.product?.trim())
        : (item.product?.trim() || item.item?.trim());
      if (!name) return;

      inv = inv.map((prod) => {
        if (normalizeText(prod.name) !== normalizeText(name)) return prod;

        if (tx._type === "purchase") {
          // ── WAC გამოთვლა ──
          const itemCostPrice = parseNumber(item.costPrice, 0);
          const baseTotal = parseNumber(item.qty, 0) * parseNumber(item.price, 0);
          const extrasTotal = parseNumber(item.additionalCostsTotal, 0) ||
            (item.additionalCosts || []).reduce((s, c) => s + parseNumber(c?.amount, 0), 0);

          const incomingUnitCost = itemCostPrice > 0
            ? itemCostPrice
            : (item.qty > 0 ? (baseTotal + extrasTotal) / item.qty : parseNumber(item.price, 0));

          const wac = applyWAC(prod, parseNumber(item.qty, 0), incomingUnitCost);
          return {
            ...prod,
            ...wac,
            basePrice: parseNumber(item.price, prod.basePrice),
            hasAdditionalCosts: extrasTotal > 0 || prod.hasAdditionalCosts,
            vendorName: prod.vendorName || item.vendorName || tx.vendor,
          };
        } else {
          // ── sale — WAC costPrice იგივე რჩება ──
          // ⚠️ recalculate-ში ყოველთვის ვიყენებთ მიმდინარე prod.costPrice-ს
          // (ქრონოლოგიური WAC), არა item.costPriceAtSale-ს — რადგან თუ
          // რეტროაქტიული purchase დაემატა, WAC უნდა გადაითვალოს.
          const saleQty = parseNumber(item.qty, 0);
          const costAtSale = parseNumber(prod.costPrice, 0);
          const soldValue = saleQty * costAtSale;

          const newQty = Math.max(0, prod.qty - saleQty);
          const newTotalValue = Math.max(0, prod.totalValue - soldValue);
          const newCostPrice = newQty > 0 ? newTotalValue / newQty : prod.costPrice;

          return {
            ...prod,
            qty: newQty,
            totalValue: newTotalValue,
            costPrice: parseFloat(newCostPrice.toFixed(6)),
            totalSoldValue: (prod.totalSoldValue || 0) + soldValue,
          };
        }
      });
    });
  });

  return inv;
};

// ─── Provider ────────────────────────────────────────────────────────────────

export function FinancialProvider({ children }) {
  const { user, profile } = useAuth();
  const { products: contextProducts = [] } = useInventory();
  const { clients: contextClients = [] } = useClients();

  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [stockMovements, setStockMovements] = useState([]); // ← ახალი

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastSync, setLastSync] = useState(null);
  const lastUserIdRef = useRef(null);
  const [financialLoaded, setFinancialLoaded] = useState(false);
  const productsRef = useRef([]);
  const clientsRef = useRef([]);

  useEffect(() => {
    productsRef.current = contextProducts;
    setInventory((contextProducts || []).map((product) => toInventoryProduct(product.raw || product)));
  }, [contextProducts]);

  useEffect(() => {
    clientsRef.current = contextClients;
  }, [contextClients]);

  // ─── Load ──────────────────────────────────────────────────────────────────

  const loadProducts = useCallback(async () => {
    if (!user?.id) {
      setInventory([]);
      return [];
    }

    try {
      const { data, error: productsError } = await supabase
        .from("products")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (productsError) {
        logSupabaseError("Error loading products for FinancialContext", productsError);
        setInventory([]);
        return [];
      }

      const nextProducts = (data || []).map(toInventoryProduct);
      setInventory(nextProducts);
      return nextProducts;
    } catch (err) {
      logSupabaseError("Unexpected error loading products for FinancialContext", err);
      setInventory([]);
      return [];
    }
  }, [user?.id]);

  const loadVendors = useCallback(async () => {
    if (!user?.id) {
      setVendors([]);
      return [];
    }

    try {
      const { data, error: suppliersError } = await supabase
        .from("suppliers")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (suppliersError) {
        logSupabaseError("Error loading suppliers from Supabase", suppliersError);
        setVendors([]);
        return [];
      }

      const nextVendors = (data || []).map(toVendorView);
      setVendors(nextVendors);
      return nextVendors;
    } catch (err) {
      logSupabaseError("Unexpected error loading suppliers from Supabase", err);
      setVendors([]);
      return [];
    }
  }, [user?.id]);

  const materializeInvoiceSales = useCallback(async () => {
    if (!user?.id) return;

    const { data: invoiceRows, error: invoicesError } = await supabase
      .from("invoices")
      .select(invoiceSelectForSales)
      .eq("user_id", user.id)
      .is("sale_id", null);

    if (invoicesError) throw invoicesError;

    const orphanInvoices = invoiceRows || [];
    if (!orphanInvoices.length) return;

    const invoiceIds = orphanInvoices.map((invoice) => invoice.id);
    const { data: existingSaleRows, error: existingSalesError } = await supabase
      .from("sales")
      .select("id, invoice_id")
      .eq("user_id", user.id)
      .in("invoice_id", invoiceIds);

    if (existingSalesError) throw existingSalesError;

    const existingInvoiceIds = new Set(
      (existingSaleRows || []).map((sale) => String(sale.invoice_id)),
    );
    const invoicesToSync = orphanInvoices.filter(
      (invoice) => !existingInvoiceIds.has(String(invoice.id)),
    );

    if (!invoicesToSync.length) {
      await Promise.all(
        (existingSaleRows || []).map((sale) =>
          supabase
            .from("invoices")
            .update({ sale_id: sale.id })
            .eq("id", sale.invoice_id)
            .eq("user_id", user.id),
        ),
      );
      return;
    }

    const { data: invoiceItemRows, error: invoiceItemsError } = await supabase
      .from("invoice_items")
      .select(invoiceItemSelectForSales)
      .in("invoice_id", invoicesToSync.map((invoice) => invoice.id));

    if (invoiceItemsError) throw invoiceItemsError;

    const itemsByInvoice = (invoiceItemRows || []).reduce((acc, item) => {
      acc[item.invoice_id] = [...(acc[item.invoice_id] || []), item];
      return acc;
    }, {});

    for (const invoice of invoicesToSync) {
      const saleNumber = `SAL-${invoice.invoice_number || String(invoice.id).slice(-8)}`;
      const salePayload = {
        user_id: user.id,
        client_id: invoice.client_id || null,
        invoice_id: invoice.id,
        sale_number: saleNumber,
        sale_date: invoice.issue_date || invoice.created_at?.slice(0, 10) || new Date().toISOString().slice(0, 10),
        status: normalizeSaleStatus(invoice.status || "unpaid"),
        payment_method: null,
        subtotal: parseNumber(invoice.subtotal, 0),
        discount_amount: 0,
        tax_amount: parseNumber(invoice.tax_amount, 0),
        total_amount: parseNumber(invoice.total_amount, 0),
        notes: invoiceSaleNote(invoice.invoice_number, invoice.notes),
      };

      const { data: insertedSale, error: insertSaleError } = await supabase
        .from("sales")
        .insert(salePayload)
        .select(saleSelect)
        .single();

      if (insertSaleError) throw insertSaleError;

      const saleItemRows = (itemsByInvoice[invoice.id] || []).map((item) => ({
        sale_id: insertedSale.id,
        product_id: item.product_id || null,
        description: item.description || "",
        quantity: parseNumber(item.quantity, 0),
        unit_price: parseNumber(item.unit_price, 0),
        total: parseNumber(item.total, parseNumber(item.quantity, 0) * parseNumber(item.unit_price, 0)),
      }));

      if (saleItemRows.length) {
        const { error: insertItemsError } = await supabase
          .from("sale_items")
          .insert(saleItemRows);

        if (insertItemsError) throw insertItemsError;
      }

      const { error: linkInvoiceError } = await supabase
        .from("invoices")
        .update({ sale_id: insertedSale.id })
        .eq("id", invoice.id)
        .eq("user_id", user.id);

      if (linkInvoiceError) throw linkInvoiceError;
    }
  }, [user?.id]);

  const loadSales = useCallback(async (productLookupRows = null, clientLookupRows = null) => {
    if (!user?.id) {
      setSales([]);
      return [];
    }

    try {
      await materializeInvoiceSales();

      const { data: saleRows, error: salesError } = await supabase
        .from("sales")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (salesError) throw salesError;

      const rows = saleRows || [];
      const saleIds = rows.map((sale) => sale.id);
      const clientIds = [...new Set(rows.map((sale) => sale.client_id).filter(Boolean))];
      const invoiceIds = [...new Set(rows.map((sale) => sale.invoice_id).filter(Boolean))];

      const productLookup = Array.isArray(productLookupRows)
        ? { data: productLookupRows.map((product) => ({ id: product.id, name: product.name })), error: null }
        : await supabase.from("products").select("id, name").eq("user_id", user.id);
      const clientLookup = Array.isArray(clientLookupRows)
        ? {
            data: clientLookupRows
              .filter((client) => clientIds.map(String).includes(String(client.id)))
              .map((client) => ({ id: client.id, name: client.name || client.company })),
            error: null,
          }
        : clientIds.length
          ? supabase.from("clients").select("id, name").in("id", clientIds).eq("user_id", user.id)
          : Promise.resolve({ data: [], error: null });

      const [
        { data: itemRows, error: itemsError },
        { data: clientRows, error: clientsError },
        { data: invoiceRows, error: invoicesError },
      ] = await Promise.all([
        saleIds.length
          ? supabase.from("sale_items").select(saleItemSelect).in("sale_id", saleIds)
          : Promise.resolve({ data: [], error: null }),
        clientLookup,
        invoiceIds.length
          ? supabase
              .from("invoices")
              .select("id, invoice_number, due_date, status")
              .in("id", invoiceIds)
              .eq("user_id", user.id)
          : Promise.resolve({ data: [], error: null }),
      ]);
      const { data: productRows, error: productsError } = productLookup;

      if (itemsError) throw itemsError;
      if (clientsError) throw clientsError;
      if (invoicesError) throw invoicesError;
      if (productsError) throw productsError;

      const itemsBySale = (itemRows || []).reduce((acc, item) => {
        acc[item.sale_id] = [...(acc[item.sale_id] || []), item];
        return acc;
      }, {});
      const clientsById = (clientRows || []).reduce((acc, client) => {
        acc[client.id] = client;
        return acc;
      }, {});
      const invoicesById = (invoiceRows || []).reduce((acc, invoice) => {
        acc[invoice.id] = invoice;
        return acc;
      }, {});
      const productsById = (productRows || []).reduce((acc, product) => {
        acc[product.id] = product;
        return acc;
      }, {});

      const mapped = rows.map((sale) =>
        toSaleView(
          sale,
          itemsBySale[sale.id] || [],
          clientsById[sale.client_id],
          invoicesById[sale.invoice_id],
          productsById,
        ),
      );

      setSales(mapped);
      return mapped;
    } catch (err) {
      logSupabaseError("Error loading sales from Supabase", err);
      setSales([]);
      throw toSafeError(err, "გაყიდვების ჩატვირთვა ვერ მოხერხდა");
    }
  }, [materializeInvoiceSales, user?.id]);

  const loadPurchases = useCallback(async (productLookupRows = null) => {
    if (!user?.id) {
      setPurchases([]);
      return [];
    }

    try {
      const { data: purchaseRows, error: purchasesError } = await supabase
        .from("purchases")
        .select(purchaseSelect)
        .eq("user_id", user.id)
        .order("purchase_date", { ascending: false })
        .order("created_at", { ascending: false });

      if (purchasesError) throw purchasesError;

      const rows = purchaseRows || [];
      const purchaseIds = rows.map((purchase) => purchase.id);
      const supplierIds = [...new Set(rows.map((purchase) => purchase.supplier_id).filter(Boolean))];

      const productLookup = Array.isArray(productLookupRows)
        ? { data: productLookupRows.map((product) => ({ id: product.id, name: product.name })), error: null }
        : await supabase.from("products").select("id, name").eq("user_id", user.id);

      const [
        { data: itemRows, error: itemsError },
        { data: supplierRows, error: suppliersError },
      ] = await Promise.all([
        purchaseIds.length
          ? supabase.from("purchase_items").select(purchaseItemSelect).in("purchase_id", purchaseIds)
          : Promise.resolve({ data: [], error: null }),
        supplierIds.length
          ? supabase.from("suppliers").select(supplierSelect).in("id", supplierIds).eq("user_id", user.id)
          : Promise.resolve({ data: [], error: null }),
      ]);
      const { data: productRows, error: productsError } = productLookup;

      if (itemsError) throw itemsError;
      if (suppliersError) throw suppliersError;
      if (productsError) throw productsError;

      const itemsByPurchase = (itemRows || []).reduce((acc, item) => {
        acc[item.purchase_id] = [...(acc[item.purchase_id] || []), item];
        return acc;
      }, {});
      const suppliersById = (supplierRows || []).reduce((acc, supplier) => {
        acc[supplier.id] = toVendorView(supplier);
        return acc;
      }, {});
      const productsById = (productRows || []).reduce((acc, product) => {
        acc[product.id] = product;
        return acc;
      }, {});

      const mapped = rows.map((purchase) =>
        toPurchaseView(
          purchase,
          itemsByPurchase[purchase.id] || [],
          suppliersById,
          productsById,
        ),
      );

      setPurchases(mapped);
      return mapped;
    } catch (err) {
      logSupabaseError("Error loading purchases from Supabase", err);
      setPurchases([]);
      throw toSafeError(err, "შესყიდვების ჩატვირთვა ვერ მოხერხდა");
    }
  }, [user?.id]);

  const loadStockMovements = useCallback(async (productLookupRows = null) => {
    if (!user?.id) {
      setStockMovements([]);
      return [];
    }

    try {
      const productLookup = Array.isArray(productLookupRows)
        ? { data: productLookupRows.map((product) => ({ id: product.id, name: product.name })), error: null }
        : await supabase.from("products").select("id, name").eq("user_id", user.id);

      const { data: movementRows, error: movementsError } = await supabase
        .from("stock_movements")
        .select(stockMovementSelect)
        .eq("user_id", user.id)
        .order("movement_date", { ascending: false })
        .order("created_at", { ascending: false });
      const { data: productRows, error: productsError } = productLookup;

      if (movementsError) throw movementsError;
      if (productsError) throw productsError;

      const productsById = (productRows || []).reduce((acc, product) => {
        acc[product.id] = product;
        return acc;
      }, {});
      const mapped = (movementRows || []).map((movement) =>
        toStockMovementView(movement, productsById),
      );

    setStockMovements(mapped);
      return mapped;
    } catch (err) {
      logSupabaseError("Error loading stock movements from Supabase", err);
      setStockMovements([]);
      throw toSafeError(err, "მარაგის მოძრაობების ჩატვირთვა ვერ მოხერხდა");
    }
  }, [user?.id]);

  const loadFinancialData = useCallback(async ({ force = false } = {}) => {
    if (!user?.id) {
      setSales([]); setPurchases([]); setVendors([]);
      setInventory([]); setStockMovements([]);
      setLoading(false);
      lastUserIdRef.current = null;
      setFinancialLoaded(false);
      return;
    }

    if (!force && financialLoaded && lastUserIdRef.current === user.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const loadedProducts = (productsRef.current || []).map((product) => toInventoryProduct(product.raw || product));
      setInventory(loadedProducts);
      await Promise.all([
        loadSales(loadedProducts, clientsRef.current),
        loadVendors(),
        loadPurchases(loadedProducts),
        loadStockMovements(loadedProducts),
      ]);
      /*
      if (data) {
        setPurchases((data.purchases || []).map((purchase) => ({
          ...purchase,
          paymentStatus: normalizePaymentStatus(purchase.paymentStatus),
        })));
        setStockMovements(data.stockMovements || []); // ← ახალი
      } else {
        saveToStorage(user.email, {
          purchases: [],
          stockMovements: [],
        });
      }
      */
      setError(null);
      lastUserIdRef.current = user.id;
      setFinancialLoaded(true);
    } catch (e) {
      console.error("Error loading data:", {
        message: e?.message,
        details: e?.details,
        hint: e?.hint,
        code: e?.code,
        error: e,
      });
      setError(getErrorMessage(e, "მონაცემების ჩატვირთვა ვერ მოხერხდა"));
    } finally {
      setLoading(false);
      setLastSync(new Date().toISOString());
    }
  }, [financialLoaded, loadPurchases, loadSales, loadStockMovements, loadVendors, user?.id]);

  useEffect(() => {
    if (!user?.id) {
      loadFinancialData();
      return;
    }
    if (financialLoaded) return;
    loadFinancialData();
  }, [financialLoaded, loadFinancialData, user?.id]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handlePurchasesRefresh = () => {
      loadPurchases().catch((err) => {
        logSupabaseError("Failed to refresh purchases after external status update", err);
      });
    };
    window.addEventListener("purchases:refresh", handlePurchasesRefresh);
    return () => window.removeEventListener("purchases:refresh", handlePurchasesRefresh);
  }, [loadPurchases]);

  // ─── Persist ───────────────────────────────────────────────────────────────

  const persistData = useCallback((s, p, _v, _inv, movements) => {
    if (!user?.id) return false;
    setLastSync(new Date().toISOString());
    return true;
  }, [user?.id]);

  // ─── Helpers ───────────────────────────────────────────────────────────────

  const findProductByName = useCallback((name) => {
    if (!name) return null;
    const norm = normalizeText(name);
    return inventory.find((p) => normalizeText(p.name) === norm) || null;
  }, [inventory]);

  // ─── Stock Movements API ───────────────────────────────────────────────────

  /**
   * addStockMovement — მარაგის ნებისმიერი ცვლილება
   *
   * @param {object} params
   * @param {"purchase"|"sale"|"adjustment"|"correction"} params.type
   * @param {string}  params.productId
   * @param {string}  params.productName
   * @param {number}  params.qty        — დადებითი=შემოსვლა, უარყოფითი=გასვლა
   * @param {number}  params.unitCost   — ერთეულის ფასი
   * @param {string}  [params.note]     — კომენტარი
   * @param {string}  [params.refId]    — purchase/sale-ის id
   * @param {string}  [params.refType]
   */
  const addStockMovement = useCallback(async (params) => {
    if (!user?.id) return null;

    const product = inventory.find((p) => p.id === params.productId);
    if (!product) return null;

    const movement = buildMovement(params);
    const updatedMovements = [...stockMovements, movement];

    let updatedProduct;

    if (params.type === "purchase" || (params.type === "adjustment" && params.qty > 0)) {
      // ── WAC განახლება ──
      const wac = applyWAC(product, Math.abs(params.qty), parseNumber(params.unitCost, product.costPrice));
      updatedProduct = { ...product, ...wac, updatedAt: new Date().toISOString() };
    } else if (params.type === "sale" || (params.type === "adjustment" && params.qty < 0)) {
      // ── გასვლა ──
      const outQty = Math.abs(params.qty);
      const costAtSale = parseNumber(params.unitCost ?? product.costPrice, 0);
      const soldValue = outQty * costAtSale;
      const newQty = Math.max(0, product.qty - outQty);
      const newTotalValue = Math.max(0, product.totalValue - soldValue);
      const newCostPrice = newQty > 0 ? newTotalValue / newQty : product.costPrice;
      updatedProduct = {
        ...product,
        qty: newQty,
        totalValue: newTotalValue,
        costPrice: parseFloat(newCostPrice.toFixed(6)),
        totalSoldValue: (product.totalSoldValue || 0) + soldValue,
        updatedAt: new Date().toISOString(),
      };
    } else if (params.type === "correction") {
      // ── costPrice-ს პირდაპირი კორექცია (audit trail-ით) ──
      const newCostPrice = parseNumber(params.unitCost, product.costPrice);
      updatedProduct = {
        ...product,
        costPrice: parseFloat(newCostPrice.toFixed(6)),
        totalValue: product.qty * newCostPrice,
        updatedAt: new Date().toISOString(),
      };
    }

    const updatedInventory = inventory.map((p) =>
      p.id === params.productId ? updatedProduct : p
    );

    // ✅ რეტროაქტიული ოპერაციისთვის — სრული recalculate ქრონოლოგიურად
    const finalInventory = recalculateInventory(
      vendors,
      purchases,
      sales,
      updatedInventory,
      updatedMovements
    );

    const finalProduct = finalInventory.find((p) => p.id === updatedProduct.id);

    const { error: updateError } = await supabase
      .from("products")
      .update(toProductRow(finalProduct || updatedProduct))
      .eq("id", updatedProduct.id)
      .eq("user_id", user.id);

    if (updateError) {
      logSupabaseError("Failed to update product stock in Supabase", updateError);
      const safeError = toSafeError(updateError, "მარაგის განახლება ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    const { error: movementError } = await supabase.from("stock_movements").insert({
      id: movement.id,
      user_id: user.id,
      product_id: movement.productId,
      purchase_id: movement.refType === "purchase" ? movement.refId : null,
      sale_id: movement.refType === "sale" ? movement.refId : null,
      invoice_id: movement.refType === "invoice" ? movement.refId : null,
      movement_type: movement.type,
      movement_date: movement.date || new Date().toISOString().split("T")[0],
      quantity: movement.qty,
      unit_cost: movement.unitCost || null,
      unit_price: movement.unitPrice || null,
      note: movement.note || null,
      created_at: movement.createdAt,
    });

    if (movementError) {
      logSupabaseError("Failed to insert stock movement in Supabase", movementError);
      const safeError = toSafeError(movementError, "მარაგის მოძრაობის შენახვა ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    setStockMovements(updatedMovements);
    await loadProducts();
    return movement;
  }, [user?.id, inventory, stockMovements, sales, purchases, vendors, loadProducts]);

  /**
   * getMovementsForProduct — კონკრეტული პროდუქტის ისტორია
   */
  const getMovementsForProduct = useCallback((productId) => {
    return stockMovements
      .filter((m) => String(m.productId || m.product_id) === String(productId))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [stockMovements]);

  const reconcileProductStockFromMovements = useCallback(async (productId) => {
    if (!user?.id || !productId) return null;

    const [{ data: purchaseRows, error: purchasesError }, { data: saleRows, error: salesError }] =
      await Promise.all([
        supabase
          .from("purchases")
          .select("id, status")
          .eq("user_id", user.id),
        supabase
          .from("sales")
          .select("id, status")
          .eq("user_id", user.id),
      ]);

    if (purchasesError) {
      logSupabaseError("Failed to load purchases for stock reconciliation", purchasesError);
      throw toSafeError(purchasesError, "შესყიდვების ჩატვირთვა ვერ მოხერხდა");
    }
    if (salesError) {
      logSupabaseError("Failed to load sales for stock reconciliation", salesError);
      throw toSafeError(salesError, "გაყიდვების ჩატვირთვა ვერ მოხერხდა");
    }

    const activePurchaseIds = (purchaseRows || [])
      .filter((purchase) => purchase.status !== "cancelled")
      .map((purchase) => purchase.id);
    const activeSaleIds = (saleRows || [])
      .filter((sale) => sale.status !== "cancelled")
      .map((sale) => sale.id);

    const [{ data: purchaseItemRows, error: purchaseItemsError }, { data: saleItemRows, error: saleItemsError }, { data: adjustmentRows, error: adjustmentsError }] =
      await Promise.all([
        activePurchaseIds.length
          ? supabase
              .from("purchase_items")
              .select("purchase_id, product_id, quantity")
              .eq("product_id", productId)
              .in("purchase_id", activePurchaseIds)
          : Promise.resolve({ data: [], error: null }),
        activeSaleIds.length
          ? supabase
              .from("sale_items")
              .select("sale_id, product_id, quantity")
              .eq("product_id", productId)
              .in("sale_id", activeSaleIds)
          : Promise.resolve({ data: [], error: null }),
        supabase
          .from("stock_movements")
          .select("product_id, quantity, movement_type")
          .eq("user_id", user.id)
          .eq("product_id", productId)
          .in("movement_type", ["adjustment"]),
      ]);

    if (purchaseItemsError) {
      logSupabaseError("Failed to load purchase items for stock reconciliation", purchaseItemsError);
      throw toSafeError(purchaseItemsError, "შესყიდვის პოზიციების ჩატვირთვა ვერ მოხერხდა");
    }
    if (saleItemsError) {
      logSupabaseError("Failed to load sale items for stock reconciliation", saleItemsError);
      throw toSafeError(saleItemsError, "გაყიდვის პოზიციების ჩატვირთვა ვერ მოხერხდა");
    }
    if (adjustmentsError) {
      logSupabaseError("Failed to load stock adjustments for reconciliation", adjustmentsError);
      throw toSafeError(adjustmentsError, "მარაგის კორექციების ჩატვირთვა ვერ მოხერხდა");
    }

    const purchasedQty = (purchaseItemRows || []).reduce(
      (sum, item) => sum + parseNumber(item.quantity, 0),
      0,
    );
    const soldQty = (saleItemRows || []).reduce(
      (sum, item) => sum + parseNumber(item.quantity, 0),
      0,
    );
    const adjustmentQty = 0;
    const nextStock = purchasedQty - soldQty + adjustmentQty;

    const { data: productRow, error: productError } = await supabase
      .from("products")
      .select("id, stock_quantity")
      .eq("id", productId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (productError) {
      logSupabaseError("Failed to load product for stock reconciliation", productError);
      throw toSafeError(productError, "პროდუქტის მარაგის მიღება ვერ მოხერხდა");
    }
    if (!productRow) throw new Error("პროდუქტი ვერ მოიძებნა");

    const beforeStock = parseNumber(productRow.stock_quantity, 0);
    const { error: updateError } = await supabase
      .from("products")
      .update({ stock_quantity: nextStock })
      .eq("id", productId)
      .eq("user_id", user.id);

    if (updateError) {
      logSupabaseError("Failed to reconcile product stock", updateError);
      throw toSafeError(updateError, "პროდუქტის მარაგის გასწორება ვერ მოხერხდა");
    }

    await loadProducts();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("inventory:refresh"));
    }

    return { beforeStock, afterStock: nextStock };
  }, [loadProducts, user?.id]);

  /**
   * getMovementStats — სტატისტიკა პროდუქტისთვის
   */
  const getMovementStats = useCallback((productId) => {
    const movements = stockMovements.filter((m) => m.productId === productId);
    const totalIn = movements
      .filter((m) => m.qty > 0)
      .reduce((s, m) => s + m.qty, 0);
    const totalOut = movements
      .filter((m) => m.qty < 0)
      .reduce((s, m) => s + Math.abs(m.qty), 0);
    const lastMovement = movements.sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    )[0] || null;
    return { totalIn, totalOut, count: movements.length, lastMovement };
  }, [stockMovements]);

  // ─── Sales ─────────────────────────────────────────────────────────────────

  const addSale = useCallback((data) => {
    if (!user?.email) return null;

    const itemsWithCost = (data.items || []).map((item) => {
      const product = findProductByName(item.product);
      return {
        ...item,
        product: item.product?.trim(),
        costPriceAtSale: product?.costPrice ?? parseNumber(item.price, 0),
      };
    });

    const newSale = {
      id: generateId(),
      ...data,
      paymentStatus: normalizePaymentStatus(data.paymentStatus),
      items: itemsWithCost,
      createdAt: new Date().toISOString(),
    };
    const updatedSales = [...sales, newSale];

    // movements sale-ის ყოველი item-ისთვის
    const newMovements = itemsWithCost.map((item) => {
      const product = findProductByName(item.product);
      if (!product) return null;
      return buildMovement({
        type: "sale",
        productId: product.id,
        productName: product.name,
        qty: -parseNumber(item.qty, 0),
        unitCost: item.costPriceAtSale,
        refId: newSale.id,
        refType: "sale",
        date: newSale.date,
        note: `გაყიდვა: ${newSale.id.slice(0, 8)}`,
      });
    }).filter(Boolean);

    const updatedMovements = [...stockMovements, ...newMovements];
    let updatedInv = recalculateInventory(vendors, purchases, updatedSales, inventory, updatedMovements);

    // ✅ lastSalePrice — ბოლო გაყიდვის ფასის დამახსოვრება
    updatedInv = updatedInv.map((prod) => {
      const soldItem = itemsWithCost.find(
        (i) => i.product?.trim().toLowerCase() === prod.name?.trim().toLowerCase()
      );
      if (!soldItem) return prod;
      return { ...prod, lastSalePrice: parseNumber(soldItem.price, prod.lastSalePrice) };
    });

    if (persistData(updatedSales, purchases, vendors, updatedInv, updatedMovements)) {
      setSales(updatedSales);
      setInventory(updatedInv);
      setStockMovements(updatedMovements);
      return newSale;
    }
    return null;
  }, [user?.email, sales, purchases, vendors, inventory, stockMovements, persistData, findProductByName]);

  const updateSale = useCallback((id, updatedData) => {
    if (!user?.email) return false;
    let updatedSale = null;
    const updatedSales = sales.map((s) => {
      if (s.id !== id) return s;
      const itemsWithCost = (updatedData.items || s.items || []).map((item) => {
        const product = findProductByName(item.product);
        const original = s.items?.find((i) => normalizeText(i.product) === normalizeText(item.product));
        return {
          ...item,
          product: item.product?.trim(),
          costPriceAtSale: original?.costPriceAtSale ?? product?.costPrice ?? parseNumber(item.price, 0),
        };
      });
      updatedSale = {
        ...s,
        ...updatedData,
        paymentStatus: normalizePaymentStatus(updatedData.paymentStatus ?? s.paymentStatus),
        items: itemsWithCost,
        updatedAt: new Date().toISOString(),
      };
      return updatedSale;
    });
    const rebuiltMovements = (updatedSale?.items || []).map((item) => {
      const product = findProductByName(item.product);
      if (!product) return null;
      return buildMovement({
        type: "sale",
        productId: product.id,
        productName: product.name,
        qty: -parseNumber(item.qty, 0),
        unitCost: item.costPriceAtSale,
        refId: id,
        refType: "sale",
        date: updatedSale.date,
        note: `გაყიდვა: ${String(id).slice(0, 8)}`,
      });
    }).filter(Boolean);
    const updatedMovements = [
      ...stockMovements.filter((m) => m.refId !== id),
      ...rebuiltMovements,
    ];
    let updatedInv = recalculateInventory(vendors, purchases, updatedSales, inventory, updatedMovements);

    // ✅ lastSalePrice განახლება რედაქტირებისასაც
    const editedItems = updatedData.items || [];
    updatedInv = updatedInv.map((prod) => {
      const soldItem = editedItems.find(
        (i) => i.product?.trim().toLowerCase() === prod.name?.trim().toLowerCase()
      );
      if (!soldItem) return prod;
      return { ...prod, lastSalePrice: parseNumber(soldItem.price, prod.lastSalePrice) };
    });

    if (persistData(updatedSales, purchases, vendors, updatedInv, updatedMovements)) {
      setSales(updatedSales);
      setInventory(updatedInv);
      setStockMovements(updatedMovements);
      return true;
    }
    return false;
  }, [user?.email, sales, purchases, vendors, inventory, stockMovements, persistData, findProductByName]);

  const deleteSale = useCallback((id) => {
    if (!user?.email) return false;
    const updatedSales = sales.filter((s) => s.id !== id);
    const updatedMovements = stockMovements.filter((m) => m.refId !== id);
    const updatedInv = recalculateInventory(vendors, purchases, updatedSales, inventory, updatedMovements);
    if (persistData(updatedSales, purchases, vendors, updatedInv, updatedMovements)) {
      setSales(updatedSales); setInventory(updatedInv); setStockMovements(updatedMovements);
      return true;
    }
    return false;
  }, [user?.email, sales, purchases, vendors, inventory, stockMovements, persistData]);

  const emitInventoryRefreshForSales = useCallback(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("inventory:refresh"));
    }
  }, []);

  const adjustProductStockForSales = useCallback(async (productId, delta, actionType, sourceId) => {
    if (!user?.id || !productId) return null;
    const numericDelta = parseNumber(delta, 0);
    if (numericDelta === 0) return null;

    const { data: productRow, error: fetchError } = await supabase
      .from("products")
      .select("id, stock_quantity")
      .eq("id", productId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (fetchError) {
      logSupabaseError("Failed to fetch product stock before sale adjustment", fetchError);
      throw toSafeError(fetchError, "პროდუქტის მარაგის მიღება ვერ მოხერხდა");
    }
    if (!productRow) throw new Error("პროდუქტი ვერ მოიძებნა");

    const beforeStock = parseNumber(productRow.stock_quantity, 0);
    const afterStock = beforeStock + numericDelta;
    const { error: updateError } = await supabase
      .from("products")
      .update({ stock_quantity: afterStock })
      .eq("id", productId)
      .eq("user_id", user.id);
    if (updateError) {
      logSupabaseError("Failed to update product stock for sale", updateError);
      throw toSafeError(updateError, "პროდუქტის მარაგის განახლება ვერ მოხერხდა");
    }
    return { beforeStock, delta: numericDelta, afterStock };
  }, [user?.id]);

  const applyStockDeltasForSales = useCallback(async (items = [], sign = 1, actionType = "sale_stock", sourceId = null) => {
    const deltas = new Map();
    (items || []).forEach((item) => {
      const productId = item.productId || item.product_id;
      if (!productId) return;
      const quantity = parseNumber(item.quantity ?? item.qty, 0);
      if (!quantity) return;
      const key = String(productId);
      deltas.set(key, {
        productId,
        delta: parseNumber(deltas.get(key)?.delta, 0) + sign * quantity,
      });
    });

    for (const { productId, delta } of deltas.values()) {
      await adjustProductStockForSales(productId, delta, actionType, sourceId);
    }
  }, [adjustProductStockForSales]);

  const mapSaleItemRowsForStockForSales = useCallback((rows = []) => (
    (rows || []).map((item) => ({
      productId: item.product_id,
      product_id: item.product_id,
      quantity: parseNumber(item.quantity, 0),
      qty: parseNumber(item.quantity, 0),
      unitPrice: parseNumber(item.unit_price, 0),
      unit_price: parseNumber(item.unit_price, 0),
    }))
  ), []);

  const buildSaleMovementRowsForSales = useCallback((saleId, items = [], saleDate, movementType = "sale", invoiceId = null, note = "") => (
    (items || [])
      .filter((item) => item.productId || item.product_id)
      .map((item) => ({
        user_id: user.id,
        product_id: item.productId || item.product_id,
        purchase_id: null,
        sale_id: saleId,
        invoice_id: invoiceId || null,
        movement_type: movementType,
        movement_date: saleDate || new Date().toISOString().slice(0, 10),
        quantity: -Math.abs(parseNumber(item.quantity ?? item.qty, 0)),
        unit_cost: null,
        unit_price: parseNumber(item.unitPrice ?? item.unit_price ?? item.price, 0),
        note,
      }))
  ), [user?.id]);

  const syncProductLastPrices = useCallback(async (items = [], priceColumn) => {
    if (!user?.id || !["purchase_price", "sale_price"].includes(priceColumn)) return;

    const latestPrices = new Map();
    (items || []).forEach((item) => {
      const productId = item.productId || item.product_id;
      if (!productId) return;

      const price = priceColumn === "purchase_price"
        ? parseNumber(item.unitCost ?? item.unit_cost ?? item.price, 0)
        : parseNumber(item.unitPrice ?? item.unit_price ?? item.price, 0);
      if (price <= 0) return;

      latestPrices.set(String(productId), { productId, price });
    });

    await Promise.all([...latestPrices.values()].map(async ({ productId, price }) => {
      const { error: updateError } = await supabase
        .from("products")
        .update({ [priceColumn]: price })
        .eq("id", productId)
        .eq("user_id", user.id);

      if (updateError) {
        logSupabaseError(`Failed to sync product ${priceColumn}`, updateError);
        throw toSafeError(updateError, "პროდუქტის ბოლო ფასის შენახვა ვერ მოხერხდა");
      }
    }));
  }, [user?.id]);

  const addSupabaseSale = useCallback(async (data) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    setError(null);

    const invoiceId = data.invoiceId || data.invoice_id || null;
    const existingLinkedSale = invoiceId
      ? sales.find((sale) => String(sale.invoiceId || sale.invoice_id || "") === String(invoiceId))
      : null;

    if (existingLinkedSale) {
      return existingLinkedSale;
    }

    if (invoiceId) {
      const { data: existingSaleRow, error: existingSaleError } = await supabase
        .from("sales")
        .select(saleSelect)
        .eq("user_id", user.id)
        .eq("invoice_id", invoiceId)
        .maybeSingle();

      if (existingSaleError) {
        logSupabaseError("Failed to check existing sale for invoice", existingSaleError);
        const safeError = toSafeError(existingSaleError, "ინვოისზე არსებული გაყიდვის შემოწმება ვერ მოხერხდა");
        setError(safeError.message);
        throw safeError;
      }

      if (existingSaleRow) {
        return toSaleView(existingSaleRow);
      }
    }

    const saleNumber = data.saleNumber || data.sale_number || `SAL-${Date.now().toString().slice(-8)}`;
    const createSalePayload = toSaleRow(data, user.id, saleNumber);
    const { data: insertedSale, error: insertError } = await supabase
      .from("sales")
      .insert(createSalePayload)
      .select(saleSelect)
      .single();

    if (insertError) {
      logSupabaseError("Failed to create sale in Supabase", insertError);
      const safeError = toSafeError(insertError, "გაყიდვის შენახვა ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }
    const itemRows = (data.items || [])
      .filter((item) => (item.description || item.product || item.name || item.item)?.trim?.())
      .map((item) => {
        const product = item.productId || item.product_id ? null : findProductByName(item.product || item.name || item.item);
        return toSaleItemRow(insertedSale.id, {
          ...item,
          productId: item.productId || item.product_id || product?.id || null,
        });
      });

    let insertedItems = [];
    if (itemRows.length > 0) {
      const { data: itemsData, error: itemsError } = await supabase
        .from("sale_items")
        .insert(itemRows)
        .select(saleItemSelect);

      if (itemsError) {
        logSupabaseError("Failed to create sale items in Supabase", itemsError);
        await supabase.from("sales").delete().eq("id", insertedSale.id).eq("user_id", user.id);
        const safeError = toSafeError(itemsError, "გაყიდვის პოზიციების შენახვა ვერ მოხერხდა");
        setError(safeError.message);
        throw safeError;
      }
      insertedItems = itemsData || [];
    }

    if (invoiceId) {
      const nextStatus = normalizeSaleStatus(insertedSale.status);
      const { error: invoiceLinkError } = await supabase
        .from("invoices")
        .update({ sale_id: insertedSale.id, status: nextStatus })
        .eq("id", invoiceId)
        .eq("user_id", user.id);

      if (invoiceLinkError) {
        logSupabaseError("Failed to link invoice to sale", invoiceLinkError);
        const safeError = toSafeError(invoiceLinkError, "ინვოისთან გაყიდვის დაკავშირება ვერ მოხერხდა");
        setError(safeError.message);
        throw safeError;
      }
    }

    const stockActionType = invoiceId ? "invoice_to_sale" : "sale_create";
    await applyStockDeltasForSales(insertedItems, -1, stockActionType, insertedSale.id);

    const movementRows = buildSaleMovementRowsForSales(
      insertedSale.id,
      insertedItems,
      insertedSale.sale_date,
      invoiceId ? "invoice_sale" : "sale",
      invoiceId,
      invoiceId ? `Invoice sale: ${data.invoiceNumber || invoiceId}` : `Sale: ${insertedSale.sale_number || insertedSale.id}`,
    );
    if (movementRows.length) {
      const { error: movementError } = await supabase.from("stock_movements").insert(movementRows);
      if (movementError) {
        logSupabaseError("Failed to create sale stock movements", movementError);
        throw toSafeError(movementError, "გაყიდვის მარაგის მოძრაობების შენახვა ვერ მოხერხდა");
      }
    }

    await syncProductLastPrices(insertedItems, "sale_price");

    const mappedSale = toSaleView(insertedSale, insertedItems);
    setSales((current) => [mappedSale, ...current.filter((sale) => String(sale.id) !== String(mappedSale.id))]);
    await Promise.all([loadStockMovements(), loadProducts()]);
    emitInventoryRefreshForSales();
    return mappedSale;
  }, [applyStockDeltasForSales, buildSaleMovementRowsForSales, emitInventoryRefreshForSales, findProductByName, loadProducts, loadStockMovements, sales, syncProductLastPrices, user?.id]);

  const updateSupabaseSale = useCallback(async (id, updatedData) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    const currentSale = sales.find((sale) => String(sale.id) === String(id));
    const nextData = { ...(currentSale || {}), ...updatedData };
    setError(null);

    const { data: oldItemRows, error: oldItemsError } = await supabase
      .from("sale_items")
      .select(saleItemSelect)
      .eq("sale_id", id);
    if (oldItemsError) {
      logSupabaseError("Failed to load old sale items", oldItemsError);
      throw toSafeError(oldItemsError, "გაყიდვის ძველი პოზიციების ჩატვირთვა ვერ მოხერხდა");
    }
    const oldStockItems = mapSaleItemRowsForStockForSales(oldItemRows || []);
    const oldStatus = normalizeSaleStatus(currentSale?.status || currentSale?.paymentStatus || "unpaid");

    const { data: updatedSaleRow, error: updateError } = await supabase
      .from("sales")
      .update(toSaleRow(nextData, null, currentSale?.saleNumber || currentSale?.sale_number))
      .eq("id", id)
      .eq("user_id", user.id)
      .select(saleSelect)
      .maybeSingle();

    if (updateError) {
      logSupabaseError("Failed to update sale in Supabase", updateError);
      const safeError = toSafeError(updateError, "გაყიდვის განახლება ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    if (!updatedSaleRow) return false;

    let nextStockItems = oldStockItems;
    const itemsChanged = Array.isArray(updatedData.items);
    if (itemsChanged) {
      const { error: deleteItemsError } = await supabase.from("sale_items").delete().eq("sale_id", id);
      if (deleteItemsError) {
        logSupabaseError("Failed to replace sale items", deleteItemsError);
        const safeError = toSafeError(deleteItemsError, "გაყიდვის პოზიციების განახლება ვერ მოხერხდა");
        setError(safeError.message);
        throw safeError;
      }

      const itemRows = (updatedData.items || [])
        .filter((item) => (item.description || item.product || item.name || item.item)?.trim?.())
        .map((item) => {
          const product = item.productId || item.product_id ? null : findProductByName(item.product || item.name || item.item);
          return toSaleItemRow(id, {
            ...item,
            productId: item.productId || item.product_id || product?.id || null,
          });
        });

      if (itemRows.length > 0) {
        const { data: insertedItemRows, error: insertItemsError } = await supabase
          .from("sale_items")
          .insert(itemRows)
          .select(saleItemSelect);
        if (insertItemsError) {
          logSupabaseError("Failed to insert updated sale items", insertItemsError);
          const safeError = toSafeError(insertItemsError, "გაყიდვის პოზიციების განახლება ვერ მოხერხდა");
          setError(safeError.message);
          throw safeError;
        }
        nextStockItems = mapSaleItemRowsForStockForSales(insertedItemRows || []);
      } else {
        nextStockItems = [];
      }
    }

    const nextStatus = normalizeSaleStatus(updatedSaleRow.status);
    const oldActive = oldStatus !== "cancelled";
    const nextActive = nextStatus !== "cancelled";

    if ((itemsChanged && oldActive) || (oldActive && !nextActive)) {
      await applyStockDeltasForSales(oldStockItems, 1, "sale_update_reverse", id);
    }
    if ((itemsChanged && nextActive) || (!oldActive && nextActive)) {
      await applyStockDeltasForSales(nextStockItems, -1, "sale_update_apply", id);
    }

    if (itemsChanged || oldActive !== nextActive) {
      const { error: deleteMovementsError } = await supabase
        .from("stock_movements")
        .delete()
        .eq("sale_id", id)
        .eq("user_id", user.id);
      if (deleteMovementsError) {
        logSupabaseError("Failed to replace sale stock movements", deleteMovementsError);
        throw toSafeError(deleteMovementsError, "გაყიდვის მარაგის მოძრაობების ჩანაცვლება ვერ მოხერხდა");
      }
      if (nextActive) {
        const movementRows = buildSaleMovementRowsForSales(
          id,
          nextStockItems,
          updatedSaleRow.sale_date,
          updatedSaleRow.invoice_id ? "invoice_sale" : "sale",
          updatedSaleRow.invoice_id,
          updatedSaleRow.invoice_id ? `Invoice sale: ${updatedSaleRow.invoice_id}` : `Sale: ${updatedSaleRow.sale_number || id}`,
        );
        if (movementRows.length) {
          const { error: insertMovementsError } = await supabase.from("stock_movements").insert(movementRows);
          if (insertMovementsError) {
            logSupabaseError("Failed to insert updated sale stock movements", insertMovementsError);
            throw toSafeError(insertMovementsError, "გაყიდვის მარაგის მოძრაობების შენახვა ვერ მოხერხდა");
          }
        }
      }
    }

    if (["paid", "unpaid", "refunded", "cancelled"].includes(nextStatus)) {
      await updateLinkedPaymentStatus({
        supabase,
        userId: user.id,
        type: "sale",
        id,
        status: nextStatus,
      });
    }

    if (nextActive) {
      await syncProductLastPrices(nextStockItems, "sale_price");
    }

    await Promise.all([loadSales(), loadStockMovements(), loadProducts()]);
    emitInventoryRefreshForSales();
    return true;
  }, [applyStockDeltasForSales, buildSaleMovementRowsForSales, emitInventoryRefreshForSales, findProductByName, loadProducts, loadSales, loadStockMovements, mapSaleItemRowsForStockForSales, sales, syncProductLastPrices, user?.id]);

  const deleteSupabaseSale = useCallback(async (id) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    setError(null);
    const { data: oldItemRows, error: oldItemsError } = await supabase
      .from("sale_items")
      .select(saleItemSelect)
      .eq("sale_id", id);
    if (oldItemsError) {
      logSupabaseError("Failed to load sale items before delete", oldItemsError);
      throw toSafeError(oldItemsError, "გაყიდვის პოზიციების ჩატვირთვა ვერ მოხერხდა");
    }
    const oldStockItems = mapSaleItemRowsForStockForSales(oldItemRows || []);

    const saleToDelete = sales.find((sale) => String(sale.id) === String(id));
    const linkedInvoiceId = saleToDelete?.invoiceId || saleToDelete?.invoice_id;
    if (linkedInvoiceId) {
      await supabase.from("invoices").update({ sale_id: null }).eq("id", linkedInvoiceId).eq("user_id", user.id);
    }

    await applyStockDeltasForSales(oldStockItems, 1, "sale_delete", id);

    const { error: deleteMovementsError } = await supabase
      .from("stock_movements")
      .delete()
      .eq("sale_id", id)
      .eq("user_id", user.id);
    if (deleteMovementsError) {
      logSupabaseError("Failed to delete sale stock movements", deleteMovementsError);
      throw toSafeError(deleteMovementsError, "გაყიდვის მარაგის მოძრაობების წაშლა ვერ მოხერხდა");
    }

    const { error: deleteItemsError } = await supabase.from("sale_items").delete().eq("sale_id", id);
    if (deleteItemsError) {
      logSupabaseError("Failed to delete sale items", deleteItemsError);
      const safeError = toSafeError(deleteItemsError, "გაყიდვის პოზიციების წაშლა ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    const { error: deleteError } = await supabase.from("sales").delete().eq("id", id).eq("user_id", user.id);
    if (deleteError) {
      logSupabaseError("Failed to delete sale from Supabase", deleteError);
      const safeError = toSafeError(deleteError, "გაყიდვის წაშლა ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    setSales((current) => current.filter((sale) => String(sale.id) !== String(id)));
    await Promise.all([loadStockMovements(), loadProducts()]);
    emitInventoryRefreshForSales();
    return true;
  }, [applyStockDeltasForSales, emitInventoryRefreshForSales, loadProducts, loadStockMovements, mapSaleItemRowsForStockForSales, sales, user?.id]);

  // ─── Purchases ─────────────────────────────────────────────────────────────

  const emitExpensesRefresh = useCallback(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("expenses:refresh"));
    }
  }, []);

  const emitInventoryRefresh = useCallback(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("inventory:refresh"));
    }
  }, []);

  const adjustProductStock = useCallback(async (productId, delta, actionType, sourceId) => {
    if (!user?.id || !productId) return null;

    const numericDelta = parseNumber(delta, 0);
    if (numericDelta === 0) return null;

    const { data: productRow, error: fetchError } = await supabase
      .from("products")
      .select("id, stock_quantity, purchase_price")
      .eq("id", productId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchError) {
      logSupabaseError("Failed to fetch product stock before adjustment", fetchError);
      throw toSafeError(fetchError, "პროდუქტის მარაგის მიღება ვერ მოხერხდა");
    }
    if (!productRow) throw new Error("პროდუქტი ვერ მოიძებნა");

    const beforeStock = parseNumber(productRow.stock_quantity, 0);
    const afterStock = beforeStock + numericDelta;

    const { error: updateError } = await supabase
      .from("products")
      .update({ stock_quantity: afterStock })
      .eq("id", productId)
      .eq("user_id", user.id);

    if (updateError) {
      logSupabaseError("Failed to update product stock", updateError);
      throw toSafeError(updateError, "პროდუქტის მარაგის განახლება ვერ მოხერხდა");
    }

    return { beforeStock, delta: numericDelta, afterStock };
  }, [user?.id]);

  const applyStockDeltas = useCallback(async (items = [], sign = 1, actionType = "stock_update", sourceId = null) => {
    const deltas = new Map();
    (items || []).forEach((item) => {
      const productId = item.productId || item.product_id;
      if (!productId) return;
      const quantity = parseNumber(item.quantity ?? item.qty, 0);
      if (!quantity) return;
      const key = String(productId);
      deltas.set(key, {
        productId,
        delta: parseNumber(deltas.get(key)?.delta, 0) + sign * quantity,
      });
    });

    for (const { productId, delta } of deltas.values()) {
      await adjustProductStock(productId, delta, actionType, sourceId);
    }
  }, [adjustProductStock]);

  const mapSaleItemRowsForStock = useCallback((rows = []) => (
    (rows || []).map((item) => ({
      productId: item.product_id,
      product_id: item.product_id,
      quantity: parseNumber(item.quantity, 0),
      qty: parseNumber(item.quantity, 0),
      unitPrice: parseNumber(item.unit_price, 0),
      unit_price: parseNumber(item.unit_price, 0),
    }))
  ), []);

  const buildSaleMovementRows = useCallback((saleId, items = [], saleDate, movementType = "sale", invoiceId = null, note = "") => (
    (items || [])
      .filter((item) => item.productId || item.product_id)
      .map((item) => ({
        user_id: user.id,
        product_id: item.productId || item.product_id,
        purchase_id: null,
        sale_id: saleId,
        invoice_id: invoiceId || null,
        movement_type: movementType,
        movement_date: saleDate || new Date().toISOString().slice(0, 10),
        quantity: -Math.abs(parseNumber(item.quantity ?? item.qty, 0)),
        unit_cost: null,
        unit_price: parseNumber(item.unitPrice ?? item.unit_price ?? item.price, 0),
        note,
      }))
  ), [user?.id]);

  const processPurchaseItems = useCallback((items = [], vendorName = "", purchaseAdditionalCost = null) => {
    const baseItems = items
      .map((item) => {
        const productId = item.productId || item.product_id || item.product?.id || null;
        const productName = typeof item.product === "string" ? item.product : item.product?.name;
        const itemName = (
          item.item ||
          item.productName ||
          item.product_name ||
          productName ||
          item.name ||
          item.description ||
          ""
        ).trim();
        if (!productId && !itemName) return null;

        const product = productId
          ? inventory.find((p) => String(p.id) === String(productId))
          : findProductByName(itemName);
        if (!product?.id) throw new Error(`პროდუქტი ვერ მოიძებნა: ${itemName || productId}`);

        const qty = parseNumber(item.qty ?? item.quantity, 0);
        if (qty <= 0) return null;

        const baseUnitPrice = parseNumber(
          item.price ??
            item.unitPrice ??
            item.unit_price ??
            item.unitCost ??
            item.unit_cost ??
            item.costPrice ??
            item.landedUnitCost ??
            item.landed_unit_cost,
          0,
        );
        const baseTotal = qty * baseUnitPrice;

        return {
          ...item,
          id: item.id || generateId(),
          productId: product.id,
          product_id: product.id,
          item: product.name,
          product: product.name,
          qty,
          quantity: qty,
          price: baseUnitPrice,
          unitCost: baseUnitPrice,
          unit_cost: baseUnitPrice,
          costPrice: baseUnitPrice,
          baseAmount: baseTotal,
          additionalCosts: item.additionalCosts || [],
          vendorName,
        };
      })
      .filter(Boolean);

    const explicitItemExtrasTotal = baseItems.reduce((sum, item) => sum + getItemAdditionalCostsTotal(item), 0);
    const purchaseLevelAdditionalCost = purchaseAdditionalCost === null
      ? explicitItemExtrasTotal
      : parseNumber(purchaseAdditionalCost, 0);
    const shouldAllocateProportionally =
      explicitItemExtrasTotal <= 0 && purchaseLevelAdditionalCost > 0;
    const totalBaseItemsAmount = baseItems.reduce((sum, item) => sum + parseNumber(item.baseAmount, 0), 0);

    return baseItems.map((item) => {
      const allocatedAdditionalCost = shouldAllocateProportionally && totalBaseItemsAmount > 0
        ? purchaseLevelAdditionalCost * (parseNumber(item.baseAmount, 0) / totalBaseItemsAmount)
        : getItemAdditionalCostsTotal(item);
      const total = parseNumber(item.baseAmount, 0) + allocatedAdditionalCost;
      const landedUnitCost = item.qty > 0 ? total / item.qty : item.unitCost;

      return {
        ...item,
        allocatedAdditionalCost,
        allocated_additional_cost: allocatedAdditionalCost,
        landedUnitCost,
        landed_unit_cost: landedUnitCost,
        costPrice: landedUnitCost,
        additionalCostsTotal: allocatedAdditionalCost,
        amount: total,
        total,
      };
    });
  },
  [findProductByName, inventory]);

  const getPurchaseProductDeltas = useCallback((oldItems = [], newItems = []) => {
    const deltas = new Map();
    oldItems.forEach((item) => {
      const productId = item.productId || item.product_id;
      if (!productId) return;
      deltas.set(String(productId), (deltas.get(String(productId)) || 0) - parseNumber(item.qty ?? item.quantity));
    });
    newItems.forEach((item) => {
      const productId = item.productId || item.product_id;
      if (!productId) return;
      deltas.set(String(productId), (deltas.get(String(productId)) || 0) + parseNumber(item.qty ?? item.quantity));
    });
    return deltas;
  }, []);

  const applyProductStockDeltas = useCallback(async (deltas) => {
    const entries = [...deltas.entries()].filter(([, delta]) => delta !== 0);
    await Promise.all(entries.map(async ([productId, delta]) => {
      const current = inventory.find((product) => String(product.id) === String(productId));
      const currentQty = parseNumber(current?.stockQuantity ?? current?.stock_quantity ?? current?.qty, 0);
      const nextQty = Math.max(0, currentQty + delta);
      const { error: updateError } = await supabase
        .from("products")
        .update({ stock_quantity: nextQty })
        .eq("id", productId)
        .eq("user_id", user.id);
      if (updateError) {
        logSupabaseError("Failed to update product stock for purchase", updateError);
        throw toSafeError(updateError, "პროდუქტის მარაგის განახლება ვერ მოხერხდა");
      }
    }));
  }, [inventory, user?.id]);

  const applyPurchaseInventoryEffects = useCallback(async (oldItems = [], newItems = []) => {
    if (!user?.id) return;
    await applyStockDeltas(oldItems, -1, "purchase_reverse", null);
    await applyStockDeltas(newItems, 1, "purchase_apply", null);
    return;

    const effects = new Map();
    const addEffect = (item, sign) => {
      const productId = item.productId || item.product_id;
      if (!productId) return;
      const key = String(productId);
      const quantity = parseNumber(item.qty ?? item.quantity, 0);
      const unitCost = parseNumber(
        item.landedUnitCost ?? item.landed_unit_cost ?? item.costPrice ?? item.unitCost ?? item.unit_cost ?? item.price,
        0,
      );
      const current = effects.get(key) || { productId, oldQty: 0, oldValue: 0, newQty: 0, newValue: 0 };
      if (sign < 0) {
        current.oldQty += quantity;
        current.oldValue += quantity * unitCost;
      } else {
        current.newQty += quantity;
        current.newValue += quantity * unitCost;
      }
      effects.set(key, current);
    };

    oldItems.forEach((item) => addEffect(item, -1));
    newItems.forEach((item) => addEffect(item, 1));

    const entries = [...effects.values()].filter((effect) => effect.oldQty || effect.newQty);
    await Promise.all(entries.map(async (effect) => {
      const currentProduct = inventory.find((product) => String(product.id) === String(effect.productId));
      let currentQty = parseNumber(
        currentProduct?.stockQuantity ?? currentProduct?.stock_quantity ?? currentProduct?.qty,
        0,
      );
      let currentCost = parseNumber(
        currentProduct?.purchasePrice ?? currentProduct?.purchase_price ?? currentProduct?.costPrice ?? currentProduct?.price,
        0,
      );

      let baseQty = currentQty;
      let baseCost = currentCost;
      if (effect.oldQty > 0) {
        const baseValue = (currentQty * currentCost) - effect.oldValue;
        baseQty = currentQty - effect.oldQty;
        baseCost = baseQty > 0 ? Math.max(0, baseValue / baseQty) : currentCost;
      }

      const nextQty = Math.max(0, baseQty + effect.newQty);
      const nextCost = nextQty > 0
        ? ((Math.max(0, baseQty) * baseCost) + effect.newValue) / nextQty
        : baseCost;

      const { error: updateError } = await supabase
        .from("products")
        .update({
          stock_quantity: nextQty,
          purchase_price: parseFloat(nextCost.toFixed(6)),
        })
        .eq("id", effect.productId)
        .eq("user_id", user.id);

      if (updateError) {
        logSupabaseError("Failed to update product stock/cost for purchase", updateError);
        throw toSafeError(updateError, "პროდუქტის მარაგისა და თვითღირებულების განახლება ვერ მოხერხდა");
      }
    }));
  }, [applyStockDeltas, inventory, user?.id]);

  const syncPurchaseExpense = useCallback(async (purchase, supplierName = "") => {
    if (!user?.id || !purchase?.id) return;
    const itemNames = [...new Set((purchase.items || [])
      .map((item) => item.item || item.product || item.name || item.description)
      .filter(Boolean)
      .map((name) => String(name).trim())
      .filter(Boolean))];
    const visibleItemNames = itemNames.slice(0, 3).join(", ");
    const hiddenItemsCount = Math.max(0, itemNames.length - 3);
    const purchaseDescription = visibleItemNames
      ? `შესყიდვა: ${visibleItemNames}${hiddenItemsCount ? ` და კიდევ ${hiddenItemsCount}` : ""}`
      : purchase.purchaseNumber || purchase.purchase_number || supplierName || "შესყიდვა";
    const purchaseNumber = purchase.purchaseNumber || purchase.purchase_number || null;
    const purchaseNote = [purchaseNumber ? `№ ${purchaseNumber}` : "", purchase.comment || purchase.note || ""]
      .filter(Boolean)
      .join(" • ");
    const payload = {
      user_id: user.id,
      expense_date: purchase.date || purchase.purchaseDate || purchase.purchase_date,
      category: "inventory_purchase",
      amount: parseNumber(purchase.amount ?? purchase.totalAmount ?? purchase.total_amount),
      payment_status: purchaseStatusToExpensePaymentStatus(purchase.status),
      description: purchaseDescription,
      vendor: supplierName || purchase.vendor || null,
      note: purchaseNote || null,
      source_type: "purchase",
      supplier_id: purchase.supplierId || purchase.supplier_id || null,
      purchase_id: purchase.id,
      employee_id: null,
      payroll_group_id: null,
      payroll_part: null,
      payroll_breakdown: null,
      is_employer_contribution: false,
      raw_data: { purchaseNumber, itemNames },
    };
    const { data: existing, error: findError } = await supabase
      .from("expenses")
      .select("id")
      .eq("user_id", user.id)
      .eq("purchase_id", purchase.id)
      .limit(1)
      .maybeSingle();
    if (findError) {
      logSupabaseError("Failed to find linked purchase expense", findError);
      throw toSafeError(findError, "შესყიდვასთან დაკავშირებული ხარჯის მოძებნა ვერ მოხერხდა");
    }
    const { error: expenseError } = existing?.id
      ? await supabase.from("expenses").update(payload).eq("id", existing.id).eq("user_id", user.id)
      : await supabase.from("expenses").insert(payload);
    if (expenseError) {
      logSupabaseError("Failed to sync linked purchase expense", expenseError);
      throw toSafeError(expenseError, "შესყიდვის ხარჯის სინქრონიზაცია ვერ მოხერხდა");
    }
    emitExpensesRefresh();
  }, [emitExpensesRefresh, user?.id]);

  const legacyAddPurchase = useCallback((data) => {
    if (!user?.email) return null;

    const processedItems = (data.items || []).map((item) => {
      const itemName = item.item?.trim();
      if (!itemName) return null;
      const baseTotal = parseNumber(item.qty, 0) * parseNumber(item.price, 0);
      const extrasTotal = (item.additionalCosts || []).reduce((s, c) => s + parseNumber(c?.amount, 0), 0);
      const finalTotal = baseTotal + extrasTotal;
      const unitCost = item.qty > 0 ? finalTotal / item.qty : parseNumber(item.price, 0);
      return {
        ...item,
        item: itemName,
        costPrice: unitCost,
        baseAmount: baseTotal,
        additionalCostsTotal: extrasTotal,
        additionalCosts: item.additionalCosts || [],
        amount: finalTotal,
        vendorName: data.vendor,
      };
    }).filter(Boolean);

    const newPurchase = {
      id: generateId(),
      ...data,
      paymentStatus: normalizePaymentStatus(data.paymentStatus),
      items: processedItems,
      createdAt: new Date().toISOString(),
    };
    const updatedPurchases = [...purchases, newPurchase];

    // movements purchase-ის ყოველი item-ისთვის
    const newMovements = processedItems.map((item) => {
      const product = findProductByName(item.item);
      if (!product) return null;
      return buildMovement({
        type: "purchase",
        productId: product.id,
        productName: product.name,
        qty: parseNumber(item.qty, 0),
        unitCost: item.costPrice,
        refId: newPurchase.id,
        refType: "purchase",
        date: newPurchase.date,
        note: `შესყიდვა: ${data.vendor || ""}`.trim(),
      });
    }).filter(Boolean);

    const updatedMovements = [...stockMovements, ...newMovements];
    const updatedInv = recalculateInventory(vendors, updatedPurchases, sales, inventory, updatedMovements);

    if (persistData(sales, updatedPurchases, vendors, updatedInv, updatedMovements)) {
      setPurchases(updatedPurchases); setInventory(updatedInv); setStockMovements(updatedMovements);
      return newPurchase;
    }
    return null;
  }, [user?.email, sales, purchases, vendors, inventory, stockMovements, persistData, findProductByName]);

  const legacyUpdatePurchase = useCallback((id, updatedData) => {
    if (!user?.email) return false;
    const processedItems = (updatedData.items || []).map((item) => {
      const itemName = item.item?.trim();
      if (!itemName) return null;
      const baseTotal = parseNumber(item.qty, 0) * parseNumber(item.price, 0);
      const extrasTotal = (item.additionalCosts || []).reduce((s, c) => s + parseNumber(c?.amount, 0), 0);
      const finalTotal = baseTotal + extrasTotal;
      const unitCost = item.qty > 0 ? finalTotal / item.qty : parseNumber(item.price, 0);
      return {
        ...item,
        item: itemName,
        costPrice: unitCost,
        baseAmount: baseTotal,
        additionalCostsTotal: extrasTotal,
        additionalCosts: item.additionalCosts || [],
        amount: finalTotal,
      };
    }).filter(Boolean);

    const currentPurchase = purchases.find((p) => p.id === id);
    const updatedPurchase = {
      id,
      ...currentPurchase,
      ...updatedData,
      paymentStatus: normalizePaymentStatus(updatedData.paymentStatus ?? currentPurchase?.paymentStatus),
      items: processedItems,
      updatedAt: new Date().toISOString(),
    };
    const updatedPurchases = [...purchases.filter((p) => p.id !== id), updatedPurchase];
    const rebuiltMovements = processedItems.map((item) => {
      const product = findProductByName(item.item);
      if (!product) return null;
      return buildMovement({
        type: "purchase",
        productId: product.id,
        productName: product.name,
        qty: parseNumber(item.qty, 0),
        unitCost: item.costPrice,
        refId: id,
        refType: "purchase",
        date: updatedPurchase.date,
        note: `შესყიდვა: ${updatedPurchase.vendor || ""}`.trim(),
      });
    }).filter(Boolean);
    const updatedMovements = [
      ...stockMovements.filter((m) => m.refId !== id),
      ...rebuiltMovements,
    ];
    const updatedInv = recalculateInventory(vendors, updatedPurchases, sales, inventory, updatedMovements);

    if (persistData(sales, updatedPurchases, vendors, updatedInv, updatedMovements)) {
      setPurchases(updatedPurchases); setInventory(updatedInv); setStockMovements(updatedMovements);
      return true;
    }
    return false;
  }, [user?.email, sales, purchases, vendors, inventory, stockMovements, persistData, findProductByName]);

  const legacyDeletePurchase = useCallback((id) => {
    if (!user?.email) return false;
    const updatedPurchases = purchases.filter((p) => p.id !== id);
    const updatedMovements = stockMovements.filter((m) => m.refId !== id);
    const updatedInv = recalculateInventory(vendors, updatedPurchases, sales, inventory, updatedMovements);
    if (persistData(sales, updatedPurchases, vendors, updatedInv, updatedMovements)) {
      setPurchases(updatedPurchases); setInventory(updatedInv); setStockMovements(updatedMovements);
      return true;
    }
    return false;
  }, [user?.email, sales, purchases, vendors, inventory, stockMovements, persistData]);

  // ─── Vendors ───────────────────────────────────────────────────────────────

  const addPurchase = useCallback(async (data) => {
    if (!user?.id) return null;

    const supplier = data.supplierId || data.supplier_id
      ? vendors.find((vendor) => String(vendor.id) === String(data.supplierId || data.supplier_id))
      : vendors.find((vendor) => normalizeText(vendor.name) === normalizeText(data.vendor));
    const supplierId = supplier?.id || data.supplierId || data.supplier_id || null;
    const supplierName = supplier?.name || data.vendor || "";
    const purchaseAdditionalCostInput =
      data.additionalCostAmount ?? data.additional_cost_amount ?? data.additionalCost ?? null;
    const processedItems = processPurchaseItems(data.items || [], supplierName, purchaseAdditionalCostInput);
    const baseItemsAmount = processedItems.reduce((sum, item) => sum + parseNumber(item.baseAmount, 0), 0);
    const additionalCostAmount = processedItems.reduce((sum, item) => sum + parseNumber(item.allocatedAdditionalCost, 0), 0);
    const totalAmount = parseNumber(
      data.totalAmount ?? data.total_amount ?? data.amount,
      baseItemsAmount + additionalCostAmount,
    );
    const purchaseNumber = data.purchaseNumber || data.purchase_number || `PUR-${Date.now()}`;
    const purchaseDate = data.purchaseDate || data.purchase_date || data.date || new Date().toISOString().slice(0, 10);
    const nextPurchaseStatus = data.paymentStatus !== undefined
      ? paymentStatusToPurchaseStatus(data.paymentStatus)
      : data.status || paymentStatusToPurchaseStatus(data.paymentStatus);
    const purchaseActive = nextPurchaseStatus !== "cancelled";

    try {
      const { data: insertedPurchase, error: purchaseError } = await supabase
        .from("purchases")
        .insert(toPurchaseRow({
          ...data,
          purchaseNumber,
          purchaseDate,
          totalAmount,
          additionalCostAmount,
        }, user.id, supplierId, purchaseNumber))
        .select(purchaseSelect)
        .single();
      if (purchaseError) throw purchaseError;

      const purchaseId = insertedPurchase.id;
      const purchaseItemRows = processedItems.map((item) => ({
        purchase_id: purchaseId,
        product_id: item.productId,
        quantity: parseNumber(item.qty),
        unit_cost: parseNumber(item.unitCost),
        allocated_additional_cost: parseNumber(item.allocatedAdditionalCost),
        landed_unit_cost: parseNumber(item.landedUnitCost),
        total: parseNumber(item.total ?? item.amount),
      }));
      if (purchaseItemRows.length) {
        const { error: itemsError } = await supabase.from("purchase_items").insert(purchaseItemRows);
        if (itemsError) throw itemsError;
      }

      const movementRows = purchaseActive ? processedItems.map((item) => ({
        user_id: user.id,
        product_id: item.productId,
        purchase_id: purchaseId,
        sale_id: null,
        invoice_id: null,
        movement_type: "purchase",
        movement_date: purchaseDate,
        quantity: parseNumber(item.qty),
        unit_cost: parseNumber(item.landedUnitCost),
        unit_price: null,
        note: `შესყიდვა: ${supplierName || purchaseNumber}`.trim(),
      })) : [];
      if (movementRows.length) {
        const { error: movementsError } = await supabase.from("stock_movements").insert(movementRows);
        if (movementsError) throw movementsError;
      }

      if (purchaseActive) {
        await applyPurchaseInventoryEffects([], processedItems);
        await syncProductLastPrices(processedItems, "purchase_price");
      }

      const mappedPurchase = {
        ...toPurchaseView(insertedPurchase, purchaseItemRows, supplier ? { [supplier.id]: supplier } : {}, {}),
        vendor: supplierName,
        supplier: supplierName,
        supplierId,
        supplier_id: supplierId,
        items: processedItems,
        amount: totalAmount,
        totalAmount,
        additionalCostAmount,
        additional_cost_amount: additionalCostAmount,
        comment: data.comment || "",
        note: data.note || data.comment || "",
      };
      await syncPurchaseExpense(mappedPurchase, supplierName);
      await Promise.all([loadPurchases(), loadStockMovements(), loadProducts()]);
      emitInventoryRefresh();
      setError(null);
      return mappedPurchase;
    } catch (err) {
      logSupabaseError("Failed to create purchase in Supabase", err);
      const safeError = toSafeError(err, "შესყიდვის დამატება ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }
  }, [applyPurchaseInventoryEffects, emitInventoryRefresh, loadProducts, loadPurchases, loadStockMovements, processPurchaseItems, syncProductLastPrices, syncPurchaseExpense, user?.id, vendors]);

  const updatePurchase = useCallback(async (id, updatedData) => {
    if (!user?.id || !id) return false;
    const currentPurchase = purchases.find((purchase) => String(purchase.id) === String(id));
    if (!currentPurchase) return false;

    const supplier = updatedData.supplierId || updatedData.supplier_id
      ? vendors.find((vendor) => String(vendor.id) === String(updatedData.supplierId || updatedData.supplier_id))
      : vendors.find((vendor) => normalizeText(vendor.name) === normalizeText(updatedData.vendor));
    const supplierId = supplier?.id || updatedData.supplierId || updatedData.supplier_id || currentPurchase.supplierId || null;
    const supplierName = supplier?.name || updatedData.vendor || currentPurchase.vendor || "";
    const purchaseAdditionalCostInput =
      updatedData.additionalCostAmount ?? updatedData.additional_cost_amount ?? updatedData.additionalCost ?? null;
    const processedItems = processPurchaseItems(updatedData.items || [], supplierName, purchaseAdditionalCostInput);
    const baseItemsAmount = processedItems.reduce((sum, item) => sum + parseNumber(item.baseAmount, 0), 0);
    const additionalCostAmount = processedItems.reduce((sum, item) => sum + parseNumber(item.allocatedAdditionalCost, 0), 0);
    const totalAmount = parseNumber(
      updatedData.totalAmount ?? updatedData.total_amount ?? updatedData.amount,
      baseItemsAmount + additionalCostAmount,
    );
    const purchaseDate = updatedData.purchaseDate || updatedData.purchase_date || updatedData.date || currentPurchase.date;
    const oldPurchaseActive = (currentPurchase.status || paymentStatusToPurchaseStatus(currentPurchase.paymentStatus)) !== "cancelled";
    const nextPurchaseStatus = updatedData.paymentStatus !== undefined
      ? paymentStatusToPurchaseStatus(updatedData.paymentStatus)
      : updatedData.status || paymentStatusToPurchaseStatus(currentPurchase.paymentStatus);
    const nextPurchaseActive = nextPurchaseStatus !== "cancelled";

    try {
      const { data: oldItemRows, error: oldItemsError } = await supabase
        .from("purchase_items")
        .select(purchaseItemSelect)
        .eq("purchase_id", id);
      if (oldItemsError) throw oldItemsError;
      const oldItems = (oldItemRows || []).map((item) => ({
        productId: item.product_id,
        product_id: item.product_id,
        qty: parseNumber(item.quantity, 0),
        quantity: parseNumber(item.quantity, 0),
        unitCost: parseNumber(item.unit_cost, 0),
        unit_cost: parseNumber(item.unit_cost, 0),
        allocatedAdditionalCost: parseNumber(item.allocated_additional_cost, 0),
        allocated_additional_cost: parseNumber(item.allocated_additional_cost, 0),
        landedUnitCost: parseNumber(item.landed_unit_cost, item.unit_cost),
        landed_unit_cost: parseNumber(item.landed_unit_cost, item.unit_cost),
        costPrice: parseNumber(item.landed_unit_cost, item.unit_cost),
      }));

      const { data: updatedPurchaseRow, error: purchaseError } = await supabase
        .from("purchases")
        .update(toPurchaseRow({
          ...updatedData,
          purchaseNumber: updatedData.purchaseNumber || currentPurchase.purchaseNumber,
          purchaseDate,
          totalAmount,
          additionalCostAmount,
        }, user.id, supplierId, currentPurchase.purchaseNumber))
        .eq("id", id)
        .eq("user_id", user.id)
        .select(purchaseSelect)
        .single();
      if (purchaseError) throw purchaseError;

      const { error: deleteItemsError } = await supabase.from("purchase_items").delete().eq("purchase_id", id);
      if (deleteItemsError) throw deleteItemsError;
      const { error: deleteMovementsError } = await supabase.from("stock_movements").delete().eq("purchase_id", id).eq("user_id", user.id);
      if (deleteMovementsError) throw deleteMovementsError;

      const purchaseItemRows = processedItems.map((item) => ({
        purchase_id: id,
        product_id: item.productId,
        quantity: parseNumber(item.qty),
        unit_cost: parseNumber(item.unitCost),
        allocated_additional_cost: parseNumber(item.allocatedAdditionalCost),
        landed_unit_cost: parseNumber(item.landedUnitCost),
        total: parseNumber(item.total ?? item.amount),
      }));
      if (purchaseItemRows.length) {
        const { error: insertItemsError } = await supabase.from("purchase_items").insert(purchaseItemRows);
        if (insertItemsError) throw insertItemsError;
      }

      const movementRows = nextPurchaseActive ? processedItems.map((item) => ({
        user_id: user.id,
        product_id: item.productId,
        purchase_id: id,
        sale_id: null,
        invoice_id: null,
        movement_type: "purchase",
        movement_date: purchaseDate,
        quantity: parseNumber(item.qty),
        unit_cost: parseNumber(item.landedUnitCost),
        unit_price: null,
        note: `შესყიდვა: ${supplierName || currentPurchase.purchaseNumber || id}`.trim(),
      })) : [];
      if (movementRows.length) {
        const { error: insertMovementsError } = await supabase.from("stock_movements").insert(movementRows);
        if (insertMovementsError) throw insertMovementsError;
      }

      await applyPurchaseInventoryEffects(
        oldPurchaseActive ? oldItems : [],
        nextPurchaseActive ? processedItems : [],
      );
      if (nextPurchaseActive) {
        await syncProductLastPrices(processedItems, "purchase_price");
      }
      const mappedPurchase = {
        ...toPurchaseView(updatedPurchaseRow, purchaseItemRows, supplier ? { [supplier.id]: supplier } : {}, {}),
        vendor: supplierName,
        supplier: supplierName,
        supplierId,
        supplier_id: supplierId,
        items: processedItems,
        amount: totalAmount,
        totalAmount,
        additionalCostAmount,
        additional_cost_amount: additionalCostAmount,
        comment: updatedData.comment || "",
        note: updatedData.note || updatedData.comment || "",
      };
      await syncPurchaseExpense(mappedPurchase, supplierName);
      await Promise.all([loadPurchases(), loadStockMovements(), loadProducts()]);
      emitInventoryRefresh();
      setError(null);
      return true;
    } catch (err) {
      logSupabaseError("Failed to update purchase in Supabase", err);
      const safeError = toSafeError(err, "შესყიდვის განახლება ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }
  }, [applyPurchaseInventoryEffects, emitInventoryRefresh, loadProducts, loadPurchases, loadStockMovements, processPurchaseItems, purchases, syncProductLastPrices, syncPurchaseExpense, user?.id, vendors]);

  const deletePurchase = useCallback(async (id) => {
    if (!user?.id || !id) return false;
    try {
      const { data: purchaseRow, error: purchaseFetchError } = await supabase
        .from("purchases")
        .select("id, status")
        .eq("id", id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (purchaseFetchError) throw purchaseFetchError;
      const purchaseActive = (purchaseRow?.status || "paid") !== "cancelled";

      const { data: oldItemRows, error: oldItemsError } = await supabase
        .from("purchase_items")
        .select(purchaseItemSelect)
        .eq("purchase_id", id);
      if (oldItemsError) throw oldItemsError;
      const oldItems = (oldItemRows || []).map((item) => ({
        productId: item.product_id,
        product_id: item.product_id,
        qty: parseNumber(item.quantity, 0),
        quantity: parseNumber(item.quantity, 0),
        unitCost: parseNumber(item.unit_cost, 0),
        unit_cost: parseNumber(item.unit_cost, 0),
        allocatedAdditionalCost: parseNumber(item.allocated_additional_cost, 0),
        allocated_additional_cost: parseNumber(item.allocated_additional_cost, 0),
        landedUnitCost: parseNumber(item.landed_unit_cost, item.unit_cost),
        landed_unit_cost: parseNumber(item.landed_unit_cost, item.unit_cost),
        costPrice: parseNumber(item.landed_unit_cost, item.unit_cost),
      }));

      const { error: expenseError } = await supabase.from("expenses").delete().eq("purchase_id", id).eq("user_id", user.id);
      if (expenseError) throw expenseError;
      const { error: movementsError } = await supabase.from("stock_movements").delete().eq("purchase_id", id).eq("user_id", user.id);
      if (movementsError) throw movementsError;
      const { error: itemsError } = await supabase.from("purchase_items").delete().eq("purchase_id", id);
      if (itemsError) throw itemsError;
      const { error: purchaseError } = await supabase.from("purchases").delete().eq("id", id).eq("user_id", user.id);
      if (purchaseError) throw purchaseError;

      if (purchaseActive) {
        await applyPurchaseInventoryEffects(oldItems, []);
      }
      emitExpensesRefresh();
      await Promise.all([loadPurchases(), loadStockMovements(), loadProducts()]);
      emitInventoryRefresh();
      setError(null);
      return true;
    } catch (err) {
      logSupabaseError("Failed to delete purchase from Supabase", err);
      const safeError = toSafeError(err, "შესყიდვის წაშლა ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }
  }, [applyPurchaseInventoryEffects, emitExpensesRefresh, emitInventoryRefresh, loadProducts, loadPurchases, loadStockMovements, user?.id]);

  const addVendor = useCallback(async (data) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    const { data: insertedSupplier, error: insertError } = await supabase
      .from("suppliers")
      .insert(toSupplierRow(data, user.id))
      .select("*")
      .single();

    if (insertError) {
      logSupabaseError("Failed to create supplier in Supabase", insertError);
      const safeError = toSafeError(insertError, "მომწოდებლის დამატება ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    const mapped = insertedSupplier ? toVendorView(insertedSupplier) : null;
    if (mapped) setVendors((current) => [mapped, ...current.filter((vendor) => vendor.id !== mapped.id)]);
    return mapped;
  }, [user?.id]);

  const updateVendor = useCallback(async (id, updates) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    const { data: updatedSupplier, error: updateError } = await supabase
      .from("suppliers")
      .update(toSupplierRow(updates))
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateError) {
      logSupabaseError("Failed to update supplier in Supabase", updateError);
      const safeError = toSafeError(updateError, "მომწოდებლის განახლება ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    if (updatedSupplier) {
      const mapped = toVendorView(updatedSupplier);
      setVendors((current) =>
        current.map((vendor) => (String(vendor.id) === String(id) ? mapped : vendor)),
      );
    }
    return true;
  }, [user?.id]);

  const deleteVendor = useCallback(async (id) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    const { error: deleteError } = await supabase
      .from("suppliers")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (deleteError) {
      logSupabaseError("Failed to delete supplier from Supabase", deleteError);
      const safeError = toSafeError(deleteError, "მომწოდებლის წაშლა ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    setVendors((current) => current.filter((vendor) => String(vendor.id) !== String(id)));
    return true;
  }, [user?.id]);

  // ─── Inventory direct management ──────────────────────────────────────────

  /**
   * addInventoryProduct — პირდაპირ inventory-ში პროდუქტის დამატება (vendor-ის გარეშე)
   * გამოიყენება Inventory გვერდის ფორმიდან
   */
  const addInventoryProduct = useCallback(async (data) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    const productName = data.name?.trim();
    if (!productName) return null;

    // უკვე არსებობს?
    const exists = inventory.find(
      (p) => normalizeText(p.name) === normalizeText(productName)
    );
    if (exists) return exists;

    const features = getPlanFeatures(profile || user);
    enforceLimit(inventory.length, features?.productLimit, PRODUCT_LIMIT_MESSAGE);

    setError(null);

    const { data: insertedProduct, error: insertError } = await supabase
      .from("products")
      .insert(toProductRow({ ...data, name: productName, qty: 0 }, user.id))
      .select("*")
      .single();

    if (insertError) {
      logSupabaseError("Failed to create product in Supabase", insertError);
      const safeError = toSafeError(insertError, "პროდუქტის დამატება ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    const mapped = insertedProduct ? toInventoryProduct(insertedProduct) : null;
    if (mapped) setInventory((current) => [mapped, ...current.filter((product) => product.id !== mapped.id)]);
    return mapped;
  }, [inventory, profile, user, user?.id]);

  /**
   * setFullInventory — მხოლოდ metadata-სთვის (სახელი, კატეგორია, lowStockThreshold...)
   * qty/costPrice-ს ცვლილებისთვის გამოიყენე addStockMovement
   */
  const setFullInventory = useCallback(async (newInv) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    setError(null);

    const nextIds = new Set(newInv.map((product) => product.id));
    const deletedIds = inventory
      .filter((product) => !nextIds.has(product.id))
      .map((product) => product.id);

    if (deletedIds.length > 0) {
      const { error: deleteError } = await supabase
        .from("products")
        .delete()
        .in("id", deletedIds)
        .eq("user_id", user.id);

      if (deleteError) {
        logSupabaseError("Failed to delete product from Supabase", deleteError);
        const safeError = toSafeError(deleteError, "პროდუქტის წაშლა ვერ მოხერხდა");
        setError(safeError.message);
        throw safeError;
      }
    } else {
      const updates = newInv.filter((product) =>
        inventory.some((current) => current.id === product.id)
      );

      await Promise.all(
        updates.map((product) =>
          supabase
            .from("products")
            .update(toProductRow(product))
            .eq("id", product.id)
            .eq("user_id", user.id)
            .then(({ error: updateError }) => {
              if (updateError) {
                logSupabaseError("Failed to update product in Supabase", updateError);
                throw toSafeError(updateError, "პროდუქტის განახლება ვერ მოხერხდა");
              }
            })
        )
      );
    }

    setInventory(newInv.map((product) => toInventoryProduct(product.raw || product)));
    return true;
  }, [inventory, user?.id]);

  const updateInventoryItem = useCallback(async (id, updates) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    setError(null);

    const current = inventory.find((item) => item.id === id);
    const nextProduct = { ...(current || {}), ...updates };
    const { data: updatedProduct, error: updateError } = await supabase
      .from("products")
      .update(toProductRow(nextProduct))
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateError) {
      logSupabaseError("Failed to update product in Supabase", updateError);
      const safeError = toSafeError(updateError, "პროდუქტის განახლება ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    if (updatedProduct) {
      const mapped = toInventoryProduct(updatedProduct);
      setInventory((current) =>
        current.map((product) => (String(product.id) === String(id) ? mapped : product)),
      );
    }
    return true;
  }, [inventory, user?.id]);

  // ─── Stats ─────────────────────────────────────────────────────────────────

  const getFinancialStats = useCallback(() => {
    const totalSales = sales.reduce((sum, s) =>
      sum + (s.items || []).reduce((a, i) => a + parseNumber(i.qty, 0) * parseNumber(i.price, 0), 0), 0);
    const totalPurchases = purchases.reduce((sum, p) =>
      sum + (p.items || []).reduce((a, i) => a + parseNumber(i.qty, 0) * parseNumber(i.price, 0), 0), 0);
    const inventoryValue = inventory.reduce((sum, i) =>
      sum + parseNumber(i.qty, 0) * parseNumber(i.costPrice, 0), 0);
    const costOfSales = inventory.reduce((sum, i) => sum + parseNumber(i.totalSoldValue, 0), 0);
    const grossProfit = totalSales - costOfSales;
    const grossMargin = totalSales > 0 ? (grossProfit / totalSales) * 100 : 0;
    const lowStock = inventory.filter((i) =>
      i.unit !== "მომსახურება" && parseNumber(i.qty, 0) < parseNumber(i.lowStockThreshold, 5)
    );
    return {
      totalSales: parseFloat(totalSales.toFixed(2)),
      totalPurchases: parseFloat(totalPurchases.toFixed(2)),
      inventoryValue: parseFloat(inventoryValue.toFixed(2)),
      costOfSales: parseFloat(costOfSales.toFixed(2)),
      grossProfit: parseFloat(grossProfit.toFixed(2)),
      grossMargin: parseFloat(grossMargin.toFixed(2)),
      lowStockCount: lowStock.length,
      lowStockItems: lowStock,
      totalTransactions: sales.length + purchases.length,
      lastSync,
    };
  }, [sales, purchases, inventory, lastSync]);

  const getSaleById = useCallback((id) => sales.find((s) => s.id === id) || null, [sales]);
  const getPurchaseById = useCallback((id) => purchases.find((p) => p.id === id) || null, [purchases]);
  const getVendorById = useCallback((id) => vendors.find((v) => String(v.id) === String(id)) || null, [vendors]);
  const getProductById = useCallback((id) => inventory.find((p) => p.id === id) || null, [inventory]);
  const getProductByName = useCallback((name) => findProductByName(name), [findProductByName]);

  const refresh = useCallback(() => {
    setLoading(true);
    return loadFinancialData({ force: true });
  }, [loadFinancialData]);

  /**
   * recalculateAllInventory — ძალით გადათვალოს ყველაფერი
   * (debug-ისთვის / მიგრაციისთვის)
   */
  const recalculateAllInventory = useCallback(() => {
    if (!user?.email) return false;
    const finalInventory = recalculateInventory(
      vendors,
      purchases,
      sales,
      inventory,
      stockMovements
    );
    if (persistData(sales, purchases, vendors, finalInventory, stockMovements)) {
      setInventory(finalInventory);
      return true;
    }
    return false;
  }, [user?.email, vendors, purchases, sales, inventory, stockMovements, persistData]);

  // ─── Context value ─────────────────────────────────────────────────────────

  const value = useMemo(() => ({
    sales, purchases, vendors, inventory,
    stockMovements,  // ← ახალი
    loading, error, lastSync, financialLoaded,

    addSale: addSupabaseSale,
    updateSale: updateSupabaseSale,
    deleteSale: deleteSupabaseSale,
    getSaleById,
    addPurchase, updatePurchase, deletePurchase, getPurchaseById,
    addVendor, updateVendor, deleteVendor, getVendorById,
    addInventoryProduct,      // ← ახალი
    setFullInventory, updateInventoryItem, getProductById, getProductByName,

    // ── Stock movement API ──
    addStockMovement,         // ← ახალი
    getMovementsForProduct,   // ← ახალი
    reconcileProductStockFromMovements,
    getMovementStats,         // ← ახალი

    getFinancialStats,
    refresh,
    recalculateAllInventory,  // ← ხელით გადათვლა (debug)
  }), [
    sales, purchases, vendors, inventory, stockMovements,
    loading, error, lastSync, financialLoaded,
    addSupabaseSale, updateSupabaseSale, deleteSupabaseSale, getSaleById,
    addPurchase, updatePurchase, deletePurchase, getPurchaseById,
    addVendor, updateVendor, deleteVendor, getVendorById,
    addInventoryProduct,
    setFullInventory, updateInventoryItem, getProductById, getProductByName,
    addStockMovement, getMovementsForProduct, reconcileProductStockFromMovements, getMovementStats,
    getFinancialStats, refresh, recalculateAllInventory,
  ]);

  return <FinancialContext.Provider value={value}>{children}</FinancialContext.Provider>;
}
