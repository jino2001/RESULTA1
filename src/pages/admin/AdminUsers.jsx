import { useEffect, useState, useMemo } from "react";
import {
  Users,
  Search,
  UserCheck,
  UserX,
  CheckCircle2,
  Ban,
  Mail,
  CreditCard,
  Calendar,
  FilterX,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import Button from "../../components/Button";

const AVATAR_COLORS = [
  { bg: "bg-purple-500/20", text: "text-purple-400" },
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

/* ───── KPI CARD ────────────────────────────────────────── */
function KpiCard({ title, value, subtitle, icon: Icon, color = "purple" }) {
  const colorMap = {
    green:  { bg: "bg-green-500/10",  text: "text-green-400" },
    red:    { bg: "bg-red-500/10",    text: "text-red-400" },
    purple: { bg: "bg-primary/10",    text: "text-primary" },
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

/* ───── MAIN ────────────────────────────────────────────── */
export default function AdminUsers() {
  const { refreshUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | active | inactive
  const [confirmAction, setConfirmAction] = useState(null); // { type, user }

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem("users") || "[]");
    setUsers(stored);
  }, []);

  const persist = (updatedUsers) => {
    localStorage.setItem("users", JSON.stringify(updatedUsers));
    setUsers(updatedUsers);
    refreshUser();
  };

  const activateUser = (id) => {
    const updated = users.map((u) =>
      u.id === id
        ? {
            ...u,
            subscription: {
              paid: true,
              status: "active",
              expiresAt: "2026-12-31",
            },
          }
        : u,
    );
    persist(updated);
    setConfirmAction(null);
  };

  const suspendUser = (id) => {
    const updated = users.map((u) =>
      u.id === id
        ? {
            ...u,
            subscription: {
              paid: false,
              status: "inactive",
              expiresAt: null,
            },
          }
        : u,
    );
    persist(updated);
    setConfirmAction(null);
  };

  /* ───── STATS ─────────────────────────────────────────── */
  const nonAdmins = useMemo(() => users.filter((u) => !u.isAdmin), [users]);

  const stats = useMemo(() => {
    const active = nonAdmins.filter((u) => u.subscription?.status === "active").length;
    const paid = nonAdmins.filter((u) => u.subscription?.paid).length;
    return {
      total: nonAdmins.length,
      active,
      inactive: nonAdmins.length - active,
      paid,
    };
  }, [nonAdmins]);

  /* ───── FILTERED ──────────────────────────────────────── */
  const filteredUsers = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return nonAdmins.filter((u) => {
      // status filter
      if (statusFilter === "active" && u.subscription?.status !== "active") return false;
      if (statusFilter === "inactive" && u.subscription?.status === "active") return false;
      // search
      if (!term) return true;
      const haystack = [u.name, u.email].join(" ").toLowerCase();
      return haystack.includes(term);
    });
  }, [nonAdmins, searchTerm, statusFilter]);

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* HEADER */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">მომხმარებლების მართვა</h1>
        <p className="text-sm text-muted-foreground mt-1">
          აქტივაცია, შეჩერება და subscription კონტროლი
        </p>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="სულ მომხმარებლები"
          value={stats.total}
          icon={Users}
          color="blue"
          subtitle="რეგისტრირებული"
        />
        <KpiCard
          title="აქტიური"
          value={stats.active}
          icon={UserCheck}
          color="green"
          subtitle="subscription ჩართული"
        />
        <KpiCard
          title="არააქტიური"
          value={stats.inactive}
          icon={UserX}
          color="yellow"
          subtitle="შეზღუდული წვდომა"
        />
        <KpiCard
          title="გადახდილი"
          value={stats.paid}
          icon={CreditCard}
          color="purple"
          subtitle="paid users"
        />
      </div>

      {/* FILTERS */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="ძებნა სახელით ან ელ. ფოსტით..."
            className="w-full bg-card border border-border rounded-xl py-2.5 pl-11 pr-4 outline-none focus:border-primary/40 text-sm text-foreground transition"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-1 bg-card border border-border rounded-xl p-1">
          {[
            { key: "all", label: "ყველა" },
            { key: "active", label: "აქტიური" },
            { key: "inactive", label: "არააქტიური" },
          ].map((opt) => (
            <button
              key={opt.key}
              onClick={() => setStatusFilter(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                statusFilter === opt.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {(searchTerm || statusFilter !== "all") && (
          <Button
            variant="outline"
            onClick={() => { setSearchTerm(""); setStatusFilter("all"); }}
            className="flex items-center gap-2"
          >
            <FilterX size={14} /> გასუფთავება
          </Button>
        )}
      </div>

      {/* TABLE */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-surface border-b border-border">
              <tr>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  მომხმარებლის ID
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  მომხმარებელი
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  ელ. ფოსტა
                </th>
                <th className="px-6 py-4 text-center text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  სტატუსი
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  გადახდა
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  ვადა
                </th>
                <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  მოქმედება
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3 text-muted-foreground">
                      <Users size={40} className="opacity-20" />
                      <p className="text-sm">
                        {searchTerm || statusFilter !== "all"
                          ? "ძებნის შედეგი არ მოიძებნა"
                          : "მომხმარებლები არ არის"}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isActive = u.subscription?.status === "active";
                  const isPaid = u.subscription?.paid;
                  const initial = (u.name?.[0] || u.email?.[0] || "?").toUpperCase();
                  const avatar = getAvatarColor(u.name || u.email);

                  return (
                    <tr key={u.id} className="group hover:bg-surface transition">
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs text-foreground font-medium">
                          USR-{String(u.id).slice(-8).toUpperCase()}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`h-9 w-9 rounded-full ${avatar.bg} ${avatar.text} flex items-center justify-center font-bold text-sm shrink-0`}>
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {u.name || "—"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Mail size={11} className="opacity-60" />
                          <span className="truncate max-w-[200px]">{u.email}</span>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          isActive
                            ? "bg-green-500/10 text-green-400 border-green-500/20"
                            : "bg-yellow-500/10 text-yellow-400 border-yellow-500/20"
                        }`}>
                          {isActive ? "აქტიური" : "არააქტიური"}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-xs">
                          {isPaid ? (
                            <>
                              <CheckCircle2 size={11} className="text-green-400" />
                              <span className="text-green-400 font-medium">გადახდილი</span>
                            </>
                          ) : (
                            <>
                              <Ban size={11} className="text-muted-foreground" />
                              <span className="text-muted-foreground">არ გადახდილი</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        {u.subscription?.expiresAt ? (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                            <Calendar size={11} className="opacity-60" />
                            {formatDate(u.subscription.expiresAt)}
                          </div>
                        ) : (
                          <span className="text-muted-foreground/30 text-xs">—</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right">
                        {isPaid ? (
                          <button
                            onClick={() => setConfirmAction({ type: "suspend", user: u })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40 text-red-400 text-xs font-medium transition"
                          >
                            <Ban size={11} /> შეჩერება
                          </button>
                        ) : (
                          <button
                            onClick={() => setConfirmAction({ type: "activate", user: u })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 hover:border-green-500/40 text-green-400 text-xs font-medium transition"
                          >
                            <CheckCircle2 size={11} /> გააქტიურება
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        {filteredUsers.length > 0 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-border">
            <span className="text-xs text-muted-foreground">
              ნაჩვენებია {filteredUsers.length} მომხმარებელი
              {(searchTerm || statusFilter !== "all") && ` / სულ ${nonAdmins.length}`}
            </span>
          </div>
        )}
      </div>

      {/* CONFIRM MODAL */}
      {confirmAction && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${
                confirmAction.type === "activate"
                  ? "bg-green-500/20"
                  : "bg-red-500/20"
              }`}>
                {confirmAction.type === "activate" ? (
                  <CheckCircle2 className="text-green-400" size={24} />
                ) : (
                  <AlertCircle className="text-red-400" size={24} />
                )}
              </div>
              <div>
                <h3 className="font-bold text-foreground">
                  {confirmAction.type === "activate" ? "მომხმარებლის გააქტიურება" : "მომხმარებლის შეჩერება"}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  დარწმუნებული ხართ, რომ გსურთ{" "}
                  <strong className="text-foreground">
                    {confirmAction.user.name || confirmAction.user.email}
                  </strong>
                  -ის{" "}
                  {confirmAction.type === "activate" ? "გააქტიურება" : "შეჩერება"}?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-border">
              <Button
                variant="outline"
                onClick={() => setConfirmAction(null)}
              >
                გაუქმება
              </Button>
              {confirmAction.type === "activate" ? (
                <Button
                  onClick={() => activateUser(confirmAction.user.id)}
                  className="bg-green-500 hover:bg-green-600 text-white border-green-500"
                >
                  გააქტიურება
                </Button>
              ) : (
                <Button
                  onClick={() => suspendUser(confirmAction.user.id)}
                  variant="danger"
                >
                  შეჩერება
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}