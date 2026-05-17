import { useCallback, useEffect, useMemo, useState } from "react";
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
  Loader2,
  Phone,
  Building2,
  Gift,
} from "lucide-react";
import Button from "../../components/Button";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabaseClient";
import {
  logSupabaseError,
  updateProfileWithOptionalColumns,
} from "../../utils/subscriptionRequests";

const AVATAR_COLORS = [
  { bg: "bg-purple-500/20", text: "text-purple-400" },
  { bg: "bg-blue-500/20", text: "text-blue-400" },
  { bg: "bg-green-500/20", text: "text-green-400" },
  { bg: "bg-orange-500/20", text: "text-orange-400" },
  { bg: "bg-pink-500/20", text: "text-pink-400" },
  { bg: "bg-cyan-500/20", text: "text-cyan-400" },
];

const formatSupabaseError = (error) => ({
  message: error?.message || "",
  details: error?.details || "",
  hint: error?.hint || "",
  code: error?.code || "",
});

const getAvatarColor = (str) => {
  if (!str) return AVATAR_COLORS[0];
  return AVATAR_COLORS[str.charCodeAt(0) % AVATAR_COLORS.length];
};

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("ka-GE", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return String(dateStr);
  }
};

const isPaidPlan = (plan) => {
  const normalized = String(plan || "").toLowerCase().trim();
  return normalized && !["free", "trial", "none", "basic"].includes(normalized);
};

const requestStatusClass = (status) => {
  if (status === "approved") return "bg-green-500/10 text-green-400 border-green-500/20";
  if (status === "rejected") return "bg-red-500/10 text-red-400 border-red-500/20";
  return "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";
};

const normalizeProfile = (profile) => {
  const role = String(profile.role || "user").toLowerCase().trim();
  const status = profile.subscription_status || "inactive";
  const plan = profile.subscription_plan || "free";

  return {
    ...profile,
    role,
    isAdmin: role === "admin",
    name: profile.full_name || profile.company_name || "უსახელო მომხმარებელი",
    email: profile.email || "",
    subscription: {
      status,
      plan,
      paid: status === "active" && isPaidPlan(plan),
      expiresAt: profile.subscription_expires_at || null,
    },
  };
};

function KpiCard({ title, value, subtitle, icon: Icon, color = "purple" }) {
  const colorMap = {
    green: { bg: "bg-green-500/10", text: "text-green-400" },
    red: { bg: "bg-red-500/10", text: "text-red-400" },
    purple: { bg: "bg-primary/10", text: "text-primary" },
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

export default function AdminUsers() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [confirmAction, setConfirmAction] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [subscriptionRequests, setSubscriptionRequests] = useState([]);
  const [requestNotes, setRequestNotes] = useState({});
  const [requestActionId, setRequestActionId] = useState(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    setErrorDetails(null);
    setSuccessMessage("");

    try {
      if (!user?.isAdmin) {
        setUsers([]);
        setSubscriptionRequests([]);
        return;
      }

      const response = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });

      if (response.error) throw response.error;

      const requestsResponse = await supabase
        .from("subscription_requests")
        .select("*")
        .order("created_at", { ascending: false });

      if (requestsResponse.error) throw requestsResponse.error;

      setUsers((response.data || []).map(normalizeProfile));
      setSubscriptionRequests(requestsResponse.data || []);
      setDrafts({});
      setRequestNotes({});
    } catch (err) {
      logSupabaseError("Failed to load admin users from Supabase", err);
      setError("მომხმარებლების ჩატვირთვა ვერ მოხერხდა");
      setErrorDetails(formatSupabaseError(err));
      setUsers([]);
      setSubscriptionRequests([]);
    } finally {
      setLoading(false);
    }
  }, [user?.isAdmin, user?.role]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const updateUserSubscription = async (profileId, updates) => {
    setSavingId(profileId);
    setError("");
    setErrorDetails(null);
    setSuccessMessage("");

    try {
      const { error: updateError } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", profileId);

      if (updateError) throw updateError;
      await fetchUsers();
      setConfirmAction(null);
    } catch (err) {
      logSupabaseError("Failed to update user subscription in Supabase", err);
      setError("მომხმარებლის განახლება ვერ მოხერხდა");
      setErrorDetails(formatSupabaseError(err));
    } finally {
      setSavingId(null);
    }
  };

  const getDraft = (profile) => ({
    subscription_status:
      drafts[profile.id]?.subscription_status ?? profile.subscription.status ?? "inactive",
    subscription_plan:
      drafts[profile.id]?.subscription_plan ?? profile.subscription.plan ?? "free",
    subscription_expires_at:
      drafts[profile.id]?.subscription_expires_at ??
      profile.subscription.expiresAt ??
      "",
  });

  const updateDraft = (profileId, field, value) => {
    setDrafts((current) => ({
      ...current,
      [profileId]: {
        ...current[profileId],
        [field]: value,
      },
    }));
  };

  const saveDraft = (profile) => {
    const draft = getDraft(profile);
    return updateUserSubscription(profile.id, {
      subscription_status: draft.subscription_status || "inactive",
      subscription_plan: draft.subscription_plan || "free",
      subscription_expires_at: draft.subscription_expires_at || null,
    });
  };

  const activateUser = (id) =>
    updateUserSubscription(id, {
      subscription_status: "active",
      subscription_plan: "paid",
      subscription_expires_at: "2026-12-31",
    });

  const suspendUser = (id) =>
    updateUserSubscription(id, {
      subscription_status: "inactive",
      subscription_plan: "free",
      subscription_expires_at: null,
    });

  const updateRequestNote = (requestId, value) => {
    setRequestNotes((current) => ({
      ...current,
      [requestId]: value,
    }));
  };

  const reviewSubscriptionRequest = async (request, nextStatus) => {
    if (!user?.isAdmin || user?.role !== "admin") {
      setError("ამ მოქმედებისთვის საჭიროა admin როლი");
      setSuccessMessage("");
      return;
    }

    const adminNote = requestNotes[request.id] || "";
    const profileAdminNote = adminNote || "უფასო პაკეტის მოთხოვნა დამტკიცდა";
    const now = new Date();
    const requestedDays = Number(request.requested_days) > 0 ? Number(request.requested_days) : 30;
    const expiresAt = new Date(now.getTime() + requestedDays * 24 * 60 * 60 * 1000).toISOString();

    setRequestActionId(request.id);
    setError("");
    setErrorDetails(null);
    setSuccessMessage("");

    try {
      if (nextStatus === "approved") {
        await updateProfileWithOptionalColumns({
          supabase,
          profileId: request.user_id,
          updates: {
            subscription_status: "active",
            subscription_plan: request.requested_plan,
            subscription_expires_at: expiresAt,
            subscription_source: "admin_free_request",
            trial_started_at: now.toISOString(),
            trial_ends_at: expiresAt,
            activated_by: user.id,
            subscription_admin_note: profileAdminNote,
          },
          optionalColumns: [
            "subscription_source",
            "trial_started_at",
            "trial_ends_at",
            "activated_by",
            "subscription_admin_note",
          ],
        });
      }

      const { error: requestError } = await supabase
        .from("subscription_requests")
        .update({
          status: nextStatus,
          reviewed_by: user.id,
          reviewed_at: now.toISOString(),
          admin_note: adminNote || null,
        })
        .eq("id", request.id);

      if (requestError) throw requestError;

      await fetchUsers();
      setSuccessMessage(
        nextStatus === "approved"
          ? "მოთხოვნა დამტკიცდა და მომხმარებელი გააქტიურდა"
          : "მოთხოვნა უარყოფილია",
      );
    } catch (err) {
      logSupabaseError(`Failed to ${nextStatus} subscription request`, err);
      setError(
        nextStatus === "approved"
          ? "მოთხოვნის დამტკიცება ვერ მოხერხდა"
          : "მოთხოვნის უარყოფა ვერ მოხერხდა",
      );
      setErrorDetails(formatSupabaseError(err));
    } finally {
      setRequestActionId(null);
    }
  };

  const stats = useMemo(() => {
    const active = users.filter((u) => u.subscription.status === "active").length;
    const paid = users.filter((u) => u.subscription.paid).length;
    const pendingRequests = subscriptionRequests.filter((request) => request.status === "pending").length;
    return {
      total: users.length,
      active,
      inactive: users.length - active,
      paid,
      pendingRequests,
    };
  }, [subscriptionRequests, users]);

  const filteredUsers = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return users.filter((u) => {
      if (statusFilter === "active" && u.subscription.status !== "active") return false;
      if (statusFilter === "inactive" && u.subscription.status === "active") return false;
      if (!term) return true;
      const haystack = [
        u.id,
        u.full_name,
        u.company_name,
        u.email,
        u.phone,
        u.role,
        u.subscription.status,
        u.subscription.plan,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [searchTerm, statusFilter, users]);

  const usersById = useMemo(
    () => new Map(users.map((profile) => [profile.id, profile])),
    [users],
  );

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">მომხმარებლების მართვა</h1>
        <p className="text-sm text-muted-foreground mt-1">
          რეალური Supabase profiles მონაცემები და subscription კონტროლი
        </p>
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

      {successMessage && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-2xl p-4 text-sm text-green-300">
          {successMessage}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="სულ მომხმარებლები" value={stats.total} icon={Users} color="blue" subtitle="public.profiles" />
        <KpiCard title="აქტიური" value={stats.active} icon={UserCheck} color="green" subtitle="subscription_status = active" />
        <KpiCard title="არააქტიური" value={stats.inactive} icon={UserX} color="yellow" subtitle="active არ არის" />
        <KpiCard title="Paid მომხმარებლები" value={stats.paid} icon={CreditCard} color="purple" subtitle="paid plan" />
        <KpiCard title="უფასო მოთხოვნები" value={stats.pendingRequests} icon={Gift} color="green" subtitle="pending" />
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border">
          <div className="p-1.5 rounded-lg bg-green-500/10">
            <Gift className="text-green-400" size={14} />
          </div>
          <div>
            <h3 className="text-sm font-bold">უფასო პაკეტის მოთხოვნები</h3>
            <p className="text-[11px] text-muted-foreground">public.subscription_requests</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1320px]">
            <thead className="bg-surface border-b border-border">
              <tr>
                {["User/Profile", "მომხმარებელი", "მიმდინარე", "პაკეტი", "დღე", "ტიპი", "სტატუსი", "User note", "Admin note", "შეიქმნა", "განხილულია", "შენიშვნა", "მოქმედება"].map((header) => (
                  <th key={header} className="px-5 py-3 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {subscriptionRequests.length === 0 ? (
                <tr>
                  <td colSpan="13" className="px-6 py-10 text-center text-sm text-muted-foreground">
                    მოთხოვნები ჯერ არ არის
                  </td>
                </tr>
              ) : (
                subscriptionRequests.map((request) => {
                  const requestUser = usersById.get(request.user_id) || usersById.get(request.profile_id);
                  const isPending = request.status === "pending";
                  const actionLoading = requestActionId === request.id;

                  return (
                    <tr key={request.id} className="hover:bg-surface transition">
                      <td className="px-5 py-4">
                        <div className="font-mono text-xs text-foreground">{String(request.user_id || "").slice(0, 8)}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">{String(request.profile_id || "").slice(0, 8)}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="text-sm font-medium text-foreground">{requestUser?.name || "პროფილი ვერ მოიძებნა"}</div>
                        <div className="text-xs text-muted-foreground">{requestUser?.email || "ელ. ფოსტა profiles-ში არ არის"}</div>
                        {requestUser?.company_name && (
                          <div className="text-xs text-muted-foreground">{requestUser.company_name}</div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="text-xs text-foreground">{requestUser?.subscription?.status || "—"}</div>
                        <div className="text-xs text-muted-foreground">{requestUser?.subscription?.plan || "—"}</div>
                      </td>
                      <td className="px-5 py-4 text-sm text-foreground">{request.requested_plan || "paid"}</td>
                      <td className="px-5 py-4 text-sm text-foreground">{request.requested_days || 30}</td>
                      <td className="px-5 py-4 text-xs text-muted-foreground">{request.request_type || "free_trial"}</td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${requestStatusClass(request.status)}`}>
                          {request.status || "pending"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-muted-foreground max-w-[160px] truncate">
                        {request.user_note || "—"}
                      </td>
                      <td className="px-5 py-4 text-xs text-muted-foreground max-w-[180px] truncate">
                        {request.admin_note || "—"}
                      </td>
                      <td className="px-5 py-4 text-xs text-muted-foreground">
                        {formatDate(request.created_at)}
                      </td>
                      <td className="px-5 py-4 text-xs text-muted-foreground">
                        {formatDate(request.reviewed_at)}
                      </td>
                      <td className="px-5 py-4">
                        <input
                          type="text"
                          value={requestNotes[request.id] ?? request.admin_note ?? ""}
                          onChange={(event) => updateRequestNote(request.id, event.target.value)}
                          disabled={!isPending || actionLoading}
                          placeholder="შენიშვნა"
                          className="w-44 bg-surface border border-border rounded-lg px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary/40 disabled:opacity-60"
                        />
                      </td>
                      <td className="px-5 py-4">
                        {isPending ? (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => reviewSubscriptionRequest(request, "approved")}
                              disabled={actionLoading}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 text-green-400 text-xs font-medium transition disabled:opacity-50"
                            >
                              {actionLoading ? <Loader2 size={11} className="animate-spin" /> : <CheckCircle2 size={11} />}
                              დამტკიცება
                            </button>
                            <button
                              type="button"
                              onClick={() => reviewSubscriptionRequest(request, "rejected")}
                              disabled={actionLoading}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-xs font-medium transition disabled:opacity-50"
                            >
                              <Ban size={11} />
                              უარყოფა
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">განხილულია</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="ძებნა სახელით, ელ. ფოსტით, კომპანიით..."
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
            onClick={() => {
              setSearchTerm("");
              setStatusFilter("all");
            }}
            className="flex items-center gap-2"
          >
            <FilterX size={14} /> გასუფთავება
          </Button>
        )}
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px]">
            <thead className="bg-surface border-b border-border">
              <tr>
                {["ID", "მომხმარებელი", "კონტაქტი", "როლი", "სტატუსი", "გეგმა", "ვადა", "მოქმედება"].map((header) => (
                  <th key={header} className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3 text-muted-foreground">
                      <Users size={40} className="opacity-20" />
                      <p className="text-sm">
                        {searchTerm || statusFilter !== "all" ? "ძებნის შედეგი არ მოიძებნა" : "მომხმარებლები არ არის"}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isActive = u.subscription.status === "active";
                  const initial = (u.name?.[0] || u.email?.[0] || "?").toUpperCase();
                  const avatar = getAvatarColor(u.name || u.email || u.id);
                  const draft = getDraft(u);

                  return (
                    <tr key={u.id} className="group hover:bg-surface transition">
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs text-foreground font-medium">
                          {String(u.id).slice(0, 8)}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`h-9 w-9 rounded-full ${avatar.bg} ${avatar.text} flex items-center justify-center font-bold text-sm shrink-0`}>
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{u.name}</p>
                            {u.company_name && (
                              <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                                <Building2 size={10} /> {u.company_name}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Mail size={11} className="opacity-60" />
                          <span className="truncate max-w-[220px]">{u.email || "ელ. ფოსტა profiles-ში არ არის"}</span>
                        </div>
                        {u.phone && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Phone size={11} className="opacity-60" />
                            <span>{u.phone}</span>
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <span className="text-xs font-bold text-foreground">{u.role}</span>
                      </td>

                      <td className="px-6 py-4">
                        <select
                          value={draft.subscription_status}
                          onChange={(event) =>
                            updateDraft(u.id, "subscription_status", event.target.value)
                          }
                          className="w-32 bg-surface border border-border rounded-lg px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary/40"
                        >
                          <option value="active">active</option>
                          <option value="inactive">inactive</option>
                          <option value="expired">expired</option>
                          <option value="blocked">blocked</option>
                          <option value="free">free</option>
                        </select>
                      </td>

                      <td className="px-6 py-4">
                        <select
                          value={draft.subscription_plan}
                          onChange={(event) =>
                            updateDraft(u.id, "subscription_plan", event.target.value)
                          }
                          className="w-28 bg-surface border border-border rounded-lg px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary/40"
                        >
                          <option value="free">free</option>
                          <option value="trial">trial</option>
                          <option value="paid">paid</option>
                          <option value="pro">pro</option>
                          <option value="business">business</option>
                        </select>
                      </td>

                      <td className="px-6 py-4">
                        <input
                          type="date"
                          value={draft.subscription_expires_at || ""}
                          onChange={(event) =>
                            updateDraft(u.id, "subscription_expires_at", event.target.value)
                          }
                          className="w-36 bg-surface border border-border rounded-lg px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary/40"
                        />
                        {u.subscription.expiresAt ? (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                            <Calendar size={11} className="opacity-60" />
                            {formatDate(u.subscription.expiresAt)}
                          </div>
                        ) : (
                          <span className="text-muted-foreground/40 text-xs">—</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => saveDraft(u)}
                            disabled={savingId === u.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/20 hover:border-primary/40 text-primary text-xs font-medium transition disabled:opacity-50"
                          >
                            {savingId === u.id ? (
                              <Loader2 size={11} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={11} />
                            )}
                            შენახვა
                          </button>
                        {isActive ? (
                          <button
                            onClick={() => setConfirmAction({ type: "suspend", user: u })}
                            disabled={savingId === u.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40 text-red-400 text-xs font-medium transition disabled:opacity-50"
                          >
                            <Ban size={11} /> შეჩერება
                          </button>
                        ) : (
                          <button
                            onClick={() => setConfirmAction({ type: "activate", user: u })}
                            disabled={savingId === u.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 hover:border-green-500/40 text-green-400 text-xs font-medium transition disabled:opacity-50"
                          >
                            <CheckCircle2 size={11} /> გააქტიურება
                          </button>
                        )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredUsers.length > 0 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-border">
            <span className="text-xs text-muted-foreground">
              ნაჩვენებია {filteredUsers.length} მომხმარებელი
              {(searchTerm || statusFilter !== "all") && ` / სულ ${users.length}`}
            </span>
          </div>
        )}
      </div>

      {confirmAction && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${confirmAction.type === "activate" ? "bg-green-500/20" : "bg-red-500/20"}`}>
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
                  <strong className="text-foreground">{confirmAction.user.name || confirmAction.user.email || confirmAction.user.id}</strong>
                  -ის {confirmAction.type === "activate" ? "გააქტიურება" : "შეჩერება"}?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-border">
              <Button variant="outline" onClick={() => setConfirmAction(null)}>
                გაუქმება
              </Button>
              {confirmAction.type === "activate" ? (
                <Button onClick={() => activateUser(confirmAction.user.id)} className="bg-green-500 hover:bg-green-600 text-white border-green-500">
                  გააქტიურება
                </Button>
              ) : (
                <Button onClick={() => suspendUser(confirmAction.user.id)} variant="danger">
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
