import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  Plus,
  FileText,
  Download,
  FilterX,
  CheckCircle2,
  Clock,
  AlertCircle,
  Trash2,
  Eye,
  Edit2,
  Send,
  MoreVertical,
  TrendingUp,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { useInvoices } from "../context/InvoicesContext";
import Button from "../components/Button";

/* ───── UTILS ───────────────────────────────────────────── */
const formatCurrency = (v = 0) =>
  `₾ ${Number(v || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const invoiceTotal = (invoice = {}) => {
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  if (!items.length) return Number(invoice.total || 0);
  return items.reduce(
    (sum, item) => sum + Number(item.qty || 0) * Number(item.price || 0),
    0,
  );
};

const formatDate = (d) => {
  if (!d) return "—";
  const normalized = String(d).slice(0, 10);
  const [year, month, day] = normalized.split("-");
  if (!year || !month || !day) return String(d);
  return `${day}/${month}/${year}`;
};

const getLocalDateString = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const toLocalDate = (value) => {
  const [year, month, day] = String(value || "").split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

// ფერების ცოდნა avatar-ებისთვის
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
  const idx = str.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
};

/* ───── KPI CARD ────────────────────────────────────────── */
function KpiCard({ title, value, icon: Icon, color = "green", subtitle }) {
  const colorMap = {
    green:  { bg: "bg-green-500/10",  text: "text-success" },
    red:    { bg: "bg-red-500/10",    text: "text-danger" },
    white:  { bg: "bg-surface",       text: "text-foreground" },
    purple: { bg: "bg-primary/10", text: "text-primary" },
    orange: { bg: "bg-orange-500/10", text: "text-orange-400" },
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
        <p className="text-[10px] text-muted-foreground mt-1">{subtitle}</p>
      )}
    </div>
  );
}

/* ───── STATUS PILL ─────────────────────────────────────── */
function StatusPill({ status, isOverdue }) {
  if (isOverdue) {
    return (
      <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold border border-danger/30 bg-danger/10 text-danger">
        გადაცილებული
      </span>
    );
  }
  if (status === "paid") {
    return (
      <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold border border-success/30 bg-success/10 text-success">
        გადახდილი
      </span>
    );
  }
  return (
    <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold border border-warning/30 bg-warning/10 text-warning">
      მოსალოდნელი
    </span>
  );
}

/* ───── MAIN ────────────────────────────────────────────── */
export default function Invoices() {
  const { invoices, deleteInvoice, loading, error } = useInvoices();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | paid | unpaid | overdue
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const today = getLocalDateString();

  const isOverdue = (inv) => {
    if (inv.status === "paid") return false;
    if (!inv.dueDate) return false;
    return inv.dueDate < today;
  };

  /* ───── FILTERED + TAB COUNTS ─────────────────────────── */
  const { filtered, counts } = useMemo(() => {
    const all = invoices || [];
    const paid = all.filter((i) => i.status === "paid");
    const unpaid = all.filter((i) => i.status !== "paid");
    const overdue = unpaid.filter((i) => isOverdue(i));

    const counts = {
      all: all.length,
      paid: paid.length,
      unpaid: unpaid.length - overdue.length, // მოსალოდნელი (არ არის overdue)
      overdue: overdue.length,
    };

    let result = all;
    if (statusFilter === "paid") result = paid;
    else if (statusFilter === "unpaid") result = unpaid.filter((i) => !isOverdue(i));
    else if (statusFilter === "overdue") result = overdue;

    if (query.trim()) {
      const q = query.toLowerCase().trim();
      result = result.filter((inv) => {
        const clientName = inv.client?.company?.toLowerCase() || "";
        const invoiceId = String(inv.id || "").toLowerCase();
        const email = inv.client?.email?.toLowerCase() || "";
        return (
          clientName.includes(q) || invoiceId.includes(q) || email.includes(q)
        );
      });
    }

    return { filtered: result, counts };
  }, [invoices, query, statusFilter, today]);

  /* ───── STATS ─────────────────────────────────────────── */
  const stats = useMemo(() => {
    const paidTotal = invoices
      .filter((i) => i.status === "paid")
      .reduce((s, i) => s + invoiceTotal(i), 0);

    const expectedTotal = invoices
      .filter((i) => i.status !== "paid")
      .reduce((s, i) => s + invoiceTotal(i), 0);

    return {
      paidTotal,
      expectedTotal,
      total: invoices.length,
    };
  }, [invoices]);

  /* ───── PAGINATION ────────────────────────────────────── */
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(start, start + ITEMS_PER_PAGE);
  }, [filtered, currentPage]);

  // reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, query]);

  const handleDelete = async (id) => {
    if (window.confirm("ნამდვილად გსურთ ამ ინვოისის წაშლა?")) {
      try {
        await deleteInvoice(id);
      } catch (err) {
        console.error("Failed to delete invoice:", err);
      }
    }
  };

  const tabs = [
    { key: "all", label: "ყველა", count: counts.all },
    { key: "unpaid", label: "მოსალოდნელი", count: counts.unpaid },
    { key: "paid", label: "გადახდილი", count: counts.paid },
    { key: "overdue", label: "გადაცილებული", count: counts.overdue },
  ];

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* ───── HEADER ─────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">ინვოისები</h1>
          <p className="text-sm text-muted-foreground mt-1">
            აქ ნახავთ ყველა ინვოისს და მათ სტატუსს
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link to="/invoices/new">
            <Button className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2">
              <Plus size={16} /> ინვოისი
            </Button>
          </Link>
          <Button className="bg-card border border-border hover:bg-border text-foreground flex items-center gap-2">
            <FileText size={16} /> ექსპორტი
          </Button>
        </div>
      </div>

      {/* ───── KPI CARDS (3) ──────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard
          title="მიღებული"
          value={formatCurrency(stats.paidTotal)}
          icon={CheckCircle2}
          color="green"
          subtitle={`${counts.paid} ინვოისი`}
        />
        <KpiCard
          title="მოსალოდნელი"
          value={formatCurrency(stats.expectedTotal)}
          icon={Clock}
          color="orange"
          subtitle={`${counts.unpaid + counts.overdue} ინვოისი${counts.overdue > 0 ? ` (${counts.overdue} გადაცილებული)` : ""}`}
        />
        <KpiCard
          title="სულ რაოდენობა"
          value={stats.total}
          icon={FileText}
          color="purple"
          subtitle={`გენერირებული`}
        />
      </div>

      {/* ───── TABS ───────────────────────────────────────── */}
      <div className="flex border-b border-border overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setStatusFilter(t.key)}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition border-b-2 -mb-px whitespace-nowrap ${
              statusFilter === t.key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
            <span className={`text-xs px-2 py-0.5 rounded-full ${
              statusFilter === t.key ? "bg-primary/15 text-primary" : "bg-surface text-muted-foreground"
            }`}>
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* ───── SEARCH + FILTERS ───────────────────────────── */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            placeholder="ძებნა..."
            className="w-full bg-input border border-border rounded-xl py-2.5 pl-11 pr-4 outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 text-sm text-foreground placeholder:text-subtle"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {(query || statusFilter !== "all") && (
          <Button
            onClick={() => {
              setQuery("");
              setStatusFilter("all");
            }}
            className="bg-card border border-border hover:bg-border text-muted-foreground flex items-center gap-2"
          >
            <FilterX size={14} /> გასუფთავება
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger flex items-center gap-2">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* ───── TABLE ──────────────────────────────────────── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-surface border-b border-border">
              <tr>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  # / ინვოისი
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  კლიენტი
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  თარიღი
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  ვადა
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  სტატუსი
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
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-16 text-center text-muted-foreground text-sm">
                    იტვირთება...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3 text-muted-foreground">
                      <FileText size={40} className="opacity-20" />
                      <p className="text-sm">ინვოისი არ მოიძებნა</p>
                      {(query || statusFilter !== "all") && (
                        <button
                          onClick={() => {
                            setQuery("");
                            setStatusFilter("all");
                          }}
                          className="text-xs text-primary hover:text-primary mt-2"
                        >
                          გაუფთავება
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((inv) => {
                  const clientName = inv.client?.company || "უცნობი";
                  const clientEmail = inv.client?.email || "";
                  const initial = (clientName?.[0] || "?").toUpperCase();
                  const avatar = getAvatarColor(clientName);
                  const overdue = isOverdue(inv);
                  const createdDate = inv.issueDate || inv.date || inv.createdAt;
                  const dueDateObject = toLocalDate(inv.dueDate);
                  const todayObject = toLocalDate(today);
                  const daysUntilDue =
                    dueDateObject && todayObject
                      ? Math.ceil((dueDateObject - todayObject) / (1000 * 60 * 60 * 24))
                      : null;

                  return (
                    <tr
                      key={inv.id}
                      className={`group transition ${
                        overdue ? "bg-danger/5 hover:bg-danger/10" : "hover:bg-surface"
                      }`}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <FileText size={14} className="text-muted-foreground shrink-0" />
                          <span className="font-mono text-xs text-foreground font-medium">
                            {inv.invoiceNumber
                              ? `INV-${inv.invoiceNumber}`
                              : String(inv.id).startsWith("INV")
                              ? inv.id
                              : `INV-${inv.id}`}
                          </span>
                        </div>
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
                            {clientEmail && (
                              <p className="text-[10px] text-muted-foreground truncate">
                                {clientEmail}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-sm text-muted-foreground font-mono whitespace-nowrap">
                        {formatDate(createdDate)}
                      </td>

                      <td className="px-6 py-4 text-sm whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className={`font-mono ${overdue ? "text-danger" : "text-muted-foreground"}`}>
                            {formatDate(inv.dueDate)}
                          </span>
                          {daysUntilDue !== null && inv.status !== "paid" && (
                            <span className={`text-[10px] ${
                              daysUntilDue < 0
                                ? "text-danger font-bold"
                                : daysUntilDue <= 7
                                ? "text-warning"
                                : "text-muted-foreground"
                            }`}>
                              {daysUntilDue < 0
                                ? `DUE ${Math.abs(daysUntilDue)} დღე`
                                : daysUntilDue === 0
                                ? "დღეს"
                                : `${daysUntilDue} დღე`}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <StatusPill status={inv.status} isOverdue={overdue} />
                      </td>

                      <td className="px-6 py-4 text-right">
                        <span className={`font-mono font-bold ${
                          inv.status === "paid" ? "text-success" : overdue ? "text-danger" : "text-foreground"
                        }`}>
                          {formatCurrency(invoiceTotal(inv))}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex justify-end items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                          <Link to={`/invoices/${inv.id}`}>
                            <button
                              className="p-2 text-muted-foreground hover:text-foreground hover:bg-surface rounded-lg transition"
                              title="ნახვა"
                            >
                              <Eye size={14} />
                            </button>
                          </Link>
                          <Link to={`/invoices/${inv.id}`}>
                            <button
                              className="p-2 text-muted-foreground hover:text-warning hover:bg-surface rounded-lg transition"
                              title="რედაქტირება"
                            >
                              <Edit2 size={14} />
                            </button>
                          </Link>
                          <button
                            className="p-2 text-muted-foreground hover:text-info hover:bg-surface rounded-lg transition"
                            title="გაგზავნა"
                          >
                            <Send size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(inv.id)}
                            className="p-2 text-muted-foreground hover:text-danger hover:bg-surface rounded-lg transition"
                            title="წაშლა"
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

        {/* ───── PAGINATION ───────────────────────────────── */}
        {filtered.length > 0 && (
          <div className="flex flex-col md:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-border">
            <span className="text-xs text-muted-foreground">
              ნაჩვენებია {(currentPage - 1) * ITEMS_PER_PAGE + 1}-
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
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }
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
    </div>
  );
}
