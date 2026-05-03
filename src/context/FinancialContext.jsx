import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "./AuthContext";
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

  const loadFinancialData = useCallback(() => {
    if (!user?.email) {
      setSales([]); setPurchases([]); setVendors([]);
      setInventory([]); setStockMovements([]);
      setLoading(false);
      return;
    }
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
        setVendors(data.vendors || []);
        setInventory(data.inventory || []);
        setStockMovements(data.stockMovements || []); // ← ახალი
      } else {
        saveToStorage(user.email, {
          sales: [], purchases: [], vendors: [],
          inventory: [], stockMovements: [],
        });
      }
      setError(null);
    } catch (e) {
      console.error("Error loading data:", e);
      setError("მონაცემების ჩატვირთვა ვერ მოხერხდა");
    } finally {
      setLoading(false);
      setLastSync(new Date().toISOString());
    }
  }, [user?.email]);

  useEffect(() => {
    loadFinancialData();
    const handler = (e) => {
      if (e.key === "allFinancialData" && user?.email) loadFinancialData();
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [loadFinancialData, user?.email]);

  // ─── Persist ───────────────────────────────────────────────────────────────

  const persistData = useCallback((s, p, v, inv, movements) => {
    if (!user?.email) return false;
    const ok = saveToStorage(user.email, {
      sales: s, purchases: p, vendors: v,
      inventory: inv, stockMovements: movements,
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
  const addStockMovement = useCallback((params) => {
    if (!user?.email) return null;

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

    if (persistData(sales, purchases, vendors, finalInventory, updatedMovements)) {
      setInventory(finalInventory);
      setStockMovements(updatedMovements);
      return movement;
    }
    return null;
  }, [user?.email, inventory, stockMovements, sales, purchases, vendors, persistData]);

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

  const addVendor = useCallback((data) => {
    if (!user?.email) return null;
    const newVendor = { id: generateId(), ...data, name: data.name?.trim(), product: data.product?.trim(), createdAt: new Date().toISOString() };

    let updatedInventory = [...inventory];
    if (newVendor.product) {
      const exists = inventory.find((p) => normalizeText(p.name) === normalizeText(newVendor.product));
      if (!exists) {
        updatedInventory = [...inventory, {
          id: generateId(),
          name: newVendor.product,
          vendorName: newVendor.name,
          qty: 0,
          price: parseNumber(newVendor.price, 0),
          basePrice: parseNumber(newVendor.price, 0),
          costPrice: parseNumber(newVendor.price, 0),
          totalValue: 0, totalSoldValue: 0,
          unit: newVendor.unit || "ცალი",
          hasAdditionalCosts: false,
          lowStockThreshold: 5,
          category: newVendor.category || "ზოგადი",
          createdAt: new Date().toISOString(),
        }];
      }
    }
    const updatedVendors = [...vendors, newVendor];
    if (persistData(sales, purchases, updatedVendors, updatedInventory, stockMovements)) {
      setVendors(updatedVendors); setInventory(updatedInventory);
      return newVendor;
    }
    return null;
  }, [user?.email, vendors, inventory, sales, purchases, stockMovements, persistData]);

  const updateVendor = useCallback((id, updates) => {
    if (!user?.email) return false;
    const updated = vendors.map((v) => {
      if (v.id !== id) return v;
      const updatedVendor = { ...v, ...updates, name: updates.name?.trim() ?? v.name, product: updates.product?.trim() ?? v.product, updatedAt: new Date().toISOString() };
      if (updates.product && normalizeText(updates.product) !== normalizeText(v.product)) {
        const updatedInv = inventory.map((p) =>
          normalizeText(p.name) === normalizeText(v.product)
            ? { ...p, name: updates.product.trim(), vendorName: updatedVendor.name }
            : p
        );
        setInventory(updatedInv);
        persistData(sales, purchases, vendors, updatedInv, stockMovements);
      }
      return updatedVendor;
    });
    if (persistData(sales, purchases, updated, inventory, stockMovements)) {
      setVendors(updated); return true;
    }
    return false;
  }, [user?.email, sales, purchases, vendors, inventory, stockMovements, persistData]);

  const deleteVendor = useCallback((id) => {
    if (!user?.email) return false;
    const updated = vendors.filter((v) => v.id !== id);
    if (persistData(sales, purchases, updated, inventory, stockMovements)) {
      setVendors(updated); return true;
    }
    return false;
  }, [user?.email, sales, purchases, vendors, inventory, stockMovements, persistData]);

  // ─── Inventory direct management ──────────────────────────────────────────

  /**
   * addInventoryProduct — პირდაპირ inventory-ში პროდუქტის დამატება (vendor-ის გარეშე)
   * გამოიყენება Inventory გვერდის ფორმიდან
   */
  const addInventoryProduct = useCallback((data) => {
    if (!user?.email) return null;

    const productName = data.name?.trim();
    if (!productName) return null;

    // უკვე არსებობს?
    const exists = inventory.find(
      (p) => normalizeText(p.name) === normalizeText(productName)
    );
    if (exists) return exists;

    const newProduct = {
      id: generateId(),
      name: productName,
      vendorName: data.vendorName?.trim() || "",
      qty: 0,
      price: parseNumber(data.price, 0),
      basePrice: parseNumber(data.price, 0),
      costPrice: parseNumber(data.price, 0),
      totalValue: 0,
      totalSoldValue: 0,
      unit: data.unit || "ცალი",
      hasAdditionalCosts: false,
      lowStockThreshold: data.unit === "მომსახურება" ? null : parseNumber(data.lowStockThreshold, 5),
      category: data.category?.trim() || "ზოგადი",
      description: data.description?.trim() || "",
      createdAt: new Date().toISOString(),
    };

    const updatedInventory = [...inventory, newProduct];

    if (persistData(sales, purchases, vendors, updatedInventory, stockMovements)) {
      setInventory(updatedInventory);
      return newProduct;
    }
    return null;
  }, [user?.email, inventory, sales, purchases, vendors, stockMovements, persistData]);

  /**
   * setFullInventory — მხოლოდ metadata-სთვის (სახელი, კატეგორია, lowStockThreshold...)
   * qty/costPrice-ს ცვლილებისთვის გამოიყენე addStockMovement
   */
  const setFullInventory = useCallback((newInv) => {
    if (!user?.email) return false;
    if (persistData(sales, purchases, vendors, newInv, stockMovements)) {
      setInventory(newInv); return true;
    }
    return false;
  }, [user?.email, sales, purchases, vendors, stockMovements, persistData]);

  const updateInventoryItem = useCallback((id, updates) => {
    if (!user?.email) return false;
    const updated = inventory.map((item) =>
      item.id === id ? { ...item, ...updates, updatedAt: new Date().toISOString() } : item
    );
    if (persistData(sales, purchases, vendors, updated, stockMovements)) {
      setInventory(updated); return true;
    }
    return false;
  }, [user?.email, sales, purchases, vendors, inventory, stockMovements, persistData]);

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
