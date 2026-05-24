import { useMemo, useState, useCallback, useEffect } from "react";
import {
  Search,
  Plus,
  Mail,
  Building2,
  Phone,
  MapPin,
  Edit2,
  Trash2,
  Eye,
  AlertCircle,
  Loader2,
  X,
  Download,
  FilterX,
  ArrowUpRight,
  Users,
  FileText,
  TrendingUp,
  Hash,
  Save,
} from "lucide-react";
import { useClients } from "../context/ClientsContext";
import { useFinancial } from "../context/FinancialContext";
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

const normalizeText = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s\u10A0-\u10FF]/gi, "");

const validateClientForm = (data) => {
  const errors = {};
  if (!data.company?.trim()) errors.company = "áƒ™áƒáƒ›áƒžáƒáƒœáƒ˜áƒ˜áƒ¡ áƒ¡áƒáƒ®áƒ”áƒšáƒ˜ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
  if (!data.code?.trim()) errors.code = "áƒ¡áƒáƒ˜áƒ“áƒ”áƒœáƒ¢áƒ˜áƒ¤áƒ˜áƒ™áƒáƒªáƒ˜áƒ áƒ™áƒáƒ“áƒ˜ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = "áƒáƒ áƒáƒ¡áƒ¬áƒáƒ áƒ˜ email áƒ¤áƒáƒ áƒ›áƒáƒ¢áƒ˜";
  }
  if (data.phone && !/^[\d\s+\-()]{7,}$/.test(data.phone)) {
    errors.phone = "áƒáƒ áƒáƒ¡áƒ¬áƒáƒ áƒ˜ áƒ¢áƒ”áƒšáƒ”áƒ¤áƒáƒœáƒ˜áƒ¡ áƒ¤áƒáƒ áƒ›áƒáƒ¢áƒ˜";
  }
  return errors;
};

const createInitialFormData = () => ({
  company: "",
  code: "",
  email: "",
  phone: "",
  address: "",
  contact: "",
  notes: "",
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
function KpiCard({ title, value, subtitle, icon: Icon, color = "purple" }) {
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
      {subtitle && <p className="text-[10px] text-muted-foreground mt-1">{subtitle}</p>}
    </div>
  );
}

/* â”€â”€â”€â”€â”€ MAIN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export default function Clients() {
  const { clients, addClient, updateClient, deleteClient, loading, error } = useClients();
  // sales-áƒ“áƒáƒœ áƒ•áƒ˜áƒ’áƒ”áƒ‘áƒ— áƒ‘áƒ áƒ£áƒœáƒ•áƒáƒ¡/áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜áƒ¡ áƒ áƒáƒáƒ“áƒ”áƒœáƒáƒ‘áƒáƒ¡ áƒ—áƒ˜áƒ—áƒ áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ–áƒ”
  const { sales } = useFinancial();

  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewMode, setIsViewMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(createInitialFormData());
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  /* â”€â”€â”€â”€â”€ ENRICH CLIENTS (sales-áƒ“áƒáƒœ totals) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const enrichedClients = useMemo(() => {
    return clients.map((c) => {
      const clientSales = sales.filter((s) => s.client === c.company);
      const totalAmount = clientSales.reduce((s, x) => s + parseNumber(x.amount), 0);
      const lastSale = clientSales.length > 0
        ? clientSales.sort((a, b) => new Date(b.date) - new Date(a.date))[0]
        : null;

      return {
        ...c,
        salesCount: clientSales.length,
        totalAmount,
        lastSaleDate: lastSale?.date,
      };
    });
  }, [clients, sales]);

  /* â”€â”€â”€â”€â”€ FILTERED â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const filteredClients = useMemo(() => {
    const term = normalizeText(searchTerm);
    if (!term) return enrichedClients;
    return enrichedClients.filter((c) => {
      const fields = [c.company, c.code, c.email, c.phone, c.address, c.contact];
      return fields.some((f) => normalizeText(f).includes(term));
    });
  }, [enrichedClients, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredClients.length / ITEMS_PER_PAGE));
  const paginatedClients = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredClients.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredClients, currentPage]);

  useEffect(() => { setCurrentPage(1); }, [searchTerm]);

  /* â”€â”€â”€â”€â”€ STATS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const stats = useMemo(() => {
    const total = enrichedClients.length;
    const totalRevenue = enrichedClients.reduce((s, c) => s + (c.totalAmount || 0), 0);
    const activeClients = enrichedClients.filter((c) => c.salesCount > 0).length;
    const avgRevenue = activeClients > 0 ? totalRevenue / activeClients : 0;

    return { total, totalRevenue, activeClients, avgRevenue };
  }, [enrichedClients]);

  /* â”€â”€â”€â”€â”€ FORM HANDLERS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const resetForm = useCallback(() => {
    setFormData(createInitialFormData());
    setEditingId(null);
    setIsViewMode(false);
    setFormErrors({});
  }, []);

  const openNewModal = useCallback(() => {
    resetForm();
    setIsModalOpen(true);
  }, [resetForm]);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    resetForm();
  }, [resetForm]);

  const handleView = useCallback((client) => {
    setFormData({
      company: client.company || "",
      code: client.code || "",
      email: client.email || "",
      phone: client.phone || "",
      address: client.address || "",
      contact: client.contact || "",
      notes: client.notes || "",
    });
    setEditingId(client.id);
    setIsViewMode(true);
    setIsModalOpen(true);
  }, []);

  const handleEdit = useCallback((client) => {
    setFormData({
      company: client.company || "",
      code: client.code || "",
      email: client.email || "",
      phone: client.phone || "",
      address: client.address || "",
      contact: client.contact || "",
      notes: client.notes || "",
    });
    setEditingId(client.id);
    setIsViewMode(false);
    setIsModalOpen(true);
  }, []);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormErrors({});

    const errors = validateClientForm(formData);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setSubmitting(false);
      return;
    }

    try {
      if (editingId) {
        await updateClient(editingId, formData);
      } else {
        await addClient(formData);
      }
      closeModal();
    } catch (err) {
      console.error("Failed to save client:", err);
      setFormErrors({ submit: err?.message || "áƒ¨áƒ”áƒªáƒ“áƒáƒ›áƒ áƒ¨áƒ”áƒœáƒáƒ®áƒ•áƒ˜áƒ¡áƒáƒ¡" });
    } finally {
      setSubmitting(false);
    }
  }, [formData, editingId, addClient, updateClient, closeModal]);

  const confirmDelete = useCallback(async () => {
    if (!deleteConfirm) return;
    try {
      await deleteClient(deleteConfirm.id);
      setDeleteConfirm(null);
    } catch (err) {
      console.error("Failed to delete client:", err);
    }
  }, [deleteConfirm, deleteClient]);

  /* â”€â”€â”€â”€â”€ ESC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") {
        if (deleteConfirm) setDeleteConfirm(null);
        else if (isModalOpen) closeModal();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [deleteConfirm, isModalOpen, closeModal]);

  /* â”€â”€â”€â”€â”€ LOADING / ERROR â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  if (loading && !clients.length) {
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
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ”áƒ‘áƒ˜</h1>
          <p className="text-sm text-muted-foreground mt-1">
            áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ”áƒ‘áƒ˜áƒ¡áƒ áƒ“áƒ áƒ™áƒáƒœáƒ¢áƒ áƒáƒ’áƒ”áƒœáƒ¢áƒ”áƒ‘áƒ˜áƒ¡ áƒ‘áƒáƒ–áƒ
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button className="bg-card border border-border hover:bg-border text-foreground flex items-center gap-2">
            <Download size={16} /> áƒ”áƒ¥áƒ¡áƒžáƒáƒ áƒ¢áƒ˜
          </Button>
          <Button
            onClick={openNewModal}
            className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2"
          >
            <Plus size={16} /> áƒáƒ®áƒáƒšáƒ˜ áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜
          </Button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="áƒ¡áƒ£áƒš áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ”áƒ‘áƒ˜"
          value={stats.total}
          icon={Users}
          color="blue"
          subtitle="áƒ‘áƒáƒ–áƒáƒ¨áƒ˜ áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ£áƒšáƒ˜"
        />
        <KpiCard
          title="áƒáƒ¥áƒ¢áƒ˜áƒ£áƒ áƒ˜"
          value={stats.activeClients}
          icon={Building2}
          color="green"
          subtitle="áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜áƒ“áƒáƒœ"
        />
        <KpiCard
          title="áƒ¡áƒ£áƒš áƒ‘áƒ áƒ£áƒœáƒ•áƒ"
          value={formatCurrency(stats.totalRevenue)}
          icon={TrendingUp}
          color="purple"
          subtitle="áƒ§áƒ•áƒ”áƒšáƒ áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ“áƒáƒœ"
        />
        <KpiCard
          title="áƒ¡áƒáƒ¨. áƒ‘áƒ áƒ£áƒœáƒ•áƒ"
          value={formatCurrency(stats.avgRevenue)}
          icon={FileText}
          color="orange"
          subtitle="áƒ—áƒ˜áƒ—áƒ áƒáƒ¥áƒ¢áƒ˜áƒ£áƒ  áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ–áƒ”"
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
            placeholder="áƒ«áƒ”áƒ‘áƒœáƒ (áƒ¡áƒáƒ®áƒ”áƒšáƒ˜, áƒ™áƒáƒ“áƒ˜, email)..."
            className="w-full bg-card border border-border rounded-xl py-2.5 pl-11 pr-4 outline-none focus:border-primary/40 text-sm text-foreground"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        {searchTerm && (
          <Button
            onClick={() => setSearchTerm("")}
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
                  áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜áƒ¡ ID
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ™áƒáƒ›áƒžáƒáƒœáƒ˜áƒ
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ¡áƒáƒ˜áƒ“. áƒ™áƒáƒ“áƒ˜
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ™áƒáƒœáƒ¢áƒáƒ¥áƒ¢áƒ˜
                </th>
                <th className="px-6 py-4 text-center text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜
                </th>
                <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ‘áƒ áƒ£áƒœáƒ•áƒ
                </th>
                <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ›áƒáƒ¥áƒ›áƒ”áƒ“áƒ”áƒ‘áƒ
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {paginatedClients.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3 text-muted-foreground">
                      <Building2 size={40} className="opacity-20" />
                      <p className="text-sm">
                        {searchTerm
                          ? `"${searchTerm}"-áƒ˜áƒ— áƒ¨áƒ”áƒ“áƒ”áƒ’áƒ˜ áƒáƒ  áƒ›áƒáƒ˜áƒ«áƒ”áƒ‘áƒœáƒ`
                          : "áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ”áƒ‘áƒ˜ áƒ¯áƒ”áƒ  áƒáƒ  áƒáƒ áƒ˜áƒ¡ áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ£áƒšáƒ˜"}
                      </p>
                      {!searchTerm && (
                        <Button
                          onClick={openNewModal}
                          className="bg-primary hover:bg-primary-hover mt-2"
                        >
                          <Plus size={14} className="mr-2" /> áƒžáƒ˜áƒ áƒ•áƒ”áƒšáƒ˜ áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedClients.map((c) => {
                  const initial = (c.company?.[0] || "?").toUpperCase();
                  const avatar = getAvatarColor(c.company);

                  return (
                    <tr key={c.id} className="group hover:bg-surface transition">
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs text-foreground font-medium">
                          CLI-{String(c.id).slice(-8).toUpperCase()}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`h-9 w-9 rounded-full ${avatar.bg} ${avatar.text} flex items-center justify-center font-bold text-sm shrink-0`}>
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {c.company}
                            </p>
                            {c.address && (
                              <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1 mt-0.5">
                                <MapPin size={10} />
                                {c.address}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        {c.code ? (
                          <span className="font-mono text-xs text-muted-foreground">{c.code}</span>
                        ) : (
                          <span className="text-muted-foreground/30">â€”</span>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          {c.email && (
                            <a
                              href={`mailto:${c.email}`}
                              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition"
                            >
                              <Mail size={11} className="opacity-60" />
                              <span className="truncate max-w-[180px]">{c.email}</span>
                            </a>
                          )}
                          {c.phone && (
                            <a
                              href={`tel:${c.phone}`}
                              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition"
                            >
                              <Phone size={11} className="opacity-60" />
                              <span>{c.phone}</span>
                            </a>
                          )}
                          {!c.email && !c.phone && (
                            <span className="text-muted-foreground/30 text-xs">â€”</span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4 text-center">
                        {c.salesCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                            <FileText size={10} /> {c.salesCount}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/30 text-xs">0</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        {c.totalAmount > 0 ? (
                          <span className="font-mono font-bold text-green-400">
                            + {formatCurrency(c.totalAmount)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/30 font-mono text-xs">â€”</span>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                          <button
                            onClick={() => handleView(c)}
                            className="p-2 text-muted-foreground hover:text-foreground hover:bg-surface rounded-lg transition"
                            title="áƒœáƒáƒ®áƒ•áƒ"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            onClick={() => handleEdit(c)}
                            className="p-2 text-muted-foreground hover:text-yellow-400 hover:bg-surface rounded-lg transition"
                            title="áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(c)}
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
        {filteredClients.length > 0 && (
          <div className="flex flex-col md:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-border">
            <span className="text-xs text-muted-foreground">
              áƒœáƒáƒ©áƒ•áƒ”áƒœáƒ”áƒ‘áƒ˜áƒ {(currentPage - 1) * ITEMS_PER_PAGE + 1}-
              {Math.min(currentPage * ITEMS_PER_PAGE, filteredClients.length)} /{" "}
              {filteredClients.length}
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
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSubmit}
            className="bg-surface border border-border rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            {/* Header */}
            <div className="flex justify-between items-center p-6 border-b border-border sticky top-0 bg-surface z-10">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <Users size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-bold">
                    {isViewMode
                      ? "áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜áƒ¡ áƒ“áƒ”áƒ¢áƒáƒšáƒ”áƒ‘áƒ˜"
                      : editingId
                      ? "áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜áƒ¡ áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ"
                      : "áƒáƒ®áƒáƒšáƒ˜ áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜"}
                  </h3>
                  <p className="text-[10px] text-muted-foreground font-mono">
                    CLI-{editingId ? String(editingId).slice(-8).toUpperCase() : "NEW"}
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

            <div className="p-6 space-y-4">
              {/* Company */}
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
                  <Building2 size={11} /> áƒ™áƒáƒ›áƒžáƒáƒœáƒ˜áƒ˜áƒ¡ áƒ¡áƒáƒ®áƒ”áƒšáƒ˜ <span className="text-red-400">*</span>
                </label>
                {isViewMode ? (
                  <div className="p-3 bg-surface rounded-xl text-foreground">
                    {formData.company}
                  </div>
                ) : (
                  <>
                    <input
                      required
                      type="text"
                      placeholder="áƒ›áƒáƒ’: áƒ¨áƒžáƒ¡ áƒ™áƒáƒ›áƒžáƒáƒœáƒ˜áƒ"
                      className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm text-foreground ${
                        formErrors.company ? "border-red-500" : "border-border focus:border-primary/40"
                      }`}
                      value={formData.company}
                      onChange={(e) => {
                        setFormData({ ...formData, company: e.target.value });
                        if (formErrors.company) setFormErrors({ ...formErrors, company: null });
                      }}
                      disabled={submitting}
                    />
                    {formErrors.company && (
                      <p className="text-[10px] text-red-400 mt-1">{formErrors.company}</p>
                    )}
                  </>
                )}
              </div>

              {/* Code + Contact (2col) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
                    <Hash size={11} /> áƒ¡áƒáƒ˜áƒ“áƒ”áƒœáƒ¢. áƒ™áƒáƒ“áƒ˜ <span className="text-red-400">*</span>
                  </label>
                  {isViewMode ? (
                    <div className="p-3 bg-surface rounded-xl text-foreground font-mono">
                      {formData.code || "â€”"}
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        required
                        placeholder="áƒ›áƒáƒ’: 405123456"
                        className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm font-mono text-foreground ${
                          formErrors.code ? "border-red-500" : "border-border focus:border-primary/40"
                        }`}
                        value={formData.code}
                        onChange={(e) => {
                          setFormData({ ...formData, code: e.target.value });
                          if (formErrors.code) setFormErrors({ ...formErrors, code: null });
                        }}
                        disabled={submitting}
                      />
                      {formErrors.code && (
                        <p className="text-[10px] text-red-400 mt-1">{formErrors.code}</p>
                      )}
                    </>
                  )}
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
                    <Users size={11} /> áƒ¡áƒáƒ™áƒáƒœáƒ¢áƒáƒ¥áƒ¢áƒ áƒžáƒ˜áƒ áƒ˜
                  </label>
                  {isViewMode ? (
                    <div className="p-3 bg-surface rounded-xl text-foreground text-sm">
                      {formData.contact || "â€”"}
                    </div>
                  ) : (
                    <input
                      type="text"
                      placeholder="áƒ¡áƒáƒ®áƒ”áƒšáƒ˜ áƒ’áƒ•áƒáƒ áƒ˜"
                      className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                      value={formData.contact}
                      onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                      disabled={submitting}
                    />
                  )}
                </div>
              </div>

              {/* Email + Phone */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
                    <Mail size={11} /> áƒ”áƒš. áƒ¤áƒáƒ¡áƒ¢áƒ
                  </label>
                  {isViewMode ? (
                    <div className="p-3 bg-surface rounded-xl text-foreground text-sm">
                      {formData.email || "â€”"}
                    </div>
                  ) : (
                    <>
                      <input
                        type="email"
                        placeholder="info@example.ge"
                        className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm text-foreground ${
                          formErrors.email ? "border-red-500" : "border-border focus:border-primary/40"
                        }`}
                        value={formData.email}
                        onChange={(e) => {
                          setFormData({ ...formData, email: e.target.value });
                          if (formErrors.email) setFormErrors({ ...formErrors, email: null });
                        }}
                        disabled={submitting}
                      />
                      {formErrors.email && (
                        <p className="text-[10px] text-red-400 mt-1">{formErrors.email}</p>
                      )}
                    </>
                  )}
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
                    <Phone size={11} /> áƒ¢áƒ”áƒšáƒ”áƒ¤áƒáƒœáƒ˜
                  </label>
                  {isViewMode ? (
                    <div className="p-3 bg-surface rounded-xl text-foreground font-mono text-sm">
                      {formData.phone || "â€”"}
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        placeholder="+995 555 555 555"
                        className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm font-mono text-foreground ${
                          formErrors.phone ? "border-red-500" : "border-border focus:border-primary/40"
                        }`}
                        value={formData.phone}
                        onChange={(e) => {
                          setFormData({ ...formData, phone: e.target.value });
                          if (formErrors.phone) setFormErrors({ ...formErrors, phone: null });
                        }}
                        disabled={submitting}
                      />
                      {formErrors.phone && (
                        <p className="text-[10px] text-red-400 mt-1">{formErrors.phone}</p>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
                  <MapPin size={11} /> áƒ›áƒ˜áƒ¡áƒáƒ›áƒáƒ áƒ—áƒ˜
                </label>
                {isViewMode ? (
                  <div className="p-3 bg-surface rounded-xl text-foreground text-sm">
                    {formData.address || "â€”"}
                  </div>
                ) : (
                  <input
                    type="text"
                    placeholder="áƒ¥áƒáƒšáƒáƒ¥áƒ˜, áƒ¥áƒ£áƒ©áƒ, áƒœáƒáƒ›áƒ”áƒ áƒ˜"
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    disabled={submitting}
                  />
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ¨áƒ”áƒœáƒ˜áƒ¨áƒ•áƒœáƒ
                </label>
                {isViewMode ? (
                  <div className="p-3 bg-surface rounded-xl text-foreground text-sm">
                    {formData.notes || "â€”"}
                  </div>
                ) : (
                  <textarea
                    rows={2}
                    placeholder="áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ˜áƒ—áƒ˜ áƒ˜áƒœáƒ¤áƒáƒ áƒ›áƒáƒªáƒ˜áƒ..."
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground resize-none transition"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    disabled={submitting}
                  />
                )}
              </div>

              {formErrors.submit && (
                <p className="text-sm text-red-400 flex items-center gap-2">
                  <AlertCircle size={14} /> {formErrors.submit}
                </p>
              )}
            </div>

            {/* Footer */}
            {!isViewMode ? (
              <div className="flex justify-end gap-3 p-6 border-t border-border bg-surface">
                <Button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="bg-surface border border-border hover:bg-border text-muted-foreground"
                >
                  áƒ’áƒáƒ£áƒ¥áƒ›áƒ”áƒ‘áƒ
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2 min-w-[140px] justify-center"
                >
                  {submitting ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  {submitting ? "áƒ¨áƒ”áƒœáƒáƒ®áƒ•áƒ..." : editingId ? "áƒ’áƒáƒœáƒáƒ®áƒšáƒ”áƒ‘áƒ" : "áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ"}
                </Button>
              </div>
            ) : (
              <div className="flex justify-end gap-3 p-6 border-t border-border bg-surface">
                <Button
                  onClick={() => setIsViewMode(false)}
                  className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2"
                >
                  <Edit2 size={14} /> áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ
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
                  áƒ“áƒáƒ áƒ¬áƒ›áƒ£áƒœáƒ”áƒ‘áƒ£áƒšáƒ˜ áƒ®áƒáƒ áƒ—, áƒ áƒáƒ› áƒ’áƒ¡áƒ£áƒ áƒ—{" "}
                  <strong className="text-foreground">{deleteConfirm.company}</strong>-áƒ˜áƒ¡ áƒ¬áƒáƒ¨áƒšáƒ?
                  {deleteConfirm.salesCount > 0 && (
                    <span className="block mt-2 text-orange-400 text-xs">
                      âš  áƒáƒ› áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ—áƒáƒœ áƒáƒ áƒ˜áƒ¡ {deleteConfirm.salesCount} áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ
                    </span>
                  )}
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
