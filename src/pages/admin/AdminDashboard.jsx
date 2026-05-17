import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  UserCheck,
  UserX,
  CreditCard,
  BarChart3,
  ChevronRight,
  Sparkles,
  Loader2,
  FileText,
  Shield,
  Gift,
  Landmark,
} from "lucide-react";
import Button from "../../components/Button";
import { supabase } from "../../lib/supabaseClient";

const logSupabaseError = (message, error) => {
  console.error(message, {
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
    code: error?.code,
  });
};

const formatSupabaseError = (error) => ({
  message: error?.message || "",
  details: error?.details || "",
  hint: error?.hint || "",
  code: error?.code || "",
});

const isPaidPlan = (plan) => {
  const normalized = String(plan || "").toLowerCase().trim();
  return normalized && !["free", "trial", "none", "basic"].includes(normalized);
};

const normalizeProfile = (profile) => ({
  ...profile,
  role: String(profile.role || "user").toLowerCase().trim(),
  name: profile.full_name || profile.company_name || "უსახელო მომხმარებელი",
  email: profile.email || "",
});

function KpiCard({ title, value, subtitle, icon: Icon, color = "purple" }) {
  const colorMap = {
    green: { bg: "bg-green-500/10", text: "text-green-400" },
    red: { bg: "bg-red-500/10", text: "text-red-400" },
    white: { bg: "bg-surface", text: "text-foreground" },
    purple: { bg: "bg-primary/10", text: "text-primary" },
    orange: { bg: "bg-orange-500/10", text: "text-orange-400" },
    blue: { bg: "bg-blue-500/10", text: "text-blue-400" },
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

export default function AdminDashboard() {
  const [profiles, setProfiles] = useState([]);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [templatesCount, setTemplatesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadAdminData = async () => {
      setLoading(true);
      setError("");
      setErrorDetails(null);

      try {
        const profilesResponse = await supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false });

        if (profilesResponse.error) throw profilesResponse.error;

        const templatesResponse = await supabase
          .from("document_templates")
          .select("id", { count: "exact", head: true });

        if (templatesResponse.error) {
          logSupabaseError("Failed to load document templates count from Supabase", templatesResponse.error);
        }

        const requestsResponse = await supabase
          .from("subscription_requests")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending");

        if (requestsResponse.error) {
          logSupabaseError("Failed to load subscription requests count from Supabase", requestsResponse.error);
        }

        if (!cancelled) {
          setProfiles((profilesResponse.data || []).map(normalizeProfile));
          setTemplatesCount(templatesResponse.error ? 0 : templatesResponse.count || 0);
          setPendingRequestsCount(requestsResponse.error ? 0 : requestsResponse.count || 0);
        }
      } catch (err) {
        logSupabaseError("Failed to load admin dashboard data from Supabase", err);
        if (!cancelled) {
          setError("ადმინ სტატისტიკის ჩატვირთვა ვერ მოხერხდა");
          setErrorDetails(formatSupabaseError(err));
          setProfiles([]);
          setTemplatesCount(0);
          setPendingRequestsCount(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadAdminData();

    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const activeUsers = profiles.filter((profile) => profile.subscription_status === "active").length;
    const paidUsers = profiles.filter(
      (profile) => profile.subscription_status === "active" && isPaidPlan(profile.subscription_plan),
    ).length;

    return {
      totalUsers: profiles.length,
      activeUsers,
      inactiveUsers: profiles.length - activeUsers,
      adminUsers: profiles.filter((profile) => profile.role === "admin").length,
      paidUsers,
      templatesCount,
      pendingRequestsCount,
    };
  }, [pendingRequestsCount, profiles, templatesCount]);

  const recentUsers = useMemo(() => profiles.slice(0, 5), [profiles]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            რეალური Supabase სტატისტიკა და ადმინისტრაციული კონტროლი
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

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-sm text-red-300 space-y-2">
          <p>{error}</p>
          {errorDetails && (
            <div className="rounded-xl bg-black/20 border border-red-500/20 p-3 text-xs font-mono text-red-200/90 space-y-1">
              {errorDetails.code && <p>code: {errorDetails.code}</p>}
              {errorDetails.message && <p>message: {errorDetails.message}</p>}
              {errorDetails.details && <p>details: {errorDetails.details}</p>}
              {errorDetails.hint && <p>hint: {errorDetails.hint}</p>}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-4">
        <KpiCard title="სულ მომხმარებლები" value={stats.totalUsers} icon={Users} color="blue" subtitle="public.profiles" />
        <KpiCard title="აქტიური" value={stats.activeUsers} icon={UserCheck} color="green" subtitle="subscription_status = active" />
        <KpiCard title="არააქტიური" value={stats.inactiveUsers} icon={UserX} color="yellow" subtitle="active არ არის" />
        <KpiCard title="Admin" value={stats.adminUsers} icon={Shield} color="white" subtitle="role = admin" />
        <KpiCard title="Paid მომხმარებლები" value={stats.paidUsers} icon={CreditCard} color="purple" subtitle="paid plan" />
        <KpiCard title="შაბლონები" value={stats.templatesCount} icon={FileText} color="orange" subtitle="document_templates" />
        <KpiCard title="უფასო მოთხოვნები" value={stats.pendingRequestsCount} icon={Gift} color="green" subtitle="pending" />
      </div>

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
                <p className="text-[11px] text-muted-foreground">profiles subscription & roles</p>
              </div>
            </div>
            <ChevronRight size={14} className="text-muted-foreground group-hover:text-primary transition" />
          </Link>

          <Link
            to="/templates"
            className="group bg-surface border border-border hover:border-primary/40 hover:bg-primary/5 rounded-xl p-4 transition-all flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500/10 text-orange-400">
                <FileText size={16} />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">შაბლონების მართვა</p>
                <p className="text-[11px] text-muted-foreground">document_templates</p>
              </div>
            </div>
            <ChevronRight size={14} className="text-muted-foreground group-hover:text-primary transition" />
          </Link>

          <Link
            to="/admin/payment-settings"
            className="group bg-surface border border-border hover:border-primary/40 hover:bg-primary/5 rounded-xl p-4 transition-all flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10 text-green-400">
                <Landmark size={16} />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">საბანკო რეკვიზიტები</p>
                <p className="text-[11px] text-muted-foreground">platform_payment_settings</p>
              </div>
            </div>
            <ChevronRight size={14} className="text-muted-foreground group-hover:text-primary transition" />
          </Link>

          <div className="bg-surface border border-border opacity-50 rounded-xl p-4 flex items-center justify-between cursor-not-allowed">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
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

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-blue-500/10">
              <Users className="text-blue-400" size={14} />
            </div>
            <div>
              <h3 className="text-sm font-bold">ბოლო რეგისტრაციები</h3>
              <p className="text-[11px] text-muted-foreground">public.profiles created_at</p>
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
              const isActive = u.subscription_status === "active";
              const initial = (u.name?.[0] || u.email?.[0] || "?").toUpperCase();

              return (
                <li key={u.id} className="flex items-center justify-between px-6 py-4 hover:bg-surface transition">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{u.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{u.email || "ელ. ფოსტა profiles-ში არ არის"}</p>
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
