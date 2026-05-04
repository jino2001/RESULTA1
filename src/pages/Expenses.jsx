import { useState, useMemo, useCallback, useEffect } from "react";
import {
  Plus,
  Search,
  Receipt,
  Edit2,
  Trash2,
  X,
  AlertCircle,
  Loader2,
  Repeat,
  Wallet,
  Play,
  Pause,
  RefreshCw,
  CheckCircle2,
  Clock,
  TrendingDown,
  Download,
  FilterX,
  ArrowUpRight,
  Megaphone,
  Home,
  Truck,
  Landmark,
  Briefcase,
  Package,
  FileText,
  Info,
  ShoppingBag,
  Layers,
  Eye,
} from "lucide-react";
import {
  useExpenses,
  EXPENSE_CATEGORIES,
  FREQUENCY_LABELS,
} from "../context/ExpensesContext";
import { useFinancial } from "../context/FinancialContext";
import Button from "../components/Button";
import {
  getPaymentStatusClassName,
  getPaymentStatusLabel,
  normalizePaymentStatus,
} from "../utils/paymentStatus";

/* ───── UTILS ───────────────────────────────────────────── */
const parseNumber = (v, fallback = 0) => {
  const n = typeof v === "number" ? v : parseFloat(v);
  return isNaN(n) ? fallback : n;
};

const formatCurrency = (v = 0) =>
  `₾ ${Number(v || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("ka-GE", {
      year: "numeric", month: "short", day: "numeric",
    });
  } catch {
    return dateStr;
  }
};

const validateExpense = (data) => {
  const errs = {};
  if (!data.amount || parseNumber(data.amount) <= 0) errs.amount = "თანხა > 0";
  if (!data.category) errs.category = "კატეგორია";
  if (!data.description?.trim()) errs.description = "აღწერა აუცილებელია";
  return errs;
};

/* ───── CATEGORY ICON MAP (lucide) ──────────────────────── */
const getSupplierNameForExpense = (expense, suppliers = []) => {
  const supplierId = expense?.supplierId ?? expense?.supplier_id;
  if (!supplierId) return expense?.vendor || "";

  const supplier = suppliers.find((item) => String(item.id) === String(supplierId));
  return supplier?.name || expense?.vendor || "";
};

const CATEGORY_ICON_MAP = {
  marketing: Megaphone,
  rent:      Home,
  transport: Truck,
  bank:      Landmark,
  office:    Briefcase,
  salary:    Wallet,
  tax:       FileText,
  other:     Package,
};

const CATEGORY_COLOR_MAP = {
  marketing: { bg: "bg-pink-500/20",    text: "text-pink-400" },
  rent:      { bg: "bg-blue-500/20",    text: "text-blue-400" },
  transport: { bg: "bg-orange-500/20",  text: "text-orange-400" },
  bank:      { bg: "bg-emerald-500/20", text: "text-emerald-400" },
  office:    { bg: "bg-cyan-500/20",    text: "text-cyan-400" },
  salary:    { bg: "bg-green-500/20",   text: "text-green-400" },
  tax:       { bg: "bg-yellow-500/20",  text: "text-yellow-400" },
  other:     { bg: "bg-primary/20",     text: "text-primary" },
};

function CategoryIcon({ category, size = 14 }) {
  const Icon = CATEGORY_ICON_MAP[category] || Package;
  const c = CATEGORY_COLOR_MAP[category] || CATEGORY_COLOR_MAP.other;
  return (
    <div className={`p-1.5 rounded-lg ${c.bg}`}>
      <Icon className={c.text} size={size} />
    </div>
  );
}

/* ───── KPI CARD ────────────────────────────────────────── */
function KpiCard({ title, value, subtitle, icon: Icon, color = "purple" }) {
  const colorMap = {
    green:  { bg: "bg-green-500/10",  text: "text-green-400" },
    red:    { bg: "bg-red-500/10",    text: "text-red-400" },
    white:  { bg: "bg-surface",       text: "text-foreground" },
    purple: { bg: "bg-primary/10",    text: "text-primary" },
    orange: { bg: "bg-orange-500/10", text: "text-orange-400" },
    blue:   { bg: "bg-blue-500/10",   text: "text-blue-400" },
    yellow: { bg: "bg-yellow-500/10", text: "text-yellow-400" },
  };
  const c = colorMap[color];

  return (
    <div className="bg-card border border-border rounded-2xl p-5 hover:border-border-strong transition-all">
      <div className="flex items-start justify-between mb-3">
        <div className={`p-2 rounded-xl ${c.bg}`}>
          <Icon className={c.text} size={16} />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">{title}</p>
      <h3 className={`text-2xl font-black ${c.text} font-mono`}>{value}</h3>
      {subtitle && <p className="text-[10px] text-muted-foreground mt-1">{subtitle}</p>}
    </div>
  );
}

/* ───── MODAL ───────────────────────────────────────────── */
function ExpenseModal({ expense, recurring = false, suppliers = [], onClose, onSubmit }) {
  const [form, setForm] = useState(() => ({
    date: expense?.date || new Date().toISOString().split("T")[0],
    startDate: expense?.startDate || new Date().toISOString().split("T")[0],
    category: expense?.category || "other",
    amount: expense?.amount || "",
    paymentStatus: expense?.paymentStatus || "paid",
    description: expense?.description || "",
    supplierId: expense?.supplierId || expense?.supplier_id || "",
    vendor: expense?.vendor || "",
    note: expense?.note || "",
    frequency: expense?.frequency || "monthly",
    active: expense?.active !== false,
  }));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field, value) => {
    setForm((p) => ({ ...p, [field]: value }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: null }));
  };

  const handleSupplierChange = (value) => {
    const selectedSupplier = suppliers.find((supplier) => String(supplier.id) === String(value));
    setForm((prev) => ({
      ...prev,
      supplierId: value || "",
      vendor: selectedSupplier?.name || prev.vendor,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validateExpense(form);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setSubmitting(true);
    try {
      const selectedSupplier = suppliers.find(
        (supplier) => String(supplier.id) === String(form.supplierId),
      );

      await onSubmit({
        ...form,
        supplierId: form.supplierId || null,
        vendor: selectedSupplier?.name || form.vendor,
        sourceType: recurring ? form.sourceType : "manual",
        paymentStatus: normalizePaymentStatus(form.paymentStatus),
      });
      onClose();
    } catch (err) {
      console.error(err);
      setErrors({ submit: "შენახვა ვერ მოხერხდა" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <form
        onSubmit={handleSubmit}
        className="bg-surface border border-border rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-surface z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              {recurring ? <Repeat size={18} /> : <Receipt size={18} />}
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {expense ? "რედაქტირება" : recurring ? "ახალი რეგულარული ხარჯი" : "ახალი ხარჯი"}
              </h2>
              <p className="text-[10px] text-muted-foreground font-mono">
                EXP-{expense ? String(expense.id).slice(-8).toUpperCase() : "NEW"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-card rounded-lg transition"
          >
            <X size={18} className="text-muted-foreground" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Category */}
          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              კატეგორია <span className="text-red-400">*</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(EXPENSE_CATEGORIES).map(([key, cat]) => {
                const Icon = CATEGORY_ICON_MAP[key] || Package;
                const c = CATEGORY_COLOR_MAP[key] || CATEGORY_COLOR_MAP.other;
                const isActive = form.category === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => update("category", key)}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-xl text-[11px] font-medium transition ${
                      isActive
                        ? "bg-primary/10 text-primary border border-primary/30"
                        : "bg-card text-muted-foreground border border-border hover:text-foreground"
                    }`}
                  >
                    <Icon size={18} className={isActive ? "text-primary" : c.text} />
                    <span className="text-center leading-tight">{cat.label}</span>
                  </button>
                );
              })}
            </div>
            {errors.category && (
              <p className="text-[10px] text-red-400 mt-1">{errors.category}</p>
            )}
          </div>

          {/* Amount */}
          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              თანხა (GEL) <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              className={`w-full bg-input border rounded-xl px-4 py-3 outline-none text-sm font-mono text-foreground transition ${
                errors.amount ? "border-red-500" : "border-border focus:border-primary/40"
              }`}
              value={form.amount}
              onChange={(e) => update("amount", e.target.value)}
              disabled={submitting}
            />
            {errors.amount && (
              <p className="text-[10px] text-red-400 mt-1">{errors.amount}</p>
            )}
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              გადახდის სტატუსი
            </label>
            <select
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none text-sm text-foreground focus:border-primary/40 transition"
              value={normalizePaymentStatus(form.paymentStatus)}
              onChange={(e) => update("paymentStatus", e.target.value)}
              disabled={submitting}
            >
              <option value="paid">გადახდილი</option>
              <option value="payable">გადასახდელი</option>
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              აღწერა <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              placeholder="მაგ: Facebook რეკლამა, ოქტომბრის ქირა"
              className={`w-full bg-input border rounded-xl px-4 py-3 outline-none text-sm text-foreground transition ${
                errors.description ? "border-red-500" : "border-border focus:border-primary/40"
              }`}
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              disabled={submitting}
            />
            {errors.description && (
              <p className="text-[10px] text-red-400 mt-1">{errors.description}</p>
            )}
          </div>

          {!recurring && (
            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                მომწოდებელი / კონტრაგენტი
              </label>
              <select
                className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none text-sm text-foreground focus:border-primary/40 transition"
                value={form.supplierId || ""}
                onChange={(e) => handleSupplierChange(e.target.value)}
                disabled={submitting}
              >
                <option value="">ხელით შეყვანილი / არჩეული არ არის</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Vendor */}
          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              მიმღები / კონტრაგენტი
            </label>
            <input
              type="text"
              placeholder="მაგ: Meta, სააგენტო X"
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
              value={form.vendor}
              onChange={(e) => update("vendor", e.target.value)}
              disabled={submitting}
            />
          </div>

          {/* Date/Frequency */}
          {recurring ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  სიხშირე
                </label>
                <select
                  className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                  value={form.frequency}
                  onChange={(e) => update("frequency", e.target.value)}
                  disabled={submitting}
                >
                  {Object.entries(FREQUENCY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  დაწყების თარიღი
                </label>
                <input
                  type="date"
                  className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground font-mono transition"
                  value={form.startDate}
                  onChange={(e) => {
                    update("startDate", e.target.value);
                    update("nextDueDate", e.target.value);
                  }}
                  disabled={submitting}
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                ხარჯის თარიღი
              </label>
              <input
                type="date"
                className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground font-mono transition"
                value={form.date}
                onChange={(e) => update("date", e.target.value)}
                disabled={submitting}
              />
            </div>
          )}

          {/* Note */}
          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              შენიშვნა
            </label>
            <textarea
              rows={2}
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground resize-none transition"
              value={form.note}
              onChange={(e) => update("note", e.target.value)}
              disabled={submitting}
            />
          </div>

          {errors.submit && (
            <p className="text-sm text-red-400 flex items-center gap-2">
              <AlertCircle size={14} /> {errors.submit}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-6 border-t border-border bg-card">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={submitting}
          >
            გაუქმება
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 min-w-[140px] justify-center"
          >
            {submitting ? (
              <><Loader2 size={14} className="animate-spin" /> შენახვა...</>
            ) : (
              <><CheckCircle2 size={14} /> {expense ? "განახლება" : "დამატება"}</>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ───── COGS DETAIL MODAL ───────────────────────────────── */
function CogsDetailModal({ entry, suppliers = [], onClose }) {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-surface border border-border rounded-3xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
              <Layers size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">თვითღირებულების ხარჯი</h2>
              <p className="text-[10px] text-muted-foreground font-mono">
                COGS-{String(entry.id).slice(-8).toUpperCase()}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-card rounded-lg transition"
          >
            <X size={18} className="text-muted-foreground" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Info banner */}
          <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-3 flex gap-2">
            <Info size={14} className="text-blue-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-foreground/80">
              ეს არის შესყიდვის ერთეულის სრული ღირებულება. უკვე ჩაითვალა პროდუქტის თვითღირებულებაში (WAC).
            </p>
          </div>

          {/* Details */}
          <div className="space-y-3">
            <div className="flex justify-between items-center py-2">
              <span className="text-xs text-muted-foreground">თარიღი</span>
              <span className="font-mono text-sm text-foreground">{formatDate(entry.date)}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-t border-border">
              <span className="text-xs text-muted-foreground">პროდუქტი</span>
              <span className="text-sm text-foreground font-medium">{entry.productName}</span>
            </div>
            {entry.qty > 0 && (
              <div className="flex justify-between items-center py-2 border-t border-border">
                <span className="text-xs text-muted-foreground">რაოდენობა × ფასი</span>
                <span className="font-mono text-sm text-foreground">
                  {entry.qty} × ₾{entry.unitPrice.toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center py-2 border-t border-border">
              <span className="text-xs text-muted-foreground">მომწოდებელი</span>
              <span className="text-sm text-foreground">
                {getSupplierNameForExpense(entry, suppliers) || "—"}
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-t border-border">
              <span className="text-xs text-muted-foreground">შესყიდვის ID</span>
              <span className="font-mono text-xs text-muted-foreground">
                PUR-{String(entry.purchaseId).slice(-8).toUpperCase()}
              </span>
            </div>

            {/* Total */}
            <div className="flex justify-between items-center py-3 pt-4 border-t border-border-strong">
              <span className="text-sm font-bold text-foreground">სრული ღირებულება</span>
              <span className="font-mono text-lg font-black text-blue-400">
                {formatCurrency(entry.amount)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 p-6 border-t border-border bg-card">
          <Button onClick={onClose}>დახურვა</Button>
        </div>
      </div>
    </div>
  );
}

/* ───── MAIN ────────────────────────────────────────────── */
export default function Expenses() {
  const {
    expenses,
    recurring,
    addExpense,
    updateExpense,
    deleteExpense,
    addRecurring,
    updateRecurring,
    deleteRecurring,
    toggleRecurring,
    generateDueExpenses,
    getExpenseStats,
    loading,
    error,
    refresh,
  } = useExpenses();

  const { purchases, vendors: suppliers = [] } = useFinancial();

  const [tab, setTab] = useState("expenses");
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [editingItem, setEditingItem] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [generateMessage, setGenerateMessage] = useState("");
  const [cogsDetailEntry, setCogsDetailEntry] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  /* ───── COGS — Cost of Goods Sold (read-only) ────────── */
  // ყოველი purchase-ის item-ის სრული ღირებულება (base + დამატებითი ხარჯი)
  const cogsEntries = useMemo(() => {
    const entries = [];
    purchases.forEach((p) => {
      (p.items || []).forEach((item, idx) => {
        const productName = item.item || item.product || "უცნობი";
        const vendor = p.vendor || "—";
        const date = p.date;
        const purchaseId = p.id;

        const qty = parseNumber(item.qty);
        const unitPrice = parseNumber(item.price);
        const baseCost = qty * unitPrice;

        // დამატებითი ხარჯი
        let additionalTotal = 0;
        const additionalLabels = [];
        if (Array.isArray(item.additionalCosts) && item.additionalCosts.length > 0) {
          item.additionalCosts.forEach((c) => {
            const amount = parseNumber(c.amount);
            additionalTotal += amount;
            if (amount > 0 && (c.label || c.type)) {
              additionalLabels.push(c.label || c.type);
            }
          });
        } else {
          additionalTotal = parseNumber(item.additionalCostsTotal);
        }

        const totalCost = baseCost + additionalTotal;
        if (totalCost <= 0) return;

        entries.push({
          id: `${p.id}-${idx}`,
          purchaseId,
          supplierId: p.supplierId || p.supplier_id || null,
          date,
          productName,
          vendor,
          qty,
          unitPrice,
          baseCost,
          additionalTotal,
          additionalLabels,
          amount: totalCost, // სრული თანხა
        });
      });
    });
    return entries.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [purchases]);

  const cogsStats = useMemo(() => {
    const now = new Date();
    const thisMonth = cogsEntries.filter((e) => {
      const d = new Date(e.date);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const totalThisMonth = thisMonth.reduce((s, e) => s + e.amount, 0);
    const totalAllTime = cogsEntries.reduce((s, e) => s + e.amount, 0);
    return {
      count: cogsEntries.length,
      thisMonthCount: thisMonth.length,
      totalThisMonth,
      totalAllTime,
    };
  }, [cogsEntries]);

  /* ───── FILTERED ─────────────────────────────────────── */
  const filteredExpenses = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return expenses
      .filter((e) => {
        if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
        if (!term) return true;
        return `${e.description} ${getSupplierNameForExpense(e, suppliers)} ${e.vendor} ${e.note}`
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [expenses, suppliers, searchTerm, categoryFilter]);

  const filteredRecurring = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return recurring
      .filter((r) => {
        if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
        if (!term) return true;
        return `${r.description} ${r.vendor}`.toLowerCase().includes(term);
      })
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return new Date(a.nextDueDate) - new Date(b.nextDueDate);
      });
  }, [recurring, searchTerm, categoryFilter]);

  const filteredCogs = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return cogsEntries;
    return cogsEntries.filter((e) =>
      `${e.productName} ${getSupplierNameForExpense(e, suppliers)} ${e.vendor} ${e.additionalLabels.join(" ")}`
        .toLowerCase()
        .includes(term)
    );
  }, [cogsEntries, suppliers, searchTerm]);

  /* ───── PAGINATION ────────────────────────────────────── */
  const activeList = tab === "expenses" ? filteredExpenses : tab === "cogs" ? filteredCogs : null;
  const totalPages = activeList ? Math.max(1, Math.ceil(activeList.length / ITEMS_PER_PAGE)) : 1;
  const paginatedExpenses = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredExpenses.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredExpenses, currentPage]);

  const paginatedCogs = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredCogs.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredCogs, currentPage]);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, categoryFilter, tab]);

  const stats = useMemo(() => getExpenseStats(), [getExpenseStats]);

  const handleOpenModal = useCallback((item = null) => {
    setEditingItem(item);
    setModalOpen(true);
  }, []);

  const handleSubmit = useCallback(async (data) => {
    const isRecurring = tab === "recurring";
    if (editingItem) {
      if (isRecurring) updateRecurring(editingItem.id, data);
      else updateExpense(editingItem.id, data);
    } else {
      if (isRecurring) addRecurring(data);
      else addExpense(data);
    }
  }, [tab, editingItem, addExpense, updateExpense, addRecurring, updateRecurring]);

  const confirmDelete = useCallback(async () => {
    if (!deleteConfirm) return;
    if (deleteConfirm._type === "recurring") {
      await deleteRecurring(deleteConfirm.id);
    } else {
      await deleteExpense(deleteConfirm.id);
    }
    setDeleteConfirm(null);
  }, [deleteConfirm, deleteExpense, deleteRecurring]);

  const handleGenerate = useCallback(async () => {
    const result = await generateDueExpenses();
    if (result.generated > 0) {
      setGenerateMessage(`✓ დაგენერირდა ${result.generated} ხარჯი`);
    } else {
      setGenerateMessage("—  due ხარჯი არ არის");
    }
    setTimeout(() => setGenerateMessage(""), 3000);
  }, [generateDueExpenses]);

  if (loading && !expenses.length && !recurring.length) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-center">
          <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-3" />
          <p className="text-red-400">{error}</p>
          <Button onClick={refresh} className="mt-3">
            განახლება
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">ხარჯები</h1>
          <p className="text-sm text-muted-foreground mt-1">
            ოპერაციული ხარჯების მართვა და თვითღირებულების კონტროლი
          </p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          {generateMessage && (
            <span className="text-xs text-green-400">{generateMessage}</span>
          )}
          {stats.dueSoonCount > 0 && (
            <button
              onClick={handleGenerate}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 text-orange-400 text-sm font-medium transition"
            >
              <RefreshCw size={14} /> გენერაცია ({stats.dueSoonCount})
            </button>
          )}
          <Button variant="outline" className="flex items-center gap-2">
            <Download size={16} /> ექსპორტი
          </Button>
          {tab !== "cogs" && (
            <Button
              onClick={() => handleOpenModal()}
              className="flex items-center gap-2"
            >
              <Plus size={16} /> {tab === "recurring" ? "რეგულარული" : "ხარჯი"}
            </Button>
          )}
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="ოპერაციული (თვე)"
          value={formatCurrency(stats.totalThisMonth)}
          icon={Wallet}
          color="red"
          subtitle={`${stats.thisMonthCount} ჩანაწერი`}
        />
        <KpiCard
          title="თვითღირებულებაში (თვე)"
          value={formatCurrency(cogsStats.totalThisMonth)}
          icon={Layers}
          color="blue"
          subtitle={`${cogsStats.thisMonthCount} ხარჯი • COGS-ში`}
        />
        <KpiCard
          title="რეგულარული (თვე)"
          value={formatCurrency(stats.recurringMonthlyForecast)}
          icon={Repeat}
          color="purple"
          subtitle={`${stats.activeRecurringCount} აქტიური`}
        />
        <KpiCard
          title="Due ≤ 7 დღე"
          value={stats.dueSoonCount}
          icon={Clock}
          color="orange"
          subtitle={stats.dueSoonCount > 0 ? "მოსალოდნელი" : "არ არის"}
        />
      </div>

      {/* INFO BANNER for COGS context */}
      {cogsStats.count > 0 && (
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-2xl p-4 flex items-start gap-3">
          <div className="p-2 rounded-lg bg-blue-500/10 shrink-0">
            <Info className="text-blue-400" size={14} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">
              თვითღირებულებაში შემავალი ხარჯები ცალკეა გამოტანილი
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              ეს ხარჯები (ტრანსპორტი, მონტაჟი, საბაჟო და ა.შ.) უკვე ჩაერთვებიან პროდუქტის თვითღირებულებაში (WAC),
              ამიტომ ცალკე KPI-ად <strong className="text-foreground">არ ემატება</strong> ოპერაციულ ხარჯებს.
              <button
                onClick={() => setTab("cogs")}
                className="ml-1 text-blue-400 hover:opacity-80 font-medium"
              >
                დეტალურად ნახვა →
              </button>
            </p>
          </div>
        </div>
      )}

      {/* TABS */}
      <div className="flex border-b border-border overflow-x-auto">
        {[
          { id: "expenses", label: "ცალკეული ხარჯები", icon: Receipt, count: expenses.length },
          { id: "recurring", label: "რეგულარული", icon: Repeat, count: recurring.length },
          { id: "cogs", label: "თვითღირებულებაში", icon: Layers, count: cogsEntries.length },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setSearchTerm("");
                setCategoryFilter("all");
              }}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition border-b-2 -mb-px whitespace-nowrap ${
                tab === t.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon size={14} /> {t.label}
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                tab === t.id ? "bg-primary/20 text-primary" : "bg-surface text-muted-foreground"
              }`}>
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* FILTERS — only on expenses & recurring */}
      {tab !== "cogs" ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[250px]">
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              placeholder="ძებნა..."
              className="w-full bg-card border border-border rounded-xl py-2.5 pl-11 pr-4 outline-none focus:border-primary/40 text-sm text-foreground"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-1 flex-wrap bg-card border border-border rounded-xl p-1">
            <button
              onClick={() => setCategoryFilter("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                categoryFilter === "all"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-surface"
              }`}
            >
              ყველა
            </button>
            {Object.entries(EXPENSE_CATEGORIES).map(([k, cat]) => {
              const Icon = CATEGORY_ICON_MAP[k] || Package;
              return (
                <button
                  key={k}
                  onClick={() => setCategoryFilter(k)}
                  className={`p-1.5 rounded-lg transition ${
                    categoryFilter === k
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-surface hover:text-foreground"
                  }`}
                  title={cat.label}
                >
                  <Icon size={14} />
                </button>
              );
            })}
          </div>

          {(searchTerm || categoryFilter !== "all") && (
            <Button
              variant="outline"
              onClick={() => {
                setSearchTerm("");
                setCategoryFilter("all");
              }}
              className="flex items-center gap-2"
            >
              <FilterX size={14} /> გასუფთავება
            </Button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className="relative flex-1 min-w-[250px]">
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              placeholder="ძებნა პროდუქტი / მომწოდებელი..."
              className="w-full bg-card border border-border rounded-xl py-2.5 pl-11 pr-4 outline-none focus:border-primary/40 text-sm text-foreground"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {searchTerm && (
            <Button
              variant="outline"
              onClick={() => setSearchTerm("")}
              className="flex items-center gap-2"
            >
              <FilterX size={14} /> გასუფთავება
            </Button>
          )}
        </div>
      )}

      {/* CONTENT */}
      {tab === "expenses" ? (
        <ExpensesTable
          items={paginatedExpenses}
          total={filteredExpenses.length}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          onEdit={handleOpenModal}
          onDelete={(item) => setDeleteConfirm({ ...item, _type: "expense" })}
          suppliers={suppliers}
          emptyLabel={
            searchTerm || categoryFilter !== "all"
              ? "შედეგი არ მოიძებნა"
              : "ხარჯები არ არის დამატებული"
          }
          onAddNew={() => handleOpenModal()}
          hasFilters={!!searchTerm || categoryFilter !== "all"}
        />
      ) : tab === "recurring" ? (
        <RecurringList
          items={filteredRecurring}
          onEdit={handleOpenModal}
          onDelete={(item) => setDeleteConfirm({ ...item, _type: "recurring" })}
          onToggle={toggleRecurring}
          emptyLabel={
            searchTerm || categoryFilter !== "all"
              ? "შედეგი არ მოიძებნა"
              : "რეგულარული ხარჯები არ არის"
          }
          onAddNew={() => handleOpenModal()}
        />
      ) : (
        <CogsTable
          items={paginatedCogs}
          total={filteredCogs.length}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          onView={setCogsDetailEntry}
          suppliers={suppliers}
          stats={cogsStats}
          hasFilters={!!searchTerm}
        />
      )}

      {/* MODALS */}
      {modalOpen && (
        <ExpenseModal
          expense={editingItem}
          recurring={tab === "recurring"}
          onClose={() => {
            setModalOpen(false);
            setEditingItem(null);
          }}
          onSubmit={handleSubmit}
          suppliers={suppliers}
        />
      )}

      {cogsDetailEntry && (
        <CogsDetailModal
          entry={cogsDetailEntry}
          suppliers={suppliers}
          onClose={() => setCogsDetailEntry(null)}
        />
      )}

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
                <h3 className="font-bold text-foreground">დაადასტურეთ წაშლა</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  <strong className="text-foreground">{deleteConfirm.description}</strong>
                  {deleteConfirm._type === "recurring" && " (რეგულარული)"}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-border">
              <Button
                variant="outline"
                onClick={() => setDeleteConfirm(null)}
              >
                გაუქმება
              </Button>
              <Button
                onClick={confirmDelete}
                variant="danger"
              >
                წაშლა
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───── EXPENSES TABLE ──────────────────────────────────── */
function ExpensesTable({
  items,
  total,
  currentPage,
  totalPages,
  onPageChange,
  onEdit,
  onDelete,
  suppliers = [],
  emptyLabel,
  onAddNew,
  hasFilters,
}) {
  if (items.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl p-12 text-center">
        <Receipt className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
        {!hasFilters && (
          <Button
            onClick={onAddNew}
            className="mt-4 inline-flex items-center gap-2"
          >
            <Plus size={14} /> დამატება
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <thead className="bg-surface border-b border-border">
            <tr>
              <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                ხარჯის ID
              </th>
              <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                კატეგორია
              </th>
              <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                აღწერა
              </th>
              <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                მიმღები
              </th>
              <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                თარიღი
              </th>
              <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                თანხა
              </th>
              <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                მოქმედება
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((e) => {
              const cat = EXPENSE_CATEGORIES[e.category] || EXPENSE_CATEGORIES.other;
              return (
                <tr key={e.id} className="group hover:bg-surface transition">
                  <td className="px-6 py-4">
                    <span className="font-mono text-xs text-foreground font-medium">
                      EXP-{String(e.id).slice(-8).toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <CategoryIcon category={e.category} size={12} />
                      <span className="text-sm text-foreground">{cat.label}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-foreground">
                      {e.description}
                    </div>
                    {e.note && (
                      <div className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                        {e.note}
                      </div>
                    )}
                    {e.recurringId && (
                      <span className="text-[9px] text-primary mt-1 inline-flex items-center gap-1">
                        <Repeat size={9} /> ავტო
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-muted-foreground">
                    {getSupplierNameForExpense(e, suppliers) || "—"}
                  </td>
                  <td className="px-6 py-4 text-xs font-mono text-muted-foreground whitespace-nowrap">
                    {formatDate(e.date)}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${getPaymentStatusClassName(e.paymentStatus)}`}>
                      {getPaymentStatusLabel(e.paymentStatus)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <span className="font-mono font-bold text-red-400">
                      - {formatCurrency(e.amount)}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                      <button
                        onClick={() => onEdit(e)}
                        className="p-2 text-muted-foreground hover:text-yellow-400 hover:bg-card rounded-lg transition"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => onDelete(e)}
                        className="p-2 text-muted-foreground hover:text-red-400 hover:bg-card rounded-lg transition"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
        onPageChange={onPageChange}
      />
    </div>
  );
}

/* ───── COGS TABLE (read-only) ──────────────────────────── */
function CogsTable({ items, total, currentPage, totalPages, onPageChange, onView, suppliers = [], stats, hasFilters }) {
  if (items.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl p-12 text-center">
        <Layers className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">
          {hasFilters ? "შედეგი არ მოიძებნა" : "თვითღირებულებაში შემავალი ხარჯები არ არის"}
        </p>
        <p className="text-[11px] text-muted-foreground/70 mt-2">
          ისინი ავტომატურად დაგროვდება შესყიდვების დროს — დამატებითი ხარჯების ველში
        </p>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Top banner with totals */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-blue-500/5">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-blue-500/10">
            <Layers className="text-blue-400" size={14} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">თვითღირებულებაში შემავალი</h3>
            <p className="text-[10px] text-muted-foreground">
              read-only • COGS-ში ჩათვლილი
            </p>
          </div>
        </div>
        <div className="flex items-center gap-6 text-right">
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">ამ თვეში</p>
            <p className="font-mono font-bold text-blue-400">
              {formatCurrency(stats.totalThisMonth)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">ჯამი</p>
            <p className="font-mono font-bold text-foreground">
              {formatCurrency(stats.totalAllTime)}
            </p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <thead className="bg-surface border-b border-border">
            <tr>
              <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                COGS ID
              </th>
              <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                პროდუქტი
              </th>
              <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                მომწოდებელი
              </th>
              <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                თარიღი
              </th>
              <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                ჯამი
              </th>
              <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                მოქმედება
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((e) => (
              <tr key={e.id} className="group hover:bg-surface transition cursor-pointer" onClick={() => onView(e)}>
                <td className="px-6 py-4">
                  <span className="font-mono text-xs text-foreground font-medium">
                    COGS-{String(e.id).slice(-8).toUpperCase()}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-blue-500/10">
                      <ShoppingBag className="text-blue-400" size={12} />
                    </div>
                    <div>
                      <p className="text-sm text-foreground font-medium">{e.productName}</p>
                      {e.qty > 0 && (
                        <p className="text-[10px] text-muted-foreground">
                          {e.qty} × ₾{e.unitPrice.toFixed(2)}
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-muted-foreground truncate max-w-[200px]">
                  {getSupplierNameForExpense(e, suppliers) || "—"}
                </td>
                <td className="px-6 py-4 text-xs font-mono text-muted-foreground whitespace-nowrap">
                  {formatDate(e.date)}
                </td>
                <td className="px-6 py-4">
                  <span className="inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold bg-green-500/10 text-green-400 border-green-500/20">
                    გადახდილი
                  </span>
                </td>
                <td className="px-6 py-4 text-right whitespace-nowrap">
                  <span className="font-mono font-bold text-blue-400">
                    {formatCurrency(e.amount)}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex justify-end items-center opacity-0 group-hover:opacity-100 transition">
                    <button
                      onClick={(ev) => { ev.stopPropagation(); onView(e); }}
                      className="p-2 text-muted-foreground hover:text-blue-400 hover:bg-card rounded-lg transition"
                      title="დეტალურად"
                    >
                      <Eye size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
        onPageChange={onPageChange}
      />
    </div>
  );
}

/* ───── PAGINATION (reusable) ───────────────────────────── */
function Pagination({ currentPage, totalPages, total, onPageChange }) {
  return (
    <div className="flex flex-col md:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-border">
      <span className="text-xs text-muted-foreground">
        ნაჩვენებია {(currentPage - 1) * 10 + 1}-
        {Math.min(currentPage * 10, total)} / {total}
      </span>

      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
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
              onClick={() => onPageChange(pageNum)}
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
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage === totalPages}
          className="p-2 rounded-lg bg-surface hover:bg-border text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition"
        >
          <ArrowUpRight size={14} className="rotate-45" />
        </button>
      </div>
    </div>
  );
}

/* ───── RECURRING LIST ──────────────────────────────────── */
function RecurringList({ items, onEdit, onDelete, onToggle, emptyLabel, onAddNew }) {
  const today = new Date().toISOString().split("T")[0];

  if (items.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl p-12 text-center">
        <Repeat className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
        <Button
          onClick={onAddNew}
          className="mt-4 inline-flex items-center gap-2"
        >
          <Plus size={14} /> დამატება
        </Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {items.map((r) => {
        const cat = EXPENSE_CATEGORIES[r.category] || EXPENSE_CATEGORIES.other;
        const isDue = r.active && r.nextDueDate && r.nextDueDate <= today;

        return (
          <div
            key={r.id}
            className={`bg-card border rounded-2xl p-5 transition-all ${
              !r.active
                ? "opacity-50 border-border"
                : isDue
                ? "border-orange-500/40 bg-orange-500/[0.03]"
                : "border-border hover:border-border-strong"
            }`}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <CategoryIcon category={r.category} size={18} />
                <div className="min-w-0">
                  <h3 className="font-bold text-foreground truncate">{r.description}</h3>
                  <p className="text-[11px] text-muted-foreground">{cat.label}</p>
                </div>
              </div>
              <button
                onClick={() => onToggle(r.id)}
                className={`p-2 rounded-lg transition ${
                  r.active
                    ? "text-green-400 hover:bg-green-500/10"
                    : "text-muted-foreground hover:bg-surface"
                }`}
                title={r.active ? "პაუზა" : "გააქტიურება"}
              >
                {r.active ? <Play size={14} /> : <Pause size={14} />}
              </button>
            </div>

            <div className="space-y-2 text-xs mb-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">სიხშირე:</span>
                <span className="font-medium text-foreground">{FREQUENCY_LABELS[r.frequency]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">შემდეგი:</span>
                <span className={`font-mono ${
                  isDue ? "text-orange-400 font-bold" : "text-foreground"
                }`}>
                  {formatDate(r.nextDueDate)}
                </span>
              </div>
              {r.vendor && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">მიმღები:</span>
                  <span className="text-foreground truncate ml-2">{r.vendor}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-border">
              <span className="font-mono font-black text-red-400">
                {formatCurrency(r.amount)}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => onEdit(r)}
                  className="p-2 text-muted-foreground hover:text-yellow-400 hover:bg-surface rounded-lg transition"
                >
                  <Edit2 size={14} />
                </button>
                <button
                  onClick={() => onDelete(r)}
                  className="p-2 text-muted-foreground hover:text-red-400 hover:bg-surface rounded-lg transition"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
