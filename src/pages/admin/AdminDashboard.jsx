import { Link } from "react-router-dom";
import {
  Users,
  UserCheck,
  UserX,
  CreditCard,
  Shield,
  Settings,
  BarChart3,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import Button from "../../components/Button";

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

/* ───── MAIN ────────────────────────────────────────────── */
export default function AdminDashboard() {
  const users = JSON.parse(localStorage.getItem("users") || "[]");
  const nonAdminUsers = users.filter((u) => !u.isAdmin);

  const totalUsers = nonAdminUsers.length;
  const activeUsers = nonAdminUsers.filter(
    (u) => u.subscription?.status === "active",
  ).length;
  const inactiveUsers = totalUsers - activeUsers;
  const paidUsers = nonAdminUsers.filter((u) => u.subscription?.paid).length;

  const recentUsers = [...nonAdminUsers]
    .sort((a, b) => b.id - a.id)
    .slice(0, 5);

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            პლატფორმის საერთო სტატისტიკა და კონტროლი
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/users">
            <Button variant="secondary" className="flex items-center gap-2">
              <Users size={14} /> მომხმარებლები
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="სულ მომხმარებლები"
          value={totalUsers}
          icon={Users}
          color="blue"
          subtitle="რეგისტრირებული"
        />
        <KpiCard
          title="აქტიური"
          value={activeUsers}
          icon={UserCheck}
          color="green"
          subtitle="გადახდილი / გააქტიურებული"
        />
        <KpiCard
          title="არააქტიური"
          value={inactiveUsers}
          icon={UserX}
          color="yellow"
          subtitle="შეზღუდული"
        />
        <KpiCard
          title="Paid მომხმარებლები"
          value={paidUsers}
          icon={CreditCard}
          color="purple"
          subtitle="subscription აქტიური"
        />
      </div>

      {/* QUICK ACTIONS */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border">
          <div className="p-1.5 rounded-lg bg-primary/10">
            <Sparkles className="text-primary" size={14} />
          </div>
          <div>
            <h3 className="text-sm font-bold">სწრაფი მოქმედებები</h3>
            <p className="text-[11px] text-muted-foreground">ადმინისტრაციული კონტროლი</p>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Active action */}
          <Link
            to="/admin/users"
            className="group bg-surface border border-border hover:border-primary/40 hover:bg-primary/5 rounded-xl p-4 transition-all flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Users size={16} />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">მომხმარებლების მართვა</p>
                <p className="text-[11px] text-muted-foreground">User access & roles</p>
              </div>
            </div>
            <ChevronRight size={14} className="text-muted-foreground group-hover:text-primary transition" />
          </Link>

          {/* Disabled actions */}
          <div className="bg-surface border border-border opacity-50 rounded-xl p-4 flex items-center justify-between cursor-not-allowed">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
                <CreditCard size={16} />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Subscription გეგმები</p>
                <p className="text-[11px] text-muted-foreground">soon</p>
              </div>
            </div>
          </div>

          <div className="bg-surface border border-border opacity-50 rounded-xl p-4 flex items-center justify-between cursor-not-allowed">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500/10 text-orange-400">
                <BarChart3 size={16} />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">სტატისტიკა</p>
                <p className="text-[11px] text-muted-foreground">soon</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RECENT USERS */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-blue-500/10">
              <Users className="text-blue-400" size={14} />
            </div>
            <div>
              <h3 className="text-sm font-bold">ბოლო რეგისტრაციები</h3>
              <p className="text-[11px] text-muted-foreground">ახალი მომხმარებლები</p>
            </div>
          </div>
          <Link to="/admin/users" className="text-xs text-primary hover:opacity-80 transition flex items-center gap-1">
            ყველას ნახვა <ChevronRight size={12} />
          </Link>
        </div>

        {recentUsers.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">მომხმარებლები ჯერ არ არის</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {recentUsers.map((u) => {
              const isActive = u.subscription?.status === "active";
              const initial = (u.name?.[0] || u.email?.[0] || "?").toUpperCase();

              return (
                <li
                  key={u.id}
                  className="flex items-center justify-between px-6 py-4 hover:bg-surface transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {u.name || u.email}
                      </p>
                      {u.name && (
                        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                      )}
                    </div>
                  </div>

                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    isActive
                      ? "bg-green-500/10 text-green-400 border-green-500/20"
                      : "bg-yellow-500/10 text-yellow-400 border-yellow-500/20"
                  }`}>
                    {isActive ? "აქტიური" : "არააქტიური"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}