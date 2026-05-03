import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "../lib/supabaseClient";
import { normalizePaymentStatus } from "../utils/paymentStatus";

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
  "id, user_id, name, identification_number, email, phone, address, created_at";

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

const toVendorView = (supplier) => ({
  id: supplier.id,
  userId: supplier.user_id,
  name: supplier.name || "",
  code: supplier.identification_number || "",
  identificationNumber: supplier.identification_number || "",
  email: supplier.email || "",
  phone: supplier.phone || "",
  address: supplier.address || "",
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
});

// ─── localStorage ────────────────────────────────────────────────────────────

const loadFromStorage = (email) => {
  try {
    const raw = localStorage.getItem("allFinancialData");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.[email] || null;
  } catch (e) {
    console.error("Failed to parse financial data:", e);
    return null;
  }
};

const saveToStorage = (email, data) => {
  try {
    const all = JSON.parse(localStorage.getItem("allFinancialData") || "{}");
    all[email] = data;
    localStorage.setItem("allFinancialData", JSON.stringify(all));
    return true;
  } catch (e) {
    console.error("Failed to save financial data:", e);
    return false;
  }
};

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
  const { user } = useAuth();

  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [stockMovements, setStockMovements] = useState([]); // ← ახალი

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastSync, setLastSync] = useState(null);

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

  const loadFinancialData = useCallback(async () => {
    if (!user?.email || !user?.id) {
      setSales([]); setPurchases([]); setVendors([]);
      setInventory([]); setStockMovements([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = loadFromStorage(user.email);
      if (data) {
        setSales((data.sales || []).map((sale) => ({
          ...sale,
          paymentStatus: normalizePaymentStatus(sale.paymentStatus),
        })));
        setPurchases((data.purchases || []).map((purchase) => ({
          ...purchase,
          paymentStatus: normalizePaymentStatus(purchase.paymentStatus),
        })));
        setStockMovements(data.stockMovements || []); // ← ახალი
      } else {
        saveToStorage(user.email, {
          sales: [], purchases: [],
          stockMovements: [],
        });
      }
      await loadVendors();
      await loadProducts();
      setError(null);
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
  }, [loadProducts, loadVendors, user?.email, user?.id]);

  useEffect(() => {
    loadFinancialData();
    const handler = (e) => {
      if (e.key === "allFinancialData" && user?.email) loadFinancialData();
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [loadFinancialData, user?.email]);

  // ─── Persist ───────────────────────────────────────────────────────────────

  const persistData = useCallback((s, p, _v, _inv, movements) => {
    if (!user?.email) return false;
    const ok = saveToStorage(user.email, {
      sales: s, purchases: p,
      stockMovements: movements,
    });
    if (ok) setLastSync(new Date().toISOString());
    return ok;
  }, [user?.email]);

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

    if (persistData(sales, purchases, vendors, inventory, updatedMovements)) {
      setStockMovements(updatedMovements);
      await loadProducts();
      return movement;
    }
    return null;
  }, [user?.id, inventory, stockMovements, sales, purchases, vendors, persistData, loadProducts]);

  /**
   * getMovementsForProduct — კონკრეტული პროდუქტის ისტორია
   */
  const getMovementsForProduct = useCallback((productId) => {
    return stockMovements
      .filter((m) => m.productId === productId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [stockMovements]);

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

  // ─── Purchases ─────────────────────────────────────────────────────────────

  const addPurchase = useCallback((data) => {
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

  const updatePurchase = useCallback((id, updatedData) => {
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

  const deletePurchase = useCallback((id) => {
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

    await loadVendors();
    return insertedSupplier ? toVendorView(insertedSupplier) : null;
  }, [loadVendors, user?.id]);

  const updateVendor = useCallback(async (id, updates) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    const { error: updateError } = await supabase
      .from("suppliers")
      .update(toSupplierRow(updates))
      .eq("id", id)
      .eq("user_id", user.id);

    if (updateError) {
      logSupabaseError("Failed to update supplier in Supabase", updateError);
      const safeError = toSafeError(updateError, "მომწოდებლის განახლება ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    await loadVendors();
    return true;
  }, [loadVendors, user?.id]);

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

    await loadVendors();
    return true;
  }, [loadVendors, user?.id]);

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

    await loadProducts();
    return insertedProduct ? toInventoryProduct(insertedProduct) : null;
  }, [inventory, loadProducts, user?.id]);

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

    await loadProducts();
    return true;
  }, [inventory, loadProducts, user?.id]);

  const updateInventoryItem = useCallback(async (id, updates) => {
    if (!user?.id) {
      const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
      setError(authError.message);
      throw authError;
    }

    setError(null);

    const current = inventory.find((item) => item.id === id);
    const nextProduct = { ...(current || {}), ...updates };
    const { error: updateError } = await supabase
      .from("products")
      .update(toProductRow(nextProduct))
      .eq("id", id)
      .eq("user_id", user.id);

    if (updateError) {
      logSupabaseError("Failed to update product in Supabase", updateError);
      const safeError = toSafeError(updateError, "პროდუქტის განახლება ვერ მოხერხდა");
      setError(safeError.message);
      throw safeError;
    }

    await loadProducts();
    return true;
  }, [inventory, loadProducts, user?.id]);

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
  const getVendorById = useCallback((id) => vendors.find((v) => v.id === id) || null, [vendors]);
  const getProductById = useCallback((id) => inventory.find((p) => p.id === id) || null, [inventory]);
  const getProductByName = useCallback((name) => findProductByName(name), [findProductByName]);

  const refresh = useCallback(() => {
    setLoading(true);
    loadFinancialData();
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
    loading, error, lastSync,

    addSale, updateSale, deleteSale, getSaleById,
    addPurchase, updatePurchase, deletePurchase, getPurchaseById,
    addVendor, updateVendor, deleteVendor, getVendorById,
    addInventoryProduct,      // ← ახალი
    setFullInventory, updateInventoryItem, getProductById, getProductByName,

    // ── Stock movement API ──
    addStockMovement,         // ← ახალი
    getMovementsForProduct,   // ← ახალი
    getMovementStats,         // ← ახალი

    getFinancialStats,
    refresh,
    recalculateAllInventory,  // ← ხელით გადათვლა (debug)
  }), [
    sales, purchases, vendors, inventory, stockMovements,
    loading, error, lastSync,
    addSale, updateSale, deleteSale, getSaleById,
    addPurchase, updatePurchase, deletePurchase, getPurchaseById,
    addVendor, updateVendor, deleteVendor, getVendorById,
    addInventoryProduct,
    setFullInventory, updateInventoryItem, getProductById, getProductByName,
    addStockMovement, getMovementsForProduct, getMovementStats,
    getFinancialStats, refresh, recalculateAllInventory,
  ]);

  return <FinancialContext.Provider value={value}>{children}</FinancialContext.Provider>;
}
