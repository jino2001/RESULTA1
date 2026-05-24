import { useState, useMemo, useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Trash2,
  Edit2,
  X,
  Calendar,
  Eye,
  Save,
  Package,
  User,
  MessageSquare,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  Download,
  FilterX,
  TrendingUp,
  Wallet,
  ArrowUpRight,
  ShoppingCart,
} from "lucide-react";
import { useFinancial } from "../context/FinancialContext";
import { useInventory } from "../context/InventoryContext";
import { useClients } from "../context/ClientsContext";
import { useInvoices } from "../context/InvoicesContext";
import Button from "../components/Button";

/* â”€â”€â”€â”€â”€ UTILS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const parseNumber = (value, fallback = 0) => {
  const num = typeof value === "number" ? value : parseFloat(value);
  return isNaN(num) ? fallback : num;
};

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

const normalizeSaleStatus = (status) => {
  if (["paid", "unpaid", "refunded", "cancelled"].includes(status)) return status;
  return status === "payable" ? "unpaid" : "paid";
};

const getLocalDateString = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const getSaleDisplayStatus = (sale) => {
  const status = normalizeSaleStatus(sale.status || sale.paymentStatus);
  const invoiceStatus = sale.invoiceStatus || sale.invoice_status;
  const dueDate = sale.invoiceDueDate || sale.dueDate || sale.due_date;
  if (status === "refunded" || status === "cancelled") return status;
  if (invoiceStatus === "paid" || status === "paid") return "paid";
  if ((invoiceStatus === "unpaid" || status === "unpaid") && dueDate && dueDate < getLocalDateString()) return "overdue";
  return "unpaid";
};

const SALE_STATUS_LABELS = {
  paid: "áƒ’áƒáƒ“áƒáƒ®áƒ“áƒ˜áƒšáƒ˜áƒ",
  unpaid: "áƒ’áƒáƒ“áƒáƒ£áƒ®áƒ“áƒ”áƒšáƒ˜áƒ",
  overdue: "áƒ•áƒáƒ“áƒáƒ’áƒáƒ“áƒáƒªáƒ˜áƒšáƒ”áƒ‘áƒ£áƒšáƒ˜",
  refunded: "áƒ“áƒáƒ‘áƒ áƒ£áƒœáƒ”áƒ‘áƒ£áƒšáƒ˜áƒ",
  cancelled: "áƒ’áƒáƒ£áƒ¥áƒ›áƒ”áƒ‘áƒ£áƒšáƒ˜áƒ",
};

const SALE_STATUS_CLASSES = {
  paid: "bg-green-500/10 text-green-400 border-green-500/20",
  unpaid: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  overdue: "bg-red-500/10 text-red-400 border-red-500/20",
  refunded: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  cancelled: "bg-gray-500/10 text-gray-400 border-gray-500/20",
};

const validateSaleForm = (formData) => {
  const errors = {};
  if (!(formData.clientId || formData.client_id)) errors.client = "áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
  if (!formData.client?.trim()) errors.client = "áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
  if (formData.clientId || formData.client_id) delete errors.client;
  if (!formData.date) errors.date = "áƒ—áƒáƒ áƒ˜áƒ¦áƒ˜ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
  const validItems = formData.items.filter((item) => {
    const hasProduct = item.product?.trim();
    const hasQty = parseNumber(item.qty) > 0;
    const hasPrice = parseNumber(item.price) >= 0;
    return hasProduct && hasQty && hasPrice;
  });
  if (validItems.length === 0) errors.items = "áƒ›áƒ˜áƒœáƒ˜áƒ›áƒ£áƒ› áƒ”áƒ áƒ—áƒ˜ áƒ•áƒáƒšáƒ˜áƒ“áƒ£áƒ áƒ˜ áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
  return errors;
};

const createInitialFormData = () => ({
  client: "",
  clientId: "",
  client_id: "",
  date: new Date().toISOString().split("T")[0],
  paymentStatus: "paid",
  items: [{ id: crypto.randomUUID?.() || Date.now(), product: "", qty: 1, price: 0, _priceSource: null }],
  comment: "",
});

const AVATAR_COLORS = [
  { bg: "bg-primary/20", text: "text-primary" },
  { bg: "bg-blue-500/20", text: "text-blue-400" },
  { bg: "bg-green-500/20", text: "text-green-400" },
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
    green:  { bg: "bg-green-500/10",  text: "text-green-400" },
    red:    { bg: "bg-red-500/10",    text: "text-red-400" },
    white:  { bg: "bg-surface",       text: "text-foreground" },
    purple: { bg: "bg-primary/10", text: "text-primary" },
    orange: { bg: "bg-orange-500/10", text: "text-orange-400" },
    blue:   { bg: "bg-blue-500/10",   text: "text-blue-400" },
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
            ? change >= 0 ? "text-green-400" : "text-red-400"
            : "text-muted-foreground"
        }`}>
          {subtitle}
        </p>
      )}
    </div>
  );
}

/* â”€â”€â”€â”€â”€ COMPONENT â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export default function Sales() {
  const {
    sales,
    addSale,
    updateSale,
    deleteSale,
    inventory,
    loading: financialLoading,
    error: financialError,
    refresh: refreshFinancial,
  } = useFinancial();
  const { products: supabaseProducts = [] } = useInventory();
  const { invoices, refresh: refreshInvoices } = useInvoices();

  const { clients, loading: clientsLoading } = useClients();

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

  const clientOptions = useMemo(
    () => clients.map((c) => ({ id: c.id, company: c.company || c.name, contact: c.contact })),
    [clients]
  );

  const inventoryOptions = useMemo(
    () => (supabaseProducts.length ? supabaseProducts : inventory).map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      unit: p.unit || "áƒªáƒáƒšáƒ˜",
      costPrice: parseNumber(p.costPrice ?? p.basePrice ?? p.price, 0),
      salePrice: parseNumber(p.salePrice ?? p.sale_price ?? p.price, 0),
      stockQuantity: parseNumber(p.stockQuantity ?? p.stock_quantity ?? p.qty ?? p.quantity, 0),
      createdAt: p.createdAt ?? p.created_at,
      lastSalePrice: p.lastSalePrice != null ? parseNumber(p.lastSalePrice) : null,
    })),
    [inventory, supabaseProducts]
  );

  const salesWithClientNames = useMemo(
    () =>
      sales.map((sale) => {
        const client = clientOptions.find(
          (item) => String(item.id) === String(sale.clientId || sale.client_id)
        );
        return {
          ...sale,
          client: client?.company || sale.client || "",
        };
      }),
    [clientOptions, sales]
  );

  const sourceInvoice = useMemo(() => {
    const invoiceId = formData.invoiceId || formData.invoice_id;
    if (!invoiceId) return null;
    return invoices.find((invoice) => String(invoice.id) === String(invoiceId)) || null;
  }, [formData.invoiceId, formData.invoice_id, invoices]);

  useEffect(() => {
    if (!isModalOpen || !sourceInvoice) return;

    const invoiceClientId = sourceInvoice.clientId || sourceInvoice.client_id;
    const matchedClient = clients.find(
      (client) => String(client.id) === String(invoiceClientId)
    );

    if (!invoiceClientId) return;

    setFormData((prev) => {
      const currentClientId = prev.clientId || prev.client_id;
      if (String(currentClientId || "") === String(invoiceClientId) && prev.client) return prev;

      const clientName =
        matchedClient?.company ||
        matchedClient?.name ||
        sourceInvoice.client?.company ||
        sourceInvoice.client?.name ||
        prev.client ||
        String(invoiceClientId);

      return {
        ...prev,
        client: clientName,
        clientId: invoiceClientId,
        client_id: invoiceClientId,
      };
    });
  }, [isModalOpen, sourceInvoice, clients]);

  const calculateItemTotal = useCallback((item) => {
    return parseNumber(item.qty, 0) * parseNumber(item.price, 0);
  }, []);

  const calculateTotal = useCallback(() => {
    return formData.items.reduce((sum, item) => sum + calculateItemTotal(item), 0);
  }, [formData.items, calculateItemTotal]);

  /* â”€â”€â”€â”€â”€ FILTER + SORT â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const filtered = useMemo(() => {
    const term = query.toLowerCase().trim();
    let result = salesWithClientNames;
    if (term) {
      result = result.filter((s) => {
        const client = s.client?.toLowerCase() || "";
        const comment = s.comment?.toLowerCase() || "";
        const id = String(s.id || "").toLowerCase();
        return client.includes(term) || comment.includes(term) || id.includes(term);
      });
    }
    return [...result].sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [salesWithClientNames, query]);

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

    const currMonthSales = salesWithClientNames.filter((s) => s.date?.startsWith(thisMonth));
    const prevMonthSales = salesWithClientNames.filter((s) => s.date?.startsWith(prevMonth));

    const totalAmount = salesWithClientNames.reduce((s, x) => s + parseNumber(x.amount), 0);
    const currTotal = currMonthSales.reduce((s, x) => s + parseNumber(x.amount), 0);
    const prevTotal = prevMonthSales.reduce((s, x) => s + parseNumber(x.amount), 0);

    const change = prevTotal > 0 ? ((currTotal - prevTotal) / prevTotal) * 100 : 0;

    const uniqueClients = new Set(salesWithClientNames.map((s) => s.client).filter(Boolean)).size;
    const avgAmount = salesWithClientNames.length > 0 ? totalAmount / salesWithClientNames.length : 0;

    return {
      total: totalAmount,
      thisMonth: currTotal,
      change,
      uniqueClients,
      count: salesWithClientNames.length,
      avgAmount,
    };
  }, [salesWithClientNames]);

  /* â”€â”€â”€â”€â”€ FORM HANDLERS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const resetForm = useCallback(() => {
    setFormData(createInitialFormData());
    setEditingId(null);
    setIsViewMode(false);
    setFormErrors({});
  }, []);

  const openNewSaleModal = useCallback(() => {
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
        { id: crypto.randomUUID?.() || Date.now(), product: "", qty: 1, price: 0, _priceSource: null },
      ],
    }));
  }, []);

  const removeItemRow = useCallback((index) => {
    setFormData((prev) => {
      if (prev.items.length <= 1) return prev;
      return { ...prev, items: prev.items.filter((_, i) => i !== index) };
    });
  }, []);

  const handleItemChange = useCallback((index, field, value) => {
    setFormData((prev) => {
      const newItems = [...prev.items];
      let updatedItem = { ...newItems[index], [field]: value };

      if (field === "product" && value) {
        const prod = inventoryOptions.find((p) => String(p.id) === String(value));

        if (prod) {
          const hasLastSale = prod.lastSalePrice != null;
          const unitPrice = hasLastSale ? prod.lastSalePrice : prod.salePrice;
          const quantity = parseNumber(updatedItem.qty, 1) || 1;
          updatedItem = {
            ...updatedItem,
            productId: prod.id,
            product_id: prod.id,
            product: prod.name,
            name: prod.name,
            description: prod.name,
            unit: prod.unit || "áƒªáƒáƒšáƒ˜",
            qty: quantity,
            quantity,
            price: unitPrice,
            unitPrice,
            unit_price: unitPrice,
            total: quantity * unitPrice,
            _priceSource: hasLastSale ? "last_sale" : "cost",
          };
        } else if (!value) {
          updatedItem = {
            ...updatedItem,
            productId: "",
            product_id: "",
            product: "",
            name: "",
            description: "",
            unit: "",
            price: 0,
            unitPrice: 0,
            unit_price: 0,
            total: 0,
          };
        }
      }

      if (field === "qty") {
        const quantity = parseNumber(value, 1);
        const unitPrice = parseNumber(updatedItem.price, 0);
        updatedItem = {
          ...updatedItem,
          qty: quantity,
          quantity,
          total: quantity * unitPrice,
        };
      }

      if (field === "price") {
        updatedItem = { ...updatedItem, _priceSource: null };
      }

      newItems[index] = updatedItem;
      return { ...prev, items: newItems };
    });
  }, [inventoryOptions]);

  const prepareFormData = useCallback((sale) => {
    return {
      ...sale,
      paymentStatus: normalizeSaleStatus(sale.status || sale.paymentStatus),
      items: (sale.items || []).map((i) => ({
        id: i.id || crypto.randomUUID?.() || Date.now(),
        productId: i.productId || i.product_id || "",
        product_id: i.product_id || i.productId || "",
        product: i.product || "",
        name: i.name || i.product || "",
        unit: i.unit || "áƒªáƒáƒšáƒ˜",
        qty: parseNumber(i.qty, 1),
        price: parseNumber(i.price, 0),
        _priceSource: null,
      })),
      comment: sale.comment || "",
    };
  }, []);

  const handleEdit = useCallback((sale) => {
    setEditingId(sale.id);
    setFormData(prepareFormData(sale));
    setIsViewMode(false);
    setIsModalOpen(true);
  }, [prepareFormData]);

  const handleView = useCallback((sale) => {
    setFormData(prepareFormData(sale));
    setIsViewMode(true);
    setIsModalOpen(true);
  }, [prepareFormData]);

  const handleDeleteClick = useCallback((sale) => setDeleteConfirm(sale), []);

  const confirmDelete = useCallback(() => {
    if (!deleteConfirm) return;
    try {
      deleteSale(deleteConfirm.id);
    } catch (err) {
      console.error("Failed to delete sale:", err);
    }
    setDeleteConfirm(null);
  }, [deleteConfirm, deleteSale]);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormErrors({});

    const errors = validateSaleForm(formData);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setSubmitting(false);
      return;
    }

    try {
      const totalAmount = calculateTotal();
      const cleanItems = formData.items.map(({ _priceSource, ...item }) => item);
      const selectedClient = clientOptions.find(
        (client) => String(client.id) === String(formData.clientId || formData.client_id)
      );
      const sourceInvoiceClientId = sourceInvoice?.clientId || sourceInvoice?.client_id || null;
      const selectedClientId = sourceInvoiceClientId || formData.clientId || formData.client_id || selectedClient?.id || null;
      const status = normalizeSaleStatus(formData.paymentStatus || formData.status);
      const saleData = {
        ...formData,
        client: selectedClient?.company || formData.client,
        clientId: selectedClientId,
        client_id: selectedClientId,
        status,
        paymentStatus: status,
        items: cleanItems,
        amount: totalAmount,
        totalAmount,
        total_amount: totalAmount,
        subtotal: totalAmount,
        updatedAt: new Date().toISOString(),
      };

      if (editingId) {
        await updateSale(editingId, saleData);
        await refreshInvoices?.();
        await refreshFinancial?.();
      } else {
        await addSale({ ...saleData, createdAt: new Date().toISOString() });
        await refreshFinancial?.();
        await refreshInvoices?.();
      }
      closeModal();
    } catch (err) {
      console.error("Failed to save sale:", err);
      setFormErrors({ submit: "áƒ¨áƒ”áƒªáƒ“áƒáƒ›áƒ áƒ¨áƒ”áƒœáƒáƒ®áƒ•áƒ˜áƒ¡áƒáƒ¡. áƒ¡áƒªáƒáƒ“áƒ”áƒ— áƒ®áƒ”áƒšáƒáƒ®áƒšáƒ." });
    } finally {
      setSubmitting(false);
    }
  }, [formData, editingId, calculateTotal, addSale, updateSale, closeModal, refreshInvoices, refreshFinancial, clientOptions, sourceInvoice]);

  const handleModalKeyDown = useCallback((e) => {
    if (e.key === "Escape" && !isViewMode) {
      e.preventDefault();
      closeModal();
    }
  }, [isViewMode, closeModal]);

  const isLoading = financialLoading || clientsLoading;

  if (isLoading && !sales.length) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (financialError) {
    return (
      <div className="p-6">
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-center">
          <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-3" />
          <p className="text-red-400">{financialError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜</h1>
          <p className="text-sm text-muted-foreground mt-1">áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜áƒ¡ áƒ›áƒáƒ áƒ—áƒ•áƒ áƒ“áƒ áƒ™áƒáƒœáƒ¢áƒ áƒáƒšáƒ˜</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button className="bg-card border border-border hover:bg-border text-foreground flex items-center gap-2">
            <Download size={16} /> áƒ”áƒ¥áƒ¡áƒžáƒáƒ áƒ¢áƒ˜
          </Button>
          <Button
            onClick={openNewSaleModal}
            className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2"
          >
            <Plus size={16} /> áƒáƒ®áƒáƒšáƒ˜ áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ
          </Button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="áƒ¡áƒ£áƒš áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜"
          value={formatCurrency(stats.total)}
          icon={ShoppingCart}
          color="blue"
          subtitle={`${stats.count} áƒ¢áƒ áƒáƒœáƒ–áƒáƒ¥áƒªáƒ˜áƒ`}
        />
        <KpiCard
          title="áƒáƒ› áƒ—áƒ•áƒ”áƒ¨áƒ˜"
          value={formatCurrency(stats.thisMonth)}
          icon={Wallet}
          color="green"
          subtitle={
            stats.change !== 0
              ? `${stats.change > 0 ? "+" : ""}${stats.change.toFixed(1)}% áƒ¬áƒ˜áƒœáƒ áƒ—áƒ•áƒ˜áƒ“áƒáƒœ`
              : "áƒ¬áƒ˜áƒœáƒ áƒ—áƒ•áƒ”áƒ¡áƒ—áƒáƒœ áƒ¨áƒ”áƒ“áƒáƒ áƒ”áƒ‘áƒ˜áƒ—"
          }
          change={stats.change}
        />
        <KpiCard
          title="áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ”áƒ‘áƒ˜"
          value={stats.uniqueClients}
          icon={User}
          color="orange"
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
            className="w-full bg-card border border-border rounded-xl py-2.5 pl-11 pr-4 outline-none focus:border-primary/40 text-sm text-foreground"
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
                  áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ ID
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜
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
                          ? "áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ áƒáƒ  áƒ›áƒáƒ˜áƒ«áƒ”áƒ‘áƒœáƒ"
                          : "áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜ áƒ¯áƒ”áƒ  áƒáƒ  áƒáƒ áƒ˜áƒ¡ áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ£áƒšáƒ˜"}
                      </p>
                      {!query && (
                        <Button
                          onClick={openNewSaleModal}
                          className="bg-primary hover:bg-primary-hover mt-2"
                        >
                          <Plus size={14} className="mr-2" /> áƒžáƒ˜áƒ áƒ•áƒ”áƒšáƒ˜ áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((s) => {
                  const clientName = s.client || "áƒ£áƒªáƒœáƒáƒ‘áƒ˜";
                  const initial = (clientName?.[0] || "?").toUpperCase();
                  const avatar = getAvatarColor(clientName);
                  const displayStatus = getSaleDisplayStatus(s);
                  const invoiceNumber = s.invoiceNumber || s.invoice_number;
                  const invoiceId = s.invoiceId || s.invoice_id;

                  return (
                    <tr key={s.id} className="group hover:bg-surface transition">
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs text-foreground font-medium">
                          {s.saleNumber || s.sale_number || `SAL-${String(s.id).slice(-8).toUpperCase()}`}
                        </span>
                        {invoiceId ? (
                          <div className="mt-1">
                            <Link
                              to={`/invoices/${invoiceId}`}
                              className="text-[10px] text-primary hover:text-purple-300 font-mono"
                            >
                              {invoiceNumber || "Invoice"}
                            </Link>
                          </div>
                        ) : (
                          <div className="mt-1 text-[10px] text-muted-foreground/50">áƒ áƒ”áƒ’áƒ£áƒšáƒáƒ áƒ£áƒšáƒ˜</div>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`h-8 w-8 rounded-full ${avatar.bg} ${avatar.text} flex items-center justify-center font-bold text-xs shrink-0`}>
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {clientName}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Package size={12} className="text-muted-foreground/50 shrink-0" />
                          <span className="text-sm text-muted-foreground">
                            {s.items?.length || 0} áƒ“áƒáƒ¡áƒáƒ®.
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-sm text-muted-foreground font-mono whitespace-nowrap">
                        {formatDate(s.date)}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${SALE_STATUS_CLASSES[displayStatus] || SALE_STATUS_CLASSES.unpaid}`}>
                          {SALE_STATUS_LABELS[displayStatus] || displayStatus}
                        </span>
                        <div className="mt-1 text-[10px] text-muted-foreground/60">
                          {s.paymentMethod || s.payment_method || "â€”"}
                        </div>
                      </td>

                      <td className="px-6 py-4 text-xs text-muted-foreground/70 font-mono whitespace-nowrap">
                        {s.createdAt ? formatDate(s.createdAt) : "â€”"}
                      </td>

                      <td className="px-6 py-4 max-w-[200px]">
                        {s.comment ? (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate" title={s.comment}>
                            <MessageSquare size={11} className="shrink-0 opacity-50" />
                            <span className="truncate">{s.comment}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground/30">â€”</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <span className="font-mono font-bold text-green-400">
                          + {formatCurrency(s.amount)}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                          <button
                            onClick={() => handleView(s)}
                            className="p-2 text-muted-foreground hover:text-foreground hover:bg-surface rounded-lg transition"
                            title="áƒœáƒáƒ®áƒ•áƒ"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            onClick={() => handleEdit(s)}
                            className="p-2 text-muted-foreground hover:text-yellow-400 hover:bg-surface rounded-lg transition"
                            title="áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteClick(s)}
                            className="p-2 text-muted-foreground hover:text-red-400 hover:bg-surface rounded-lg transition"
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
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
          role="dialog" aria-modal="true"
          onKeyDown={handleModalKeyDown}
        >
          <form
            onSubmit={handleSubmit}
            className="bg-surface border border-border rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            {/* Header */}
            <div className="flex justify-between items-center p-6 border-b border-border sticky top-0 bg-surface z-10">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <ShoppingCart size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-bold">
                    {isViewMode
                      ? "áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ“áƒ”áƒ¢áƒáƒšáƒ”áƒ‘áƒ˜"
                      : editingId
                      ? "áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ"
                      : "áƒáƒ®áƒáƒšáƒ˜ áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ"}
                  </h3>
                  <p className="text-[10px] text-muted-foreground font-mono">
                    SAL-{editingId ? String(editingId).slice(-8).toUpperCase() : "NEW"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 hover:bg-surface rounded-lg transition"
              >
                <X size={18} className="text-muted-foreground" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Client + Date */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜ <span className="text-red-400">*</span>
                  </label>
                  {isViewMode ? (
                    <div className="flex items-center gap-2 p-3 bg-surface rounded-xl">
                      <User size={16} className="text-muted-foreground" />
                      <span className="text-foreground">{formData.client}</span>
                    </div>
                  ) : (
                    <>
                      <select
                        required
                        className={`w-full bg-input border rounded-xl p-3 text-sm text-foreground outline-none focus:border-primary/40 transition ${
                          formErrors.client ? "border-red-500" : "border-border"
                        }`}
                        value={formData.clientId || formData.client_id || ""}
                        onChange={(e) => {
                          const selectedClient = clientOptions.find(
                            (client) => String(client.id) === String(e.target.value)
                          );
                          setFormData({
                            ...formData,
                            client: selectedClient?.company || "",
                            clientId: e.target.value,
                            client_id: e.target.value,
                          });
                          if (formErrors.client) setFormErrors({ ...formErrors, client: null });
                        }}
                        disabled={submitting}
                      >
                        <option value="">áƒáƒ˜áƒ áƒ©áƒ˜áƒ”áƒ— áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜</option>
                        {clientOptions.map((c) => (
                          <option key={c.id} value={c.id}>{c.company}</option>
                        ))}
                      </select>
                      {formErrors.client && (
                        <p className="text-[10px] text-red-400 mt-1">{formErrors.client}</p>
                      )}
                    </>
                  )}
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    áƒáƒžáƒ”áƒ áƒáƒªáƒ˜áƒ˜áƒ¡ áƒ—áƒáƒ áƒ˜áƒ¦áƒ˜ <span className="text-red-400">*</span>
                  </label>
                  {isViewMode ? (
                    <div className="flex items-center gap-2 p-3 bg-surface rounded-xl">
                      <Calendar size={16} className="text-muted-foreground" />
                      <span className="text-foreground font-mono">{formatDate(formData.date)}</span>
                    </div>
                  ) : (
                    <>
                      <input
                        required
                        type="date"
                        className={`w-full bg-input border rounded-xl p-3 text-sm text-foreground outline-none focus:border-primary/40 transition font-mono ${
                          formErrors.date ? "border-red-500" : "border-border"
                        }`}
                        value={formData.date}
                        onChange={(e) => {
                          setFormData({ ...formData, date: e.target.value });
                          if (formErrors.date) setFormErrors({ ...formErrors, date: null });
                        }}
                        disabled={submitting}
                      />
                      {formErrors.date && (
                        <p className="text-[10px] text-red-400 mt-1">{formErrors.date}</p>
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
                  <div className={`inline-flex rounded-full border px-3 py-2 text-xs font-bold ${SALE_STATUS_CLASSES[normalizeSaleStatus(formData.paymentStatus)] || SALE_STATUS_CLASSES.unpaid}`}>
                    {SALE_STATUS_LABELS[normalizeSaleStatus(formData.paymentStatus)]}
                  </div>
                ) : (
                  <select
                    className="w-full bg-input border border-border rounded-xl p-3 text-sm text-foreground outline-none focus:border-primary/40 transition"
                    value={normalizeSaleStatus(formData.paymentStatus)}
                    onChange={(e) => setFormData({ ...formData, paymentStatus: normalizeSaleStatus(e.target.value) })}
                    disabled={submitting}
                  >
                    <option value="paid">áƒ’áƒáƒ“áƒáƒ®áƒ“áƒ˜áƒšáƒ˜áƒ</option>
                    <option value="unpaid">áƒ’áƒáƒ“áƒáƒ£áƒ®áƒ“áƒ”áƒšáƒ˜áƒ</option>
                  </select>
                )}
              </div>

              {/* Items */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">
                    áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ”áƒ‘áƒ˜ {formErrors.items && <span className="text-red-400">*</span>}
                  </label>
                  {!isViewMode && (
                    <button
                      type="button"
                      onClick={addItemRow}
                      className="text-xs text-primary hover:text-purple-300 flex items-center gap-1 font-bold disabled:opacity-50"
                      disabled={submitting}
                    >
                      <PlusCircle size={12} /> áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ
                    </button>
                  )}
                </div>
                {formErrors.items && (
                  <p className="text-[10px] text-red-400">{formErrors.items}</p>
                )}

                <div className="space-y-2">
                  {formData.items.map((item, index) => {
                    const prodOption = inventoryOptions.find((p) =>
                      String(p.id) === String(item.productId || item.product_id)
                    ) || inventoryOptions.find((p) => p.name === item.product);
                    const itemQty = parseNumber(item.qty, 0);
                    const stockWarning = prodOption && parseNumber(prodOption.stockQuantity, 0) <= 0
                      ? "áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜ áƒ›áƒáƒ áƒáƒ’áƒ¨áƒ˜ áƒáƒ  áƒáƒ áƒ˜áƒ¡"
                      : prodOption && itemQty > parseNumber(prodOption.stockQuantity, 0)
                        ? "áƒ›áƒ˜áƒ—áƒ˜áƒ—áƒ”áƒ‘áƒ£áƒšáƒ˜ áƒ áƒáƒáƒ“áƒ”áƒœáƒáƒ‘áƒ áƒáƒ¦áƒ”áƒ›áƒáƒ¢áƒ”áƒ‘áƒ áƒ›áƒáƒ áƒáƒ’áƒ¡"
                        : "";
                    return (
                      <div key={item.id || index} className="space-y-1">
                        <div className="grid grid-cols-12 gap-2 items-center p-3 rounded-xl bg-surface border border-border">
                          <div className="col-span-6">
                            {isViewMode ? (
                              <div className="flex items-center gap-2 text-sm text-foreground">
                                <CheckCircle2 size={12} className="text-green-400 shrink-0" />
                                <span className="truncate">{item.product}</span>
                              </div>
                            ) : (
                              <select
                                required
                                className="w-full bg-transparent text-sm text-foreground outline-none"
                                value={item.productId || item.product_id || ""}
                                onChange={(e) => handleItemChange(index, "product", e.target.value)}
                                disabled={submitting}
                              >
                                <option value="">áƒáƒ˜áƒ áƒ©áƒ˜áƒ”áƒ— áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜</option>
                                {inventoryOptions.map((p) => (
                                  <option key={p.id} value={p.id} className="bg-surface">
                                    {p.name} ({p.unit})
                                    {p.lastSalePrice != null
                                      ? ` - â‚¾${p.lastSalePrice.toFixed(2)}`
                                      : ` - â‚¾${p.salePrice.toFixed(2)}`}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                          <div className="col-span-2 text-center">
                            {isViewMode ? (
                              <div className="text-xs font-mono text-muted-foreground">
                                {parseNumber(item.qty)} {prodOption?.unit || "áƒªáƒáƒšáƒ˜"}
                              </div>
                            ) : (
                              <input
                                required
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="áƒ áƒáƒáƒ“."
                                className="w-full bg-transparent text-sm font-mono outline-none text-center text-foreground"
                                value={item.qty ?? 1}
                                onChange={(e) => handleItemChange(index, "qty", parseNumber(e.target.value, 1))}
                                disabled={submitting}
                              />
                            )}
                          </div>
                          <div className="col-span-3 text-right">
                            {isViewMode ? (
                              <div className="text-sm font-mono text-green-400">
                                â‚¾{parseNumber(item.price).toFixed(2)}
                              </div>
                            ) : (
                              <input
                                required
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="áƒ¤áƒáƒ¡áƒ˜"
                                className="w-full bg-transparent text-sm font-mono outline-none text-right text-green-400 font-bold"
                                value={item.price ?? 0}
                                onChange={(e) => handleItemChange(index, "price", parseNumber(e.target.value, 0))}
                                disabled={submitting}
                              />
                            )}
                          </div>
                          {!isViewMode && (
                            <div className="col-span-1 text-right">
                              <button
                                type="button"
                                onClick={() => removeItemRow(index)}
                                className="text-red-500/50 hover:text-red-500 disabled:opacity-30"
                                disabled={submitting || formData.items.length <= 1}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </div>

                        {!isViewMode && item._priceSource && (
                          <p className="text-[10px] text-blue-400/70 text-right px-2">
                            {item._priceSource === "last_sale"
                              ? "â†© áƒ‘áƒáƒšáƒ áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ¤áƒáƒ¡áƒ˜ â€” áƒ¨áƒ”áƒ’áƒ˜áƒ«áƒšáƒ˜áƒ áƒ¨áƒ”áƒªáƒ•áƒáƒšáƒ"
                              : "â†© áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ¤áƒáƒ¡áƒ˜ (áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ áƒ¯áƒ”áƒ  áƒáƒ  áƒ§áƒáƒ¤áƒ˜áƒšáƒ)"}
                          </p>
                        )}
                        {stockWarning && !isViewMode && (
                          <p className="text-[10px] text-yellow-400 px-2">{stockWarning}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Comment */}
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ¨áƒ”áƒœáƒ˜áƒ¨áƒ•áƒœáƒ
                </label>
                <textarea
                  disabled={isViewMode || submitting}
                  className="w-full bg-input border border-border rounded-xl p-3 text-sm text-foreground resize-none focus:border-primary/40 outline-none transition disabled:opacity-60"
                  rows={2}
                  placeholder={isViewMode ? "" : "áƒ©áƒáƒ¬áƒ”áƒ áƒ”áƒ— áƒ™áƒáƒ›áƒ”áƒœáƒ¢áƒáƒ áƒ˜..."}
                  value={formData.comment || ""}
                  onChange={(e) => setFormData({ ...formData, comment: e.target.value })}
                />
              </div>

              {/* Total */}
              <div className="p-5 bg-green-500/5 border border-green-500/20 rounded-2xl flex justify-between items-center">
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                    áƒ¡áƒ£áƒš áƒ›áƒ˜áƒ¡áƒáƒ¦áƒ”áƒ‘áƒ˜
                  </p>
                  <p className="text-[9px] text-muted-foreground/60 mt-0.5">áƒ¢áƒ áƒáƒœáƒ–áƒáƒ¥áƒªáƒ˜áƒ˜áƒ¡ áƒ¯áƒáƒ›áƒ˜</p>
                </div>
                <span className="text-3xl font-black text-green-400 font-mono">
                  {formatCurrency(calculateTotal())}
                </span>
              </div>

              {formErrors.submit && (
                <p className="text-sm text-red-400 flex items-center gap-2">
                  <AlertCircle size={14} /> {formErrors.submit}
                </p>
              )}
            </div>

            {/* Footer */}
            {!isViewMode && (
              <div className="flex justify-end gap-3 p-6 border-t border-border bg-surface">
                <Button
                  type="button"
                  onClick={closeModal}
                  className="bg-surface border border-border hover:bg-border text-muted-foreground"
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
          <div className="bg-surface border border-border rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-red-500/20 rounded-lg">
                <AlertCircle className="text-red-400" size={24} />
              </div>
              <div>
                <h3 className="font-bold text-foreground">áƒ“áƒáƒáƒ“áƒáƒ¡áƒ¢áƒ£áƒ áƒ”áƒ— áƒ¬áƒáƒ¨áƒšáƒ</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  áƒ“áƒáƒ áƒ¬áƒ›áƒ£áƒœáƒ”áƒ‘áƒ£áƒšáƒ˜ áƒ®áƒáƒ áƒ—, áƒ áƒáƒ› áƒ’áƒ¡áƒ£áƒ áƒ— áƒ¬áƒáƒ¨áƒšáƒ?{" "}
                  <strong className="text-foreground">{deleteConfirm.client}</strong> â€¢{" "}
                  <span className="font-mono">{formatDate(deleteConfirm.date)}</span>
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-border">
              <Button
                onClick={() => setDeleteConfirm(null)}
                className="bg-surface border border-border hover:bg-border text-muted-foreground"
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
