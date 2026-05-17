import { Link, Navigate, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CreditCard,
  Loader2,
  LogOut,
  Mail,
  Package,
  ShieldCheck,
} from "lucide-react";
import PublicLayout from "../layouts/PublicLayout";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import BankTransferDetails from "../components/BankTransferDetails";
import usePlatformPaymentSettings from "../hooks/usePlatformPaymentSettings";
import {
  FREE_REQUEST_DUPLICATE_MESSAGE,
  FREE_REQUEST_DUPLICATE_OR_USED_MESSAGE,
  FREE_REQUEST_ERROR_MESSAGE,
  FREE_REQUEST_PLAN_ID,
  FREE_REQUEST_SUCCESS_MESSAGE,
  FREE_REQUEST_USED_MESSAGE,
  createFreeSubscriptionRequest,
  getFreeRequestAvailability,
  logSupabaseError,
} from "../utils/subscriptionRequests";

const formatDate = (value) => {
  if (!value) return "არ არის მითითებული";
  const date = String(value).slice(0, 10);
  const [year, month, day] = date.split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
};

export default function Payment() {
  const navigate = useNavigate();
  const { user, profile, authLoading, profileLoading, logout } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [freeRequestLoading, setFreeRequestLoading] = useState(false);
  const [freeRequestChecking, setFreeRequestChecking] = useState(false);
  const [freeRequestAvailability, setFreeRequestAvailability] = useState({
    available: false,
    state: "checking",
    message: "",
  });
  const [freeRequestMessage, setFreeRequestMessage] = useState("");
  const [freeRequestError, setFreeRequestError] = useState("");
  const {
    settings: paymentSettings,
    loading: paymentSettingsLoading,
    noPaymentMethods,
  } = usePlatformPaymentSettings();

  const handleSignOut = async () => {
    if (isSigningOut) return;

    setIsSigningOut(true);
    try {
      await logout?.();
      navigate("/login", { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleFreePackageRequest = async () => {
    if (!user?.id) {
      alert("ავტორიზაცია აუცილებელია მოთხოვნის გასაგზავნად.");
      navigate("/login");
      return;
    }

    setFreeRequestLoading(true);
    setFreeRequestMessage("");
    setFreeRequestError("");

    try {
      const availability = await getFreeRequestAvailability({
        supabase,
        userId: user.id,
        profile,
        requestedPlan: FREE_REQUEST_PLAN_ID,
      });

      if (!availability.available) {
        setFreeRequestAvailability(availability);
        setFreeRequestError(availability.message);
        return;
      }

      const result = await createFreeSubscriptionRequest({
        supabase,
        userId: user.id,
        profile,
        requestedPlan: FREE_REQUEST_PLAN_ID,
        requestedDays: 30,
      });

      if (result.duplicate) {
        setFreeRequestError(FREE_REQUEST_DUPLICATE_MESSAGE);
        setFreeRequestAvailability({
          available: false,
          state: "pending",
          message: FREE_REQUEST_DUPLICATE_MESSAGE,
        });
        return;
      }

      if (result.used) {
        setFreeRequestError(FREE_REQUEST_USED_MESSAGE);
        setFreeRequestAvailability({
          available: false,
          state: "used",
          message: FREE_REQUEST_USED_MESSAGE,
        });
        return;
      }

      if (result.duplicateOrUsed) {
        setFreeRequestError(FREE_REQUEST_DUPLICATE_OR_USED_MESSAGE);
        setFreeRequestAvailability({
          available: false,
          state: "duplicate_or_used",
          message: FREE_REQUEST_DUPLICATE_OR_USED_MESSAGE,
        });
        return;
      }

      setFreeRequestMessage(FREE_REQUEST_SUCCESS_MESSAGE);
      setFreeRequestAvailability({
        available: false,
        state: "pending",
        message: FREE_REQUEST_DUPLICATE_MESSAGE,
      });
    } catch (error) {
      logSupabaseError("Failed to create free subscription request", error);
      setFreeRequestError(FREE_REQUEST_ERROR_MESSAGE);
    } finally {
      setFreeRequestLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    if (!user?.id || !profile) {
      setFreeRequestChecking(false);
      return undefined;
    }

    setFreeRequestChecking(true);

    const loadFreeRequestAvailability = async () => {
      try {
        const availability = await getFreeRequestAvailability({
          supabase,
          userId: user.id,
          profile,
          requestedPlan: FREE_REQUEST_PLAN_ID,
        });

        if (!cancelled) {
          setFreeRequestAvailability(availability);
        }
      } catch (error) {
        logSupabaseError("Failed to check free subscription request availability", error);
        if (!cancelled) {
          setFreeRequestAvailability({
            available: false,
            state: "error",
            message: FREE_REQUEST_ERROR_MESSAGE,
          });
        }
      } finally {
        if (!cancelled) {
          setFreeRequestChecking(false);
        }
      }
    };

    loadFreeRequestAvailability();

    return () => {
      cancelled = true;
    };
  }, [profile, user?.id]);

  if (authLoading || profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
        იტვირთება...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const status = profile?.subscription_status || "inactive";
  const plan = profile?.subscription_plan || "free";
  const expiresAt = profile?.subscription_expires_at;
  return (
    <PublicLayout>
      <div className="space-y-6 rounded-[28px] border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/90 p-4 shadow-2xl shadow-slate-900/10 dark:border-slate-700/70 dark:from-slate-950/90 dark:to-slate-900/80 dark:shadow-purple-950/20 sm:p-6">
        <div className="text-center">
          <div className="inline-flex p-4 rounded-3xl bg-primary/10 text-primary mb-4 ring-1 ring-primary/15 shadow-sm">
            <CreditCard size={24} />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white">გადახდა</h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 mt-3">
            გადახდის შემდეგ ადმინისტრატორი გადაამოწმებს ტრანზაქციას და გაააქტიურებს ანგარიშს.
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900/80 space-y-2">
          <div className="flex justify-between items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-950/50">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Mail size={14} className="text-primary" />
              მომხმარებელი
            </span>
            <span className="text-slate-950 dark:text-slate-100 font-semibold text-right break-all">{user.email}</span>
          </div>
          <div className="flex justify-between items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-950/50">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <ShieldCheck size={14} className="text-primary" />
              სტატუსი
            </span>
            <span className="inline-flex px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:border-orange-500/25">
              {status}
            </span>
          </div>
          <div className="flex justify-between items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-950/50">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Package size={14} className="text-primary" />
              გეგმა
            </span>
            <span className="text-slate-950 dark:text-slate-100 font-semibold">{plan}</span>
          </div>
          <div className="flex justify-between items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-950/50">
            <span className="text-slate-500 dark:text-slate-400">ვადა</span>
            <span className="text-slate-950 dark:text-slate-100 font-semibold">{formatDate(expiresAt)}</span>
          </div>
        </div>

        <div className="rounded-3xl border border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 p-5 shadow-sm shadow-green-900/5 dark:border-green-500/25 dark:from-green-500/10 dark:to-emerald-500/5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-slate-100">
            <ShieldCheck size={16} className="text-green-600 dark:text-green-300" />
            19.99 ₾ პაკეტის უფასო მოთხოვნა
          </div>
          {freeRequestChecking ? (
            <div className="min-h-11 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-green-200 bg-white/80 px-4 py-2.5 text-sm text-slate-600 dark:border-green-500/20 dark:bg-slate-900/80 dark:text-slate-300">
              <Loader2 size={14} className="animate-spin" />
              მოთხოვნის სტატუსი მოწმდება...
            </div>
          ) : freeRequestAvailability.available ? (
            <button
              type="button"
              onClick={handleFreePackageRequest}
              disabled={freeRequestLoading}
              className="w-full min-h-12 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm leading-snug bg-green-600 hover:bg-green-700 text-white font-bold shadow-lg shadow-green-900/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500/50 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {freeRequestLoading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  მოთხოვნა იგზავნება...
                </>
              ) : (
                "მოითხოვე პაკეტი უფასოდ"
              )}
            </button>
          ) : (
            <div className="rounded-2xl bg-white/80 border border-green-200 px-4 py-3 text-sm font-semibold text-green-700 dark:bg-slate-900/80 dark:border-green-500/20 dark:text-green-300">
              {freeRequestAvailability.message || "უფასო მოთხოვნა ამ ეტაპზე ხელმისაწვდომი არ არის"}
            </div>
          )}
        </div>

        <BankTransferDetails
          compact
          settings={paymentSettings}
          loading={paymentSettingsLoading}
        />

        {!paymentSettingsLoading && noPaymentMethods && (
          <div className="rounded-3xl border border-yellow-200 bg-yellow-50 p-4 text-sm font-medium text-yellow-800 shadow-sm dark:border-yellow-500/30 dark:bg-yellow-500/10 dark:text-yellow-200">
            ამ ეტაპზე გადახდის მეთოდი დროებით მიუწვდომელია. დაგვიკავშირდით ადმინისტრატორთან.
          </div>
        )}

        {(freeRequestMessage || freeRequestError) && (
          <div
            className={`rounded-3xl border p-4 text-sm font-semibold shadow-sm ${
              freeRequestMessage
                ? "bg-green-50 border-green-200 text-green-700 dark:bg-green-500/10 dark:border-green-500/30 dark:text-green-300"
                : "bg-red-50 border-red-200 text-red-700 dark:bg-red-500/10 dark:border-red-500/30 dark:text-red-300"
            }`}
          >
            {freeRequestMessage || freeRequestError}
          </div>
        )}

        <div className="text-center text-xs text-slate-500 dark:text-slate-400">
          მხარდაჭერა:
          <br />
          <a
            href="mailto:support@yourdomain.ge"
            className="inline-flex items-center gap-1.5 mt-2 text-primary hover:opacity-80 transition font-semibold"
          >
            <Mail size={11} />
            support@yourdomain.ge
          </a>
        </div>

        <div className="pt-2 space-y-3">
          <Link
            to="/paywall"
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-950 shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 dark:text-slate-300 dark:hover:text-white"
          >
            <ArrowLeft size={14} />
            უკან დაბრუნება
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold bg-red-50 border border-red-200 hover:bg-red-100 text-red-600 shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/35 disabled:opacity-60 disabled:cursor-not-allowed dark:bg-red-500/10 dark:border-red-500/25 dark:hover:bg-red-500/15 dark:text-red-300"
          >
            <LogOut size={14} />
            {isSigningOut ? "გასვლა..." : "ანგარიშიდან გასვლა"}
          </button>
        </div>
      </div>
    </PublicLayout>
  );
}
