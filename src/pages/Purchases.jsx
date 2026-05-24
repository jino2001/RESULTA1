import { useState, useMemo, useCallback, useEffect } from "react";
import {
  Plus,
  Trash2,
  Edit2,
  X,
  Calendar,
  Eye,
  Save,
  Package,
  Truck,
  MessageSquare,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  Download,
  FilterX,
  ShoppingBag,
  Wallet,
  TrendingUp,
  ArrowUpRight,
} from "lucide-react";
import { useFinancial } from "../context/FinancialContext";
import { useInventory } from "../context/InventoryContext";
import Button from "../components/Button";
import {
  getPaymentStatusClassName,
  getPaymentStatusLabel,
  normalizePaymentStatus,
} from "../utils/paymentStatus";

/* â”€â”€â”€â”€â”€ UTILS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const parseNumber = (value, fallback = 0) => {
  const num = typeof value === "number" ? value : parseFloat(value);
  return isNaN(num) ? fallback : num;
};

const createRowId = () =>
  globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const getItemProductId = (item = {}) =>
  item.productId || item.product_id || item.product?.id || "";

const getItemName = (item = {}) => {
  const productValue = typeof item.product === "string" ? item.product : item.product?.name;
  return (
    item.item ||
    item.productName ||
    item.product_name ||
    productValue ||
    item.name ||
    item.description ||
    ""
  );
};

const getItemQuantity = (item = {}) => parseNumber(item.qty ?? item.quantity, 0);

const getItemUnitPrice = (item = {}) =>
  parseNumber(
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

const calculateLineTotal = (item = {}) => getItemQuantity(item) * getItemUnitPrice(item);

const toDateInputValue = (value) => {
  if (!value) return "";
  const raw = String(value);
  const dateOnly = raw.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (dateOnly) return dateOnly;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const getPurchaseSourceItems = (purchase = {}) => {
  const sourceItems = purchase.items || purchase.purchaseItems || purchase.purchase_items || [];
  return Array.isArray(sourceItems) ? sourceItems : [];
};

const createEmptyItemRow = () => ({
  id: createRowId(),
  productId: "",
  product_id: "",
  productName: "",
  product_name: "",
  item: "",
  product: "",
  name: "",
  description: "",
  qty: 1,
  quantity: 1,
  price: 0,
  unitPrice: 0,
  unit_price: 0,
  unitCost: 0,
  unit_cost: 0,
  total: 0,
  totalPrice: 0,
  total_price: 0,
  lineTotal: 0,
  additionalCosts: [],
});

const formatCurrency = (v = 0) =>
  `â‚¾ ${Number(v || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (dateString) => {
  if (!dateString) return "â€”";
  try {
    return new Date(dateString).toLocaleDateString("ka-GE", {
      year: "numeric", month: "short", day: "numeric",
    });
  } catch {
    return String(dateString);
  }
};

const validatePurchaseForm = (formData) => {
  const errors = {};
  if (!formData.vendor?.trim()) errors.vendor = "áƒ›áƒáƒ›áƒ¬áƒáƒ“áƒ”áƒ‘áƒ”áƒšáƒ˜ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
  if (!formData.date) errors.date = "áƒ—áƒáƒ áƒ˜áƒ¦áƒ˜ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
  const validItems = (formData.items || []).filter((item) => {
    const hasProduct = Boolean(getItemProductId(item)) || Boolean(getItemName(item).trim());
    const hasQty = getItemQuantity(item) > 0;
    const hasPrice = getItemUnitPrice(item) >= 0;
    return hasProduct && hasQty && hasPrice;
  });
  if (validItems.length === 0) errors.items = "áƒ›áƒ˜áƒœáƒ˜áƒ›áƒ£áƒ› áƒ”áƒ áƒ—áƒ˜ áƒ•áƒáƒšáƒ˜áƒ“áƒ£áƒ áƒ˜ áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
  return errors;
};

const createInitialFormData = () => ({
  supplierId: "",
  vendor: "",
  date: new Date().toISOString().split("T")[0],
  paymentStatus: "paid",
  items: [createEmptyItemRow()],
  comment: "",
});

const AVATAR_COLORS = [
  { bg: "bg-primary/20", text: "text-primary" },
  { bg: "bg-blue-500/20", text: "text-info" },
  { bg: "bg-green-500/20", text: "text-success" },
  { bg: "bg-orange-500/20", text: "text-orange-400" },
  { bg: "bg-pink-500/20", text: "text-pink-400" },
  { bg: "bg-cyan-500/20", text: "text-cyan-400" },
];

const getAvatarColor = (str) => {
  if (!str) return AVATAR_COLORS[0];
  return AVATAR_COLORS[str.charCodeAt(0) % AVATAR_COLORS.length];
};

/* â”€â”€â”€â”€â”€ KPI CARD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function KpiCard({ title, value, subtitle, icon: Icon, color = "purple", change }) {
  const colorMap = {
    green:  { bg: "bg-green-500/10",  text: "text-success" },
    red:    { bg: "bg-danger/10",    text: "text-danger" },
    white:  { bg: "bg-surface",       text: "text-foreground" },
    purple: { bg: "bg-primary/10", text: "text-primary" },
    orange: { bg: "bg-orange-500/10", text: "text-orange-400" },
    blue:   { bg: "bg-blue-500/10",   text: "text-info" },
  };
  const c = colorMap[color];

  return (
    <div className="bg-card border border-border rounded-2xl p-5 hover:border-border transition-all">
      <div className="flex items-start justify-between mb-3">
        <div className={`p-2 rounded-xl ${c.bg}`}>
          <Icon className={c.text} size={16} />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">{title}</p>
      <h3 className={`text-2xl font-black ${c.text} font-mono`}>{value}</h3>
      {subtitle && (
        <p className={`text-[10px] mt-1 ${
          change !== undefined
            ? change >= 0 ? "text-success" : "text-danger"
            : "text-muted-foreground"
        }`}>
          {subtitle}
        </p>
      )}
    </div>
  );
}

export default function Purchases() {
  const {
    purchases,
    addPurchase,
    updatePurchase,
    deletePurchase,
    inventory,
    vendors,
    loading: contextLoading,
    error: contextError,
  } = useFinancial();
  const { products: supabaseProducts = [] } = useInventory();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewMode, setIsViewMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [formData, setFormData] = useState(createInitialFormData);

  const [query, setQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const vendorOptions = useMemo(
    () => vendors.map((v) => ({ id: v.id, name: v.name })),
    [vendors]
  );

  const inventoryOptions = useMemo(
    () => (supabaseProducts.length ? supabaseProducts : inventory).map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      unit: p.unit || "áƒªáƒáƒšáƒ˜",
      purchasePrice: parseNumber(p.purchasePrice ?? p.purchase_price ?? p.costPrice ?? p.price, 0),
      salePrice: parseNumber(p.salePrice ?? p.sale_price ?? p.price, 0),
      stockQuantity: parseNumber(p.stockQuantity ?? p.stock_quantity ?? p.qty ?? p.quantity, 0),
      createdAt: p.createdAt ?? p.created_at,
    })),
    [inventory, supabaseProducts]
  );

  const calculateItemTotal = useCallback((item) => {
    const base = calculateLineTotal(item);
    const extras = item.additionalCosts?.reduce((sum, c) => sum + parseNumber(c?.amount, 0), 0) || 0;
    return base + extras;
  }, []);

  const calculateFinalUnitCost = useCallback((item) => {
    const qty = getItemQuantity(item);
    if (qty === 0) return getItemUnitPrice(item);
    return calculateItemTotal(item) / qty;
  }, [calculateItemTotal]);

  const calculatePurchaseTotal = useCallback(() => {
    return formData.items.reduce((sum, item) => sum + calculateItemTotal(item), 0);
  }, [formData.items, calculateItemTotal]);

  /* â”€â”€â”€â”€â”€ FILTER + SORT â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const filtered = useMemo(() => {
    const term = query.toLowerCase().trim();
    let result = purchases;
    if (term) {
      result = result.filter((p) => {
        const vendor = p.vendor?.toLowerCase() || "";
        const comment = p.comment?.toLowerCase() || "";
        const id = String(p.id || "").toLowerCase();
        return vendor.includes(term) || comment.includes(term) || id.includes(term);
      });
    }
    return [...result].sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [purchases, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(start, start + ITEMS_PER_PAGE);
  }, [filtered, currentPage]);

  useEffect(() => { setCurrentPage(1); }, [query]);

  /* â”€â”€â”€â”€â”€ STATS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const stats = useMemo(() => {
    const now = new Date();
    const thisMonth = now.toISOString().slice(0, 7);
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonth = prevMonthDate.toISOString().slice(0, 7);

    const currMonthPurch = purchases.filter((p) => p.date?.startsWith(thisMonth));
    const prevMonthPurch = purchases.filter((p) => p.date?.startsWith(prevMonth));

    const totalAmount = purchases.reduce((s, p) => s + parseNumber(p.amount), 0);
    const currTotal = currMonthPurch.reduce((s, p) => s + parseNumber(p.amount), 0);
    const prevTotal = prevMonthPurch.reduce((s, p) => s + parseNumber(p.amount), 0);

    const change = prevTotal > 0 ? ((currTotal - prevTotal) / prevTotal) * 100 : 0;

    const uniqueVendors = new Set(purchases.map((p) => p.vendor).filter(Boolean)).size;
    const avgAmount = purchases.length > 0 ? totalAmount / purchases.length : 0;

    return {
      total: totalAmount,
      thisMonth: currTotal,
      change,
      uniqueVendors,
      count: purchases.length,
      avgAmount,
    };
  }, [purchases]);

  /* â”€â”€â”€â”€â”€ FORM HANDLERS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const resetForm = useCallback(() => {
    setFormData(createInitialFormData());
    setEditingId(null);
    setIsViewMode(false);
    setFormErrors({});
  }, []);

  const openNewPurchaseModal = useCallback(() => {
    resetForm();
    setIsModalOpen(true);
  }, [resetForm]);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    resetForm();
  }, [resetForm]);

  const addItemRow = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        createEmptyItemRow(),
      ],
    }));
    setFormErrors((prev) => ({ ...prev, items: null }));
  }, []);

  const removeItemRow = useCallback((index) => {
    setFormData((prev) => {
      return { ...prev, items: prev.items.filter((_, i) => i !== index) };
    });
    setFormErrors((prev) => ({ ...prev, items: null }));
  }, []);

  const handleItemChange = useCallback((index, field, value) => {
    setFormData((prev) => {
      const newItems = [...prev.items];
      let updatedItem = { ...newItems[index], [field]: value };

      if (field === "item") {
        const selectedProduct = inventoryOptions.find(
          (product) => String(product.id) === String(value)
        );

        if (selectedProduct) {
          const quantity = getItemQuantity(updatedItem) || 1;
          const unitPrice = parseNumber(selectedProduct.purchasePrice, 0);
          const lineTotal = quantity * unitPrice;
          updatedItem = {
            ...updatedItem,
            productId: selectedProduct.id,
            product_id: selectedProduct.id,
            productName: selectedProduct.name,
            product_name: selectedProduct.name,
            item: selectedProduct.name,
            product: selectedProduct.name,
            name: selectedProduct.name,
            description: selectedProduct.name,
            unit: selectedProduct.unit || "áƒªáƒáƒšáƒ˜",
            qty: quantity,
            quantity,
            price: unitPrice,
            unitPrice,
            unit_price: unitPrice,
            unitCost: unitPrice,
            unit_cost: unitPrice,
            total: lineTotal,
            totalPrice: lineTotal,
            total_price: lineTotal,
            lineTotal,
          };
        } else if (!value) {
          updatedItem = {
            ...updatedItem,
            productId: "",
            product_id: "",
            productName: "",
            product_name: "",
            item: "",
            product: "",
            name: "",
            description: "",
            unit: "",
            price: 0,
            unitPrice: 0,
            unit_price: 0,
            unitCost: 0,
            unit_cost: 0,
            total: 0,
            totalPrice: 0,
            total_price: 0,
            lineTotal: 0,
          };
        }
      }

      if (field === "qty") {
        const quantity = parseNumber(value, 1);
        const unitCost = getItemUnitPrice(updatedItem);
        const lineTotal = quantity * unitCost;
        updatedItem = {
          ...updatedItem,
          qty: quantity,
          quantity,
          total: lineTotal,
          totalPrice: lineTotal,
          total_price: lineTotal,
          lineTotal,
        };
      }

      if (field === "price") {
        const unitPrice = parseNumber(value, 0);
        const quantity = getItemQuantity(updatedItem) || 0;
        const lineTotal = quantity * unitPrice;
        updatedItem = {
          ...updatedItem,
          price: unitPrice,
          unitPrice,
          unit_price: unitPrice,
          unitCost: unitPrice,
          unit_cost: unitPrice,
          total: lineTotal,
          totalPrice: lineTotal,
          total_price: lineTotal,
          lineTotal,
        };
      }

      newItems[index] = updatedItem;
      return { ...prev, items: newItems };
    });
    if (formErrors.items) setFormErrors((prev) => ({ ...prev, items: null }));
  }, [formErrors.items, inventoryOptions]);

  const addCostToItem = useCallback((index) => {
    setFormData((prev) => {
      const newItems = [...prev.items];
      const costs = newItems[index].additionalCosts || [];
      newItems[index] = {
        ...newItems[index],
        additionalCosts: [...costs, { id: crypto.randomUUID?.() || Date.now(), label: "", amount: 0 }],
      };
      return { ...prev, items: newItems };
    });
  }, []);

  const updateCostInItem = useCallback((itemIndex, costIndex, field, value) => {
    setFormData((prev) => {
      const newItems = [...prev.items];
      const costs = [...(newItems[itemIndex].additionalCosts || [])];
      costs[costIndex] = { ...costs[costIndex], [field]: value };
      newItems[itemIndex] = { ...newItems[itemIndex], additionalCosts: costs };
      return { ...prev, items: newItems };
    });
  }, []);

  const removeCostFromItem = useCallback((itemIndex, costIndex) => {
    setFormData((prev) => {
      const newItems = [...prev.items];
      const costs = (newItems[itemIndex].additionalCosts || []).filter((_, i) => i !== costIndex);
      newItems[itemIndex] = { ...newItems[itemIndex], additionalCosts: costs };
      return { ...prev, items: newItems };
    });
  }, []);

  const prepareFormData = useCallback((purchase = {}) => {
    const supplierId = purchase.supplierId || purchase.supplier_id || purchase.supplier?.id || "";
    const supplierName =
      purchase.vendor ||
      purchase.supplierName ||
      purchase.supplier_name ||
      (typeof purchase.supplier === "string" ? purchase.supplier : purchase.supplier?.name) ||
      "";
    const date = toDateInputValue(purchase.purchaseDate || purchase.purchase_date || purchase.date);
    const items = getPurchaseSourceItems(purchase).map((i) => {
      const productId = getItemProductId(i);
      const product = inventoryOptions.find((p) => String(p.id) === String(productId));
      const itemName = getItemName(i) || product?.name || "";
      const quantity = parseNumber(i.qty ?? i.quantity, 1);
      const unitPrice = getItemUnitPrice(i);
      const lineTotal = quantity * unitPrice;
      const allocatedAdditionalCost = parseNumber(
        i.additionalCostsTotal ?? i.allocatedAdditionalCost ?? i.allocated_additional_cost,
        0,
      );
      const additionalCosts = Array.isArray(i.additionalCosts) && i.additionalCosts.length
        ? i.additionalCosts
        : allocatedAdditionalCost > 0
          ? [{ id: `${i.id || createRowId()}-allocated-cost`, label: "", amount: allocatedAdditionalCost }]
          : [];

      return {
        id: i.id || i.purchaseItemId || createRowId(),
        purchaseItemId: i.purchaseItemId || i.id || "",
        productId,
        product_id: productId,
        productName: itemName,
        product_name: itemName,
        item: itemName,
        product: itemName,
        name: itemName,
        description: itemName,
        unit: i.unit || product?.unit || "",
        qty: quantity,
        quantity,
        price: unitPrice,
        unitPrice,
        unit_price: unitPrice,
        unitCost: unitPrice,
        unit_cost: unitPrice,
        total: parseNumber(i.total ?? i.totalPrice ?? i.total_price, lineTotal + allocatedAdditionalCost),
        totalPrice: lineTotal,
        total_price: lineTotal,
        lineTotal,
        additionalCosts,
      };
    });

    return {
      ...purchase,
      supplierId,
      supplier_id: supplierId,
      vendor: supplierName,
      supplier: supplierName,
      date,
      purchaseDate: date,
      purchase_date: date,
      paymentStatus: normalizePaymentStatus(purchase.paymentStatus || purchase.status || "paid"),
      items,
      comment: purchase.comment || purchase.notes || purchase.note || "",
    };
  }, [inventoryOptions]);

  const handleEdit = useCallback((purchase) => {
    setEditingId(purchase.id);
    setFormData(prepareFormData(purchase));
    setIsViewMode(false);
    setIsModalOpen(true);
  }, [prepareFormData]);

  const handleView = useCallback((purchase) => {
    setFormData(prepareFormData(purchase));
    setIsViewMode(true);
    setIsModalOpen(true);
  }, [prepareFormData]);

  const handleDeleteClick = useCallback((purchase) => setDeleteConfirm(purchase), []);

  const confirmDelete = useCallback(async () => {
    if (!deleteConfirm) return;
    try {
      await deletePurchase(deleteConfirm.id);
      setDeleteConfirm(null);
    } catch (err) {
      console.error("Failed to delete purchase:", err);
    }
  }, [deleteConfirm, deletePurchase]);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormErrors({});
    const errors = validatePurchaseForm(formData);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setSubmitting(false);
      return;
    }
    try {
      const totalAmount = calculatePurchaseTotal();
      const editableItems = (formData.items || []).map((item) => {
        const quantity = getItemQuantity(item);
        const unitPrice = getItemUnitPrice(item);
        const lineTotal = quantity * unitPrice;
        const itemName = getItemName(item);
        const productId = getItemProductId(item);

        return {
          ...item,
          productId,
          product_id: productId,
          productName: item.productName || item.product_name || itemName,
          product_name: item.productName || item.product_name || itemName,
          item: itemName,
          product: item.product || itemName,
          name: item.name || itemName,
          description: item.description || itemName,
          qty: quantity,
          quantity,
          price: unitPrice,
          unitPrice,
          unit_price: unitPrice,
          unitCost: unitPrice,
          unit_cost: unitPrice,
          total: lineTotal,
          totalPrice: lineTotal,
          total_price: lineTotal,
          lineTotal,
        };
      });
      const purchaseData = {
        ...formData,
        items: editableItems,
        paymentStatus: normalizePaymentStatus(formData.paymentStatus),
        amount: totalAmount,
        totalAmount,
        total_amount: totalAmount,
        updatedAt: new Date().toISOString(),
      };
      if (editingId) {
        await updatePurchase(editingId, purchaseData);
      } else {
        await addPurchase({ ...purchaseData, createdAt: new Date().toISOString() });
      }
      closeModal();
    } catch (err) {
      console.error("Failed to save purchase:", err);
      setFormErrors({ submit: "áƒ¨áƒ”áƒªáƒ“áƒáƒ›áƒ áƒ¨áƒ”áƒœáƒáƒ®áƒ•áƒ˜áƒ¡áƒáƒ¡. áƒ¡áƒªáƒáƒ“áƒ”áƒ— áƒ®áƒ”áƒšáƒáƒ®áƒšáƒ." });
    } finally {
      setSubmitting(false);
    }
  }, [formData, editingId, calculatePurchaseTotal, addPurchase, updatePurchase, closeModal]);

  const handleModalKeyDown = useCallback((e) => {
    if (e.key === "Escape" && !isViewMode) {
      e.preventDefault();
      closeModal();
    }
  }, [isViewMode, closeModal]);

  if (contextLoading && !purchases.length) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (contextError) {
    return (
      <div className="p-6">
        <div className="bg-danger/10 border border-danger/30 rounded-2xl p-6 text-center">
          <AlertCircle className="w-8 h-8 text-danger mx-auto mb-3" />
          <p className="text-danger">{contextError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜</h1>
          <p className="text-sm text-muted-foreground mt-1">áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜áƒ¡ áƒ›áƒáƒ áƒ—áƒ•áƒ áƒ“áƒ áƒ™áƒáƒœáƒ¢áƒ áƒáƒšáƒ˜</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button className="bg-card border border-border hover:bg-border text-foreground flex items-center gap-2">
            <Download size={16} /> áƒ”áƒ¥áƒ¡áƒžáƒáƒ áƒ¢áƒ˜
          </Button>
          <Button
            onClick={openNewPurchaseModal}
            className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2"
          >
            <Plus size={16} /> áƒáƒ®áƒáƒšáƒ˜ áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ
          </Button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="áƒ¡áƒ£áƒš áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜"
          value={formatCurrency(stats.total)}
          icon={ShoppingBag}
          color="blue"
          subtitle={`${stats.count} áƒáƒžáƒ”áƒ áƒáƒªáƒ˜áƒ`}
        />
        <KpiCard
          title="áƒáƒ› áƒ—áƒ•áƒ”áƒ¨áƒ˜"
          value={formatCurrency(stats.thisMonth)}
          icon={Wallet}
          color="orange"
          subtitle={
            stats.change !== 0
              ? `${stats.change > 0 ? "+" : ""}${stats.change.toFixed(1)}% áƒ¬áƒ˜áƒœáƒ áƒ—áƒ•áƒ˜áƒ“áƒáƒœ`
              : "áƒ¬áƒ˜áƒœáƒ áƒ—áƒ•áƒ”áƒ¡áƒ—áƒáƒœ áƒ¨áƒ”áƒ“áƒáƒ áƒ”áƒ‘áƒ˜áƒ—"
          }
          change={stats.change}
        />
        <KpiCard
          title="áƒ›áƒáƒ›áƒ¬áƒáƒ“áƒ”áƒ‘áƒšáƒ”áƒ‘áƒ˜"
          value={stats.uniqueVendors}
          icon={Truck}
          color="red"
          subtitle="áƒ£áƒœáƒ˜áƒ™áƒáƒšáƒ£áƒ áƒ˜"
        />
        <KpiCard
          title="áƒ¡áƒáƒ¨áƒ£áƒáƒšáƒ áƒ¦áƒ˜áƒ áƒ”áƒ‘áƒ£áƒšáƒ”áƒ‘áƒ"
          value={formatCurrency(stats.avgAmount)}
          icon={TrendingUp}
          color="purple"
          subtitle="áƒ—áƒ˜áƒ—áƒ áƒáƒžáƒ”áƒ áƒáƒªáƒ˜áƒ"
        />
      </div>

      {/* SEARCH */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            placeholder="áƒ«áƒ”áƒ‘áƒœáƒ..."
            className="w-full bg-input border border-border rounded-xl py-2.5 pl-11 pr-4 outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 text-sm text-foreground placeholder:text-subtle"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {query && (
          <Button
            onClick={() => setQuery("")}
            className="bg-card border border-border hover:bg-border text-muted-foreground flex items-center gap-2"
          >
            <FilterX size={14} /> áƒ’áƒáƒ¡áƒ£áƒ¤áƒ—áƒáƒ•áƒ”áƒ‘áƒ
          </Button>
        )}
      </div>

      {/* TABLE */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px]">
            <thead className="bg-surface border-b border-border">
              <tr>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ ID
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ›áƒáƒ›áƒ¬áƒáƒ“áƒ”áƒ‘áƒ”áƒšáƒ˜
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ”áƒ‘áƒ˜
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒáƒžáƒ”áƒ áƒáƒªáƒ˜áƒ˜áƒ¡ áƒ—áƒáƒ áƒ˜áƒ¦áƒ˜
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒáƒ¡áƒáƒ®áƒ•áƒ˜áƒ¡ áƒ—áƒáƒ áƒ˜áƒ¦áƒ˜
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ¨áƒ”áƒœáƒ˜áƒ¨áƒ•áƒœáƒ
                </th>
                <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ—áƒáƒœáƒ®áƒ
                </th>
                <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ›áƒáƒ¥áƒ›áƒ”áƒ“áƒ”áƒ‘áƒ
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3 text-muted-foreground">
                      <Package size={40} className="opacity-20" />
                      <p className="text-sm">
                        {query
                          ? "áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ áƒáƒ  áƒ›áƒáƒ˜áƒ«áƒ”áƒ‘áƒœáƒ"
                          : "áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜ áƒ¯áƒ”áƒ  áƒáƒ  áƒáƒ áƒ˜áƒ¡ áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ£áƒšáƒ˜"}
                      </p>
                      {!query && (
                        <Button
                          onClick={openNewPurchaseModal}
                          className="bg-primary hover:bg-primary-hover mt-2"
                        >
                          <Plus size={14} className="mr-2" /> áƒžáƒ˜áƒ áƒ•áƒ”áƒšáƒ˜ áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((p) => {
                  const vendorName = p.vendor || "áƒ£áƒªáƒœáƒáƒ‘áƒ˜";
                  const initial = (vendorName?.[0] || "?").toUpperCase();
                  const avatar = getAvatarColor(vendorName);

                  return (
                    <tr key={p.id} className="group hover:bg-surface transition">
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs text-foreground font-medium">
                          PUR-{String(p.id).slice(-8).toUpperCase()}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`h-8 w-8 rounded-full ${avatar.bg} ${avatar.text} flex items-center justify-center font-bold text-xs shrink-0`}>
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {vendorName}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Package size={12} className="text-muted-foreground/50 shrink-0" />
                          <span className="text-sm text-muted-foreground">
                            {p.items?.length || 0} áƒ“áƒáƒ¡áƒáƒ®.
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-sm text-muted-foreground font-mono whitespace-nowrap">
                        {formatDate(p.date)}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${getPaymentStatusClassName(p.paymentStatus)}`}>
                          {getPaymentStatusLabel(p.paymentStatus)}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-xs text-muted-foreground/70 font-mono whitespace-nowrap">
                        {p.createdAt ? formatDate(p.createdAt) : "â€”"}
                      </td>

                      <td className="px-6 py-4 max-w-[200px]">
                        {p.comment ? (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate" title={p.comment}>
                            <MessageSquare size={11} className="shrink-0 opacity-50" />
                            <span className="truncate">{p.comment}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground/30">â€”</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <span className="font-mono font-bold text-danger">
                          - {formatCurrency(p.amount)}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                          <button
                            onClick={() => handleView(p)}
                            className="p-2 text-muted-foreground hover:text-foreground hover:bg-surface rounded-lg transition"
                            title="áƒœáƒáƒ®áƒ•áƒ"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            onClick={() => handleEdit(p)}
                            className="p-2 text-muted-foreground hover:text-warning hover:bg-surface rounded-lg transition"
                            title="áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteClick(p)}
                            className="p-2 text-muted-foreground hover:text-danger hover:bg-surface rounded-lg transition"
                            title="áƒ¬áƒáƒ¨áƒšáƒ"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        {filtered.length > 0 && (
          <div className="flex flex-col md:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-border">
            <span className="text-xs text-muted-foreground">
              áƒœáƒáƒ©áƒ•áƒ”áƒœáƒ”áƒ‘áƒ˜áƒ {(currentPage - 1) * ITEMS_PER_PAGE + 1}-
              {Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)} /{" "}
              {filtered.length}
            </span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-2 rounded-lg bg-surface hover:bg-border text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                <ArrowUpRight size={14} className="rotate-[225deg]" />
              </button>

              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) pageNum = i + 1;
                else if (currentPage <= 3) pageNum = i + 1;
                else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                else pageNum = currentPage - 2 + i;

                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition ${
                      currentPage === pageNum
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface text-muted-foreground hover:bg-border hover:text-foreground"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-2 rounded-lg bg-surface hover:bg-border text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                <ArrowUpRight size={14} className="rotate-45" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/60 dark:bg-black/75 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4"
          role="dialog" aria-modal="true"
          onKeyDown={handleModalKeyDown}
        >
          <form
            onSubmit={handleSubmit}
            className="bg-card border border-border rounded-3xl w-full max-w-3xl max-h-[92vh] overflow-hidden shadow-2xl dark:shadow-none flex flex-col"
          >
            {/* Header */}
            <div className="flex justify-between items-center gap-4 p-5 sm:p-6 border-b border-border bg-card shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <ShoppingBag size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-bold">
                    {isViewMode
                      ? "áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ“áƒ”áƒ¢áƒáƒšáƒ”áƒ‘áƒ˜"
                      : editingId
                      ? "áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ"
                      : "áƒáƒ®áƒáƒšáƒ˜ áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ"}
                  </h3>
                  <p className="text-[10px] text-muted-foreground font-mono">
                    PUR-{editingId ? String(editingId).slice(-8).toUpperCase() : "NEW"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 hover:bg-surface rounded-lg text-muted-foreground hover:text-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
              {/* Vendor + Date */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    áƒ›áƒáƒ›áƒ¬áƒáƒ“áƒ”áƒ‘áƒ”áƒšáƒ˜ <span className="text-danger">*</span>
                  </label>
                  {isViewMode ? (
                    <div className="flex items-center gap-2 p-3 bg-surface rounded-xl border border-border">
                      <Truck size={16} className="text-muted-foreground" />
                      <span className="text-foreground">{formData.vendor}</span>
                    </div>
                  ) : (
                    <>
                      <select
                        required
                        className={`w-full bg-input border rounded-xl p-3 text-sm text-foreground outline-none transition placeholder:text-subtle focus:border-primary/50 focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60 ${
                          formErrors.vendor ? "border-danger" : "border-border"
                        }`}
                        value={formData.supplierId || ""}
                        onChange={(e) => {
                          const selectedVendor = vendorOptions.find((v) => String(v.id) === String(e.target.value));
                          setFormData({
                            ...formData,
                            supplierId: e.target.value,
                            vendor: selectedVendor?.name || "",
                          });
                          if (formErrors.vendor) setFormErrors({ ...formErrors, vendor: null });
                        }}
                        disabled={submitting}
                      >
                        <option value="">áƒáƒ˜áƒ áƒ©áƒ˜áƒ”áƒ— áƒ›áƒáƒ›áƒ¬áƒáƒ“áƒ”áƒ‘áƒ”áƒšáƒ˜</option>
                        {vendorOptions.map((v) => (
                          <option key={v.id} value={v.id}>{v.name}</option>
                        ))}
                      </select>
                      {formErrors.vendor && (
                        <p className="text-[10px] text-danger mt-1">{formErrors.vendor}</p>
                      )}
                    </>
                  )}
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    áƒáƒžáƒ”áƒ áƒáƒªáƒ˜áƒ˜áƒ¡ áƒ—áƒáƒ áƒ˜áƒ¦áƒ˜ <span className="text-danger">*</span>
                  </label>
                  {isViewMode ? (
                    <div className="flex items-center gap-2 p-3 bg-surface rounded-xl border border-border">
                      <Calendar size={16} className="text-muted-foreground" />
                      <span className="text-foreground font-mono">{formatDate(formData.date)}</span>
                    </div>
                  ) : (
                    <>
                      <input
                        required
                        type="date"
                        className={`w-full bg-input border rounded-xl p-3 text-sm text-foreground outline-none transition font-mono placeholder:text-subtle focus:border-primary/50 focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60 ${
                          formErrors.date ? "border-danger" : "border-border"
                        }`}
                        value={formData.date}
                        onChange={(e) => {
                          setFormData({ ...formData, date: e.target.value });
                          if (formErrors.date) setFormErrors({ ...formErrors, date: null });
                        }}
                        disabled={submitting}
                      />
                      {formErrors.date && (
                        <p className="text-[10px] text-danger mt-1">{formErrors.date}</p>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ’áƒáƒ“áƒáƒ®áƒ“áƒ˜áƒ¡ áƒ¡áƒ¢áƒáƒ¢áƒ£áƒ¡áƒ˜
                </label>
                {isViewMode ? (
                  <div className={`inline-flex rounded-full border px-3 py-2 text-xs font-bold ${getPaymentStatusClassName(formData.paymentStatus)}`}>
                    {getPaymentStatusLabel(formData.paymentStatus)}
                  </div>
                ) : (
                  <select
                    className="w-full bg-input border border-border rounded-xl p-3 text-sm text-foreground outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                    value={normalizePaymentStatus(formData.paymentStatus)}
                    onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })}
                    disabled={submitting}
                  >
                    <option value="paid">áƒ’áƒáƒ“áƒáƒ®áƒ“áƒ˜áƒšáƒ˜</option>
                    <option value="payable">áƒ’áƒáƒ“áƒáƒ¡áƒáƒ®áƒ“áƒ”áƒšáƒ˜</option>
                  </select>
                )}
              </div>

              {/* Items */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">
                    áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ”áƒ‘áƒ˜ {formErrors.items && <span className="text-danger">*</span>}
                  </label>
                  {!isViewMode && (
                    <button
                      type="button"
                      onClick={addItemRow}
                      className="inline-flex items-center gap-1 rounded-lg border border-primary/20 bg-primary/10 px-2.5 py-1.5 text-xs text-primary hover:bg-primary/15 hover:border-primary/35 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={submitting}
                    >
                      <PlusCircle size={12} /> áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ
                    </button>
                  )}
                </div>
                {formErrors.items && (
                  <p className="text-[10px] text-danger">{formErrors.items}</p>
                )}

                <div className="space-y-2">
                  {formData.items.map((item, index) => (
                    <div key={item.id || index} className="space-y-2">
                      <div className="grid grid-cols-1 gap-3 rounded-2xl bg-surface/70 border border-border p-3 md:grid-cols-12 md:items-center">
                        <div className="md:col-span-5">
                          {isViewMode ? (
                            <div className="flex items-center gap-2 text-sm text-foreground">
                              <CheckCircle2 size={12} className="text-primary shrink-0" />
                              <span className="truncate">{item.item}</span>
                            </div>
                          ) : (
                            <select
                              required
                              className="w-full rounded-xl border border-border bg-input px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                              value={item.productId || item.product_id || ""}
                              onChange={(e) => handleItemChange(index, "item", e.target.value)}
                              disabled={submitting}
                            >
                              <option value="">áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜</option>
                              {inventoryOptions.map((p) => (
                                <option key={p.id} value={p.id} className="bg-surface">
                                  {p.name} ({p.unit})
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                        <div className="md:col-span-2 text-center">
                          {isViewMode ? (
                            <div className="text-xs font-mono text-muted-foreground">{parseNumber(item.qty)} áƒ”áƒ áƒ—.</div>
                          ) : (
                            <input
                              required
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="áƒ áƒáƒáƒ“."
                              className="w-full rounded-xl border border-border bg-input px-3 py-2.5 text-sm font-mono outline-none text-center text-foreground placeholder:text-subtle transition focus:border-primary/50 focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                              value={item.qty ?? 1}
                              onChange={(e) => handleItemChange(index, "qty", parseNumber(e.target.value, 1))}
                              disabled={submitting}
                            />
                          )}
                        </div>
                        <div className="md:col-span-2 text-right">
                          {isViewMode ? (
                            <div className="text-sm font-mono text-danger">
                              â‚¾{parseNumber(item.price).toFixed(2)}
                            </div>
                          ) : (
                            <input
                              required
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="áƒ¤áƒáƒ¡áƒ˜"
                              className="w-full rounded-xl border border-border bg-input px-3 py-2.5 text-sm font-mono outline-none text-right text-foreground placeholder:text-subtle transition focus:border-primary/50 focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                              value={item.price ?? 0}
                              onChange={(e) => handleItemChange(index, "price", parseNumber(e.target.value, 0))}
                              disabled={submitting}
                            />
                          )}
                        </div>
                        {!isViewMode && (
                          <div className="md:col-span-3 flex items-center justify-between gap-2 md:justify-end">
                            <button
                              type="button"
                              onClick={() => addCostToItem(index)}
                              className="inline-flex items-center gap-1 rounded-lg border border-info/20 bg-info/10 px-2.5 py-2 text-[10px] text-info hover:bg-info/15 disabled:opacity-50 disabled:cursor-not-allowed"
                              disabled={submitting}
                            >
                              <PlusCircle size={12} /> áƒ®áƒáƒ áƒ¯áƒ˜
                            </button>
                            <button
                              type="button"
                              onClick={() => removeItemRow(index)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-danger/20 bg-danger/10 text-danger hover:bg-danger/15 disabled:opacity-30 disabled:cursor-not-allowed"
                              disabled={submitting}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>

                      {!isViewMode && item.additionalCosts?.length > 0 && (
                        <div className="ml-0 border-l-2 border-primary/30 pl-3 space-y-2 sm:ml-4">
                          {item.additionalCosts.map((cost, cIdx) => (
                            <div key={cost.id || cIdx} className="flex flex-col gap-2 text-xs sm:flex-row sm:items-center">
                              <input
                                type="text"
                                placeholder="áƒ¡áƒáƒ®áƒ”áƒšáƒ˜ (áƒ›áƒáƒ’: áƒ›áƒ˜áƒ¢áƒáƒœáƒ)"
                                value={cost.label || ""}
                                onChange={(e) => updateCostInItem(index, cIdx, "label", e.target.value)}
                                className="min-w-0 flex-1 bg-input border border-border rounded-lg px-2 py-2 outline-none text-foreground placeholder:text-subtle focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
                                disabled={submitting}
                              />
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="áƒ—áƒáƒœáƒ®áƒ"
                                value={cost.amount ?? 0}
                                onChange={(e) => updateCostInItem(index, cIdx, "amount", parseNumber(e.target.value, 0))}
                                className="w-full sm:w-28 bg-input border border-border rounded-lg px-2 py-2 text-right outline-none text-foreground placeholder:text-subtle focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
                                disabled={submitting}
                              />
                              <button
                                type="button"
                                onClick={() => removeCostFromItem(index, cIdx)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-danger hover:bg-danger/10"
                                disabled={submitting}
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                          <div className="text-[10px] text-muted-foreground pt-1 flex flex-col gap-1 sm:flex-row sm:justify-between sm:items-center">
                            <span>
                              áƒ“áƒáƒ›. áƒ®áƒáƒ áƒ¯áƒ˜:{" "}
                              <span className="text-info">
                                â‚¾{(item.additionalCosts?.reduce((s, c) => s + parseNumber(c?.amount, 0), 0) || 0).toFixed(2)}
                              </span>
                            </span>
                            <span>
                              áƒ—áƒ•áƒ¦:{" "}
                              <span className="text-primary font-mono font-bold">
                                â‚¾{calculateFinalUnitCost(item).toFixed(2)}
                              </span>
                              /áƒ”áƒ áƒ—.
                            </span>
                          </div>
                        </div>
                      )}

                      {isViewMode && item.additionalCosts?.length > 0 && (
                        <div className="ml-4 pl-3 border-l border-border text-[11px] text-muted-foreground space-y-1">
                          {item.additionalCosts.map((c, i) => (
                            <div key={i} className="flex justify-between max-w-[250px]">
                              <span>{c.label || "áƒ®áƒáƒ áƒ¯áƒ˜"}:</span>
                              <span className="font-mono">â‚¾{parseNumber(c.amount).toFixed(2)}</span>
                            </div>
                          ))}
                          <div className="pt-1 text-foreground font-bold">
                            áƒ—áƒ•áƒ¦: â‚¾{calculateFinalUnitCost(item).toFixed(2)}/áƒ”áƒ áƒ—.
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Comment */}
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ¨áƒ”áƒœáƒ˜áƒ¨áƒ•áƒœáƒ
                </label>
                <textarea
                  disabled={isViewMode || submitting}
                  className="w-full bg-input border border-border rounded-xl p-3 text-sm text-foreground placeholder:text-subtle resize-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 outline-none transition disabled:opacity-60 disabled:cursor-not-allowed"
                  rows={2}
                  placeholder={isViewMode ? "" : "áƒ©áƒáƒ¬áƒ”áƒ áƒ”áƒ— áƒ™áƒáƒ›áƒ”áƒœáƒ¢áƒáƒ áƒ˜..."}
                  value={formData.comment || ""}
                  onChange={(e) => setFormData({ ...formData, comment: e.target.value })}
                />
              </div>

              {/* Total */}
              <div className="p-5 bg-primary/5 border border-primary/20 rounded-2xl flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                    áƒ¡áƒ£áƒš áƒ’áƒáƒ“áƒáƒ¡áƒáƒ®áƒ“áƒ”áƒšáƒ˜
                  </p>
                  <p className="text-[9px] text-muted-foreground/60 mt-0.5">áƒ®áƒáƒ áƒ¯áƒ”áƒ‘áƒ˜áƒ¡ áƒ©áƒáƒ—áƒ•áƒšáƒ˜áƒ—</p>
                </div>
                <span className="text-2xl sm:text-3xl font-black text-primary font-mono">
                  {formatCurrency(calculatePurchaseTotal())}
                </span>
              </div>

              {formErrors.submit && (
                <p className="text-sm text-danger flex items-center gap-2">
                  <AlertCircle size={14} /> {formErrors.submit}
                </p>
              )}
            </div>

            {/* Footer */}
            {!isViewMode && (
              <div className="flex flex-col-reverse gap-3 p-4 sm:flex-row sm:justify-end sm:p-6 border-t border-border bg-card/95 backdrop-blur shrink-0">
                <Button
                  type="button"
                  onClick={closeModal}
                  className="bg-card border border-border hover:bg-surface text-muted-foreground hover:text-foreground"
                  disabled={submitting}
                >
                  áƒ’áƒáƒ£áƒ¥áƒ›áƒ”áƒ‘áƒ
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2 min-w-[160px] justify-center"
                >
                  {submitting ? (
                    <><Loader2 size={14} className="animate-spin" /> áƒ˜áƒ›áƒáƒ¢áƒ”áƒ‘áƒ...</>
                  ) : (
                    <><Save size={14} /> {editingId ? "áƒ’áƒáƒœáƒáƒ®áƒšáƒ”áƒ‘áƒ" : "áƒ¨áƒ”áƒœáƒáƒ®áƒ•áƒ"}</>
                  )}
                </Button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* DELETE MODAL */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          role="dialog" aria-modal="true"
        >
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl dark:shadow-none">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-danger/10 rounded-lg">
                <AlertCircle className="text-danger" size={24} />
              </div>
              <div>
                <h3 className="font-bold text-foreground">áƒ“áƒáƒáƒ“áƒáƒ¡áƒ¢áƒ£áƒ áƒ”áƒ— áƒ¬áƒáƒ¨áƒšáƒ</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  áƒ“áƒáƒ áƒ¬áƒ›áƒ£áƒœáƒ”áƒ‘áƒ£áƒšáƒ˜ áƒ®áƒáƒ áƒ—, áƒ áƒáƒ› áƒ’áƒ¡áƒ£áƒ áƒ— áƒ¬áƒáƒ¨áƒšáƒ?{" "}
                  <strong className="text-foreground">{deleteConfirm.vendor}</strong> â€¢{" "}
                  <span className="font-mono">{formatDate(deleteConfirm.date)}</span>
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-border">
              <Button
                onClick={() => setDeleteConfirm(null)}
                className="bg-card border border-border hover:bg-surface text-muted-foreground hover:text-foreground"
              >
                áƒ’áƒáƒ£áƒ¥áƒ›áƒ”áƒ‘áƒ
              </Button>
              <Button
                onClick={confirmDelete}
                className="bg-danger hover:bg-danger/90 text-primary-foreground border-danger"
              >
                áƒ¬áƒáƒ¨áƒšáƒ
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
