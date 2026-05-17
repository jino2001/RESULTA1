import { Link, Navigate, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CreditCard,
  Landmark,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import PublicLayout from "../layouts/PublicLayout";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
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
  const paymentPurpose = `Subscription - ${user.email}`;

  return (
    <PublicLayout>
      <div className="space-y-5">
        <div className="text-center">
          <div className="inline-flex p-3 rounded-2xl bg-primary/10 text-primary mb-3">
            <CreditCard size={24} />
          </div>
          <h1 className="text-2xl font-bold text-foreground">გადახდა</h1>
          <p className="text-sm text-muted-foreground mt-2">
            გადახდის შემდეგ ადმინისტრატორი გადაამოწმებს ტრანზაქციას და გაააქტიურებს ანგარიშს.
          </p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
          <div className="flex justify-between items-center gap-3 text-sm">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <User size={11} className="opacity-60" />
              მომხმარებელი
            </span>
            <span className="text-foreground font-medium text-right break-all">{user.email}</span>
          </div>
          <div className="border-t border-border" />
          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck size={11} className="opacity-60" />
              სტატუსი
            </span>
            <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-orange-500/10 text-orange-400 border-orange-500/20">
              {status}
            </span>
          </div>
          <div className="border-t border-border" />
          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground">გეგმა</span>
            <span className="text-foreground font-medium">{plan}</span>
          </div>
          <div className="border-t border-border" />
          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground">ვადა</span>
            <span className="text-foreground font-medium">{formatDate(expiresAt)}</span>
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-foreground">
            <ShieldCheck size={16} className="text-primary" />
            19.99 ₾ პაკეტის უფასო მოთხოვნა
          </div>
          {freeRequestChecking ? (
            <div className="min-h-11 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm text-muted-foreground">
              <Loader2 size={14} className="animate-spin" />
              მოთხოვნის სტატუსი მოწმდება...
            </div>
          ) : freeRequestAvailability.available ? (
            <button
              type="button"
              onClick={handleFreePackageRequest}
              disabled={freeRequestLoading}
              className="w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm leading-snug bg-card border border-border hover:bg-surface text-foreground transition disabled:opacity-60 disabled:cursor-not-allowed"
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
            <div className="rounded-xl bg-surface border border-border px-4 py-3 text-sm text-muted-foreground">
              {freeRequestAvailability.message || "უფასო მოთხოვნა ამ ეტაპზე ხელმისაწვდომი არ არის"}
            </div>
          )}
        </div>

        <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Landmark size={16} className="text-primary" />
            საბანკო გადარიცხვა
          </div>
          <div className="space-y-2 text-xs text-muted-foreground">
            <div className="flex justify-between gap-3">
              <span>თანხა</span>
              <span className="font-mono text-foreground">30.00 ₾ / თვე</span>
            </div>
            <div className="flex justify-between gap-3">
              <span>დანიშნულება</span>
              <span className="font-mono text-foreground text-right break-all">{paymentPurpose}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span>მიმღები</span>
              <span className="text-foreground text-right">Invoice Studio</span>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            რეკვიზიტების ან გადახდის დადასტურებისთვის დაუკავშირდით მხარდაჭერას. გადახდის დანიშნულებაში აუცილებლად მიუთითეთ თქვენი ელ. ფოსტა.
          </p>
        </div>

        {(freeRequestMessage || freeRequestError) && (
          <div
            className={`rounded-2xl border p-4 text-sm ${
              freeRequestMessage
                ? "bg-green-500/10 border-green-500/30 text-green-300"
                : "bg-red-500/10 border-red-500/30 text-red-300"
            }`}
          >
            {freeRequestMessage || freeRequestError}
          </div>
        )}

        <div className="text-center text-xs text-muted-foreground">
          მხარდაჭერა:
          <br />
          <a
            href="mailto:support@yourdomain.ge"
            className="inline-flex items-center gap-1.5 mt-2 text-primary hover:opacity-80 transition font-medium"
          >
            <Mail size={11} />
            support@yourdomain.ge
          </a>
        </div>

        <div className="pt-2 space-y-2">
          <Link
            to="/paywall"
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm bg-card border border-border hover:bg-surface text-muted-foreground hover:text-foreground transition"
          >
            <ArrowLeft size={14} />
            უკან დაბრუნება
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm bg-red-500/10 border border-red-500/20 hover:bg-red-500/15 text-red-500 transition disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <LogOut size={14} />
            {isSigningOut ? "გასვლა..." : "ანგარიშიდან გასვლა"}
          </button>
        </div>
      </div>
    </PublicLayout>
  );
}
