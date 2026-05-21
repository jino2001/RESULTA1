import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock, Home, Loader2 } from "lucide-react";
import PublicLayout from "../layouts/PublicLayout";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { hasProfileAccess } from "../utils/subscriptionAccess";

const maxAttempts = 20;

export default function PaymentResult() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("order_id");
  const orderStatus = searchParams.get("order_status");
  const responseStatus = searchParams.get("response_status");
  const paymentId = searchParams.get("payment_id");
  const { user, profile, authLoading, profileLoading, refreshProfile } = useAuth();
  const [attempts, setAttempts] = useState(0);
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [pollingDone, setPollingDone] = useState(false);
  const [syncStatus, setSyncStatus] = useState(null);

  const profileActive = useMemo(() => hasProfileAccess(profile), [profile]);
  const returnSuccessful = orderStatus === "approved" || responseStatus === "success";
  const active = profileActive || subscriptionActive;
  const syncDetails = syncStatus?.database?.profiles?.message ||
    syncStatus?.database?.profiles?.details ||
    syncStatus?.database?.payment_logs?.message ||
    syncStatus?.database?.subscriptions?.message ||
    syncStatus?.error;

  useEffect(() => {
    if (!user?.id || active || attempts >= maxAttempts) {
      if (attempts >= maxAttempts && !active) setPollingDone(true);
      return undefined;
    }

    const timer = window.setTimeout(async () => {
      setAttempts((current) => current + 1);

      if (orderId) {
        try {
          const response = await fetch("/.netlify/functions/flitt-sync-payment", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              orderId,
              userId: user.id,
            }),
          });
          const result = await response.json().catch(() => ({}));
          setSyncStatus(result);

          if (!response.ok || result.error || result.database) {
            console.info("Flitt payment sync result", result);
          }

          if (
            result.status === "approved" &&
            result.database?.subscriptions?.ok === true
          ) {
            await refreshProfile?.();
            setSubscriptionActive(true);
            return;
          }
        } catch (error) {
          console.warn("Payment sync request failed", error);
        }
      }

      await refreshProfile?.();

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user?.id) {
        return;
      }

      const { data: latestProfile, error: profileError } = await supabase
        .from("profiles")
        .select("subscription_status, subscription_plan, subscription_expires_at, contact_phone")
        .eq("id", session.user.id)
        .maybeSingle();

      if (!profileError && latestProfile?.subscription_status === "active") {
        setSubscriptionActive(true);
        return;
      }

      const { data: subscription, error: subscriptionError } = await supabase
        .from("subscriptions")
        .select("status, current_period_end")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (!subscriptionError && subscription?.status === "active") {
        if (!subscription.current_period_end) {
          setSubscriptionActive(true);
          return;
        }

        const expiresAt = new Date(subscription.current_period_end).getTime();
        if (Number.isFinite(expiresAt) && expiresAt > Date.now()) {
          setSubscriptionActive(true);
        }
      }
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [active, attempts, orderId, refreshProfile, user?.id]);

  useEffect(() => {
    if (!active) return undefined;

    const timer = window.setTimeout(() => {
      navigate("/dashboard", { replace: true });
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [active, navigate]);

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

  return (
    <PublicLayout>
      <div className="max-w-xl mx-auto space-y-5 text-center">
        <div className="inline-flex p-3 rounded-2xl bg-primary/10 text-primary">
          {active ? <CheckCircle2 size={26} /> : <Clock size={26} />}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-foreground">გადახდის სტატუსი</h1>
          <p className="text-sm text-muted-foreground mt-2">
            {active
              ? "გადახდა წარმატებულია — გამოწერა გააქტიურდა."
              : returnSuccessful
                ? "გადახდა მიღებულია. გამოწერა მუშავდება და აქტივაციის შემდეგ გადახვალ შენს გვერდზე."
              : "გადახდის შედეგი მუშავდება. თუ გადახდა წარმატებულია, გამოწერა რამდენიმე წამში გააქტიურდება."}
          </p>
        </div>

        {orderId && (
          <div className="bg-card border border-border rounded-2xl p-4 text-left">
            <p className="text-xs text-muted-foreground mb-1">Order ID</p>
            <p className="font-mono text-xs text-foreground break-all">{orderId}</p>
          </div>
        )}

        {paymentId && (
          <div className="bg-card border border-border rounded-2xl p-4 text-left">
            <p className="text-xs text-muted-foreground mb-1">Payment ID</p>
            <p className="font-mono text-xs text-foreground break-all">{paymentId}</p>
          </div>
        )}

        {!active && !pollingDone && (
          <div className="inline-flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 size={14} className="animate-spin" />
            სტატუსის შემოწმება...
          </div>
        )}

        {!active && syncDetails && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 text-left text-xs text-red-300">
            <p className="font-semibold mb-1">Payment sync error</p>
            <p>{syncStatus.error || "Database update failed"}</p>
            <p className="mt-2 break-words text-red-200/90">{syncDetails}</p>
          </div>
        )}

        {!active && pollingDone && (
          <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-2xl p-4 text-sm text-yellow-300">
            სტატუსის განახლება ჯერ არ დასრულებულა. გადაამოწმე რამდენიმე წამში ან
            დაბრუნდი დეშბორდზე.
          </div>
        )}

        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm bg-primary hover:bg-primary-hover text-primary-foreground transition"
        >
          <Home size={14} />
          დეშბორდზე დაბრუნება
        </button>
      </div>
    </PublicLayout>
  );
}
