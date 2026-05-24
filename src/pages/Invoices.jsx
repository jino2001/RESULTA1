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

/* â”€â”€â”€â”€â”€ UTILS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const formatCurrency = (v = 0) =>
  `â‚¾ ${Number(v || 0).toLocaleString(undefined, {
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
  if (!d) return "â€”";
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

// áƒ¤áƒ”áƒ áƒ”áƒ‘áƒ˜áƒ¡ áƒªáƒáƒ“áƒœáƒ avatar-áƒ”áƒ‘áƒ˜áƒ¡áƒ—áƒ•áƒ˜áƒ¡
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
  const idx = str.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
};

/* â”€â”€â”€â”€â”€ KPI CARD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function KpiCard({ title, value, icon: Icon, color = "green", subtitle }) {
  const colorMap = {
    green:  { bg: "bg-green-500/10",  text: "text-green-400" },
    red:    { bg: "bg-red-500/10",    text: "text-red-400" },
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

/* â”€â”€â”€â”€â”€ STATUS PILL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function StatusPill({ status, isOverdue }) {
  if (isOverdue) {
    return (
      <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold border border-red-500/30 bg-red-500/10 text-red-400">
        áƒ’áƒáƒ“áƒáƒªáƒ˜áƒšáƒ”áƒ‘áƒ£áƒšáƒ˜
      </span>
    );
  }
  if (status === "paid") {
    return (
      <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold border border-green-500/30 bg-green-500/5 text-green-400">
        áƒ’áƒáƒ“áƒáƒ®áƒ“áƒ˜áƒšáƒ˜
      </span>
    );
  }
  return (
    <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold border border-yellow-500/30 bg-yellow-500/5 text-yellow-400">
      áƒ›áƒáƒ¡áƒáƒšáƒáƒ“áƒœáƒ”áƒšáƒ˜
    </span>
  );
}

/* â”€â”€â”€â”€â”€ MAIN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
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

  /* â”€â”€â”€â”€â”€ FILTERED + TAB COUNTS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const { filtered, counts } = useMemo(() => {
    const all = invoices || [];
    const paid = all.filter((i) => i.status === "paid");
    const unpaid = all.filter((i) => i.status !== "paid");
    const overdue = unpaid.filter((i) => isOverdue(i));

    const counts = {
      all: all.length,
      paid: paid.length,
      unpaid: unpaid.length - overdue.length, // áƒ›áƒáƒ¡áƒáƒšáƒáƒ“áƒœáƒ”áƒšáƒ˜ (áƒáƒ  áƒáƒ áƒ˜áƒ¡ overdue)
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

  /* â”€â”€â”€â”€â”€ STATS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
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

  /* â”€â”€â”€â”€â”€ PAGINATION â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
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
    if (window.confirm("áƒœáƒáƒ›áƒ“áƒ•áƒ˜áƒšáƒáƒ“ áƒ’áƒ¡áƒ£áƒ áƒ— áƒáƒ› áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ˜áƒ¡ áƒ¬áƒáƒ¨áƒšáƒ?")) {
      try {
        await deleteInvoice(id);
      } catch (err) {
        console.error("Failed to delete invoice:", err);
      }
    }
  };

  const tabs = [
    { key: "all", label: "áƒ§áƒ•áƒ”áƒšáƒ", count: counts.all },
    { key: "unpaid", label: "áƒ›áƒáƒ¡áƒáƒšáƒáƒ“áƒœáƒ”áƒšáƒ˜", count: counts.unpaid },
    { key: "paid", label: "áƒ’áƒáƒ“áƒáƒ®áƒ“áƒ˜áƒšáƒ˜", count: counts.paid },
    { key: "overdue", label: "áƒ’áƒáƒ“áƒáƒªáƒ˜áƒšáƒ”áƒ‘áƒ£áƒšáƒ˜", count: counts.overdue },
  ];

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* â”€â”€â”€â”€â”€ HEADER â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ”áƒ‘áƒ˜</h1>
          <p className="text-sm text-muted-foreground mt-1">
            áƒáƒ¥ áƒœáƒáƒ®áƒáƒ•áƒ— áƒ§áƒ•áƒ”áƒšáƒ áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ¡ áƒ“áƒ áƒ›áƒáƒ— áƒ¡áƒ¢áƒáƒ¢áƒ£áƒ¡áƒ¡
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link to="/invoices/new">
            <Button className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2">
              <Plus size={16} /> áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ˜
            </Button>
          </Link>
          <Button className="bg-card border border-border hover:bg-border text-foreground flex items-center gap-2">
            <FileText size={16} /> áƒ”áƒ¥áƒ¡áƒžáƒáƒ áƒ¢áƒ˜
          </Button>
        </div>
      </div>

      {/* â”€â”€â”€â”€â”€ KPI CARDS (3) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard
          title="áƒ›áƒ˜áƒ¦áƒ”áƒ‘áƒ£áƒšáƒ˜"
          value={formatCurrency(stats.paidTotal)}
          icon={CheckCircle2}
          color="green"
          subtitle={`${counts.paid} áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ˜`}
        />
        <KpiCard
          title="áƒ›áƒáƒ¡áƒáƒšáƒáƒ“áƒœáƒ”áƒšáƒ˜"
          value={formatCurrency(stats.expectedTotal)}
          icon={Clock}
          color="orange"
          subtitle={`${counts.unpaid + counts.overdue} áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ˜${counts.overdue > 0 ? ` (${counts.overdue} áƒ’áƒáƒ“áƒáƒªáƒ˜áƒšáƒ”áƒ‘áƒ£áƒšáƒ˜)` : ""}`}
        />
        <KpiCard
          title="áƒ¡áƒ£áƒš áƒ áƒáƒáƒ“áƒ”áƒœáƒáƒ‘áƒ"
          value={stats.total}
          icon={FileText}
          color="purple"
          subtitle={`áƒ’áƒ”áƒœáƒ”áƒ áƒ˜áƒ áƒ”áƒ‘áƒ£áƒšáƒ˜`}
        />
      </div>

      {/* â”€â”€â”€â”€â”€ TABS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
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
              statusFilter === t.key ? "bg-primary/20 text-purple-300" : "bg-surface text-muted-foreground"
            }`}>
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* â”€â”€â”€â”€â”€ SEARCH + FILTERS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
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

        {(query || statusFilter !== "all") && (
          <Button
            onClick={() => {
              setQuery("");
              setStatusFilter("all");
            }}
            className="bg-card border border-border hover:bg-border text-muted-foreground flex items-center gap-2"
          >
            <FilterX size={14} /> áƒ’áƒáƒ¡áƒ£áƒ¤áƒ—áƒáƒ•áƒ”áƒ‘áƒ
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300 flex items-center gap-2">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* â”€â”€â”€â”€â”€ TABLE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-surface border-b border-border">
              <tr>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  # / áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ˜
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ—áƒáƒ áƒ˜áƒ¦áƒ˜
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ•áƒáƒ“áƒ
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ¡áƒ¢áƒáƒ¢áƒ£áƒ¡áƒ˜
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
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-16 text-center text-muted-foreground text-sm">
                    áƒ˜áƒ¢áƒ•áƒ˜áƒ áƒ—áƒ”áƒ‘áƒ...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3 text-muted-foreground">
                      <FileText size={40} className="opacity-20" />
                      <p className="text-sm">áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ˜ áƒáƒ  áƒ›áƒáƒ˜áƒ«áƒ”áƒ‘áƒœáƒ</p>
                      {(query || statusFilter !== "all") && (
                        <button
                          onClick={() => {
                            setQuery("");
                            setStatusFilter("all");
                          }}
                          className="text-xs text-primary hover:text-purple-300 mt-2"
                        >
                          áƒ’áƒáƒ£áƒ¤áƒ—áƒáƒ•áƒ”áƒ‘áƒ
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((inv) => {
                  const clientName = inv.client?.company || "áƒ£áƒªáƒœáƒáƒ‘áƒ˜";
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
                        overdue ? "bg-red-500/5 hover:bg-red-500/10" : "hover:bg-surface"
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
                          <span className={`font-mono ${overdue ? "text-red-400" : "text-muted-foreground"}`}>
                            {formatDate(inv.dueDate)}
                          </span>
                          {daysUntilDue !== null && inv.status !== "paid" && (
                            <span className={`text-[10px] ${
                              daysUntilDue < 0
                                ? "text-red-400 font-bold"
                                : daysUntilDue <= 7
                                ? "text-yellow-400"
                                : "text-muted-foreground"
                            }`}>
                              {daysUntilDue < 0
                                ? `DUE ${Math.abs(daysUntilDue)} áƒ“áƒ¦áƒ”`
                                : daysUntilDue === 0
                                ? "áƒ“áƒ¦áƒ”áƒ¡"
                                : `${daysUntilDue} áƒ“áƒ¦áƒ”`}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <StatusPill status={inv.status} isOverdue={overdue} />
                      </td>

                      <td className="px-6 py-4 text-right">
                        <span className={`font-mono font-bold ${
                          inv.status === "paid" ? "text-green-400" : overdue ? "text-red-400" : "text-foreground"
                        }`}>
                          {formatCurrency(invoiceTotal(inv))}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                          <Link to={`/invoices/${inv.id}`}>
                            <button
                              className="p-2 text-muted-foreground hover:text-foreground hover:bg-surface rounded-lg transition"
                              title="áƒœáƒáƒ®áƒ•áƒ"
                            >
                              <Eye size={14} />
                            </button>
                          </Link>
                          <Link to={`/invoices/${inv.id}`}>
                            <button
                              className="p-2 text-muted-foreground hover:text-yellow-400 hover:bg-surface rounded-lg transition"
                              title="áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ"
                            >
                              <Edit2 size={14} />
                            </button>
                          </Link>
                          <button
                            className="p-2 text-muted-foreground hover:text-blue-400 hover:bg-surface rounded-lg transition"
                            title="áƒ’áƒáƒ’áƒ–áƒáƒ•áƒœáƒ"
                          >
                            <Send size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(inv.id)}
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

        {/* â”€â”€â”€â”€â”€ PAGINATION â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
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
