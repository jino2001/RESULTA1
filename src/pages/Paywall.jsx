import { Navigate, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Check,
  CreditCard,
  Gift,
  Loader2,
  Lock,
  LogOut,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PublicLayout from "../layouts/PublicLayout";
import { supabase } from "../lib/supabaseClient";
import BankTransferDetails from "../components/BankTransferDetails";
import usePlatformPaymentSettings from "../hooks/usePlatformPaymentSettings";
import { hasProfileAccess } from "../utils/subscriptionAccess";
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

const plans = [
  {
    id: "starter_999",
    name: "Start",
    price: "9.99₾",
    description: "საწყისი გეგმა მცირე ბიზნესისთვის",
    features: ["ინვოისები", "კლიენტები", "ძირითადი რეპორტები"],
  },
  {
    id: "business_1999",
    name: "Business",
    price: "19.99₾",
    description: "ყოველდღიური ოპერაციების სრული მართვა",
    features: ["ყველა მოდული", "დოკუმენტები და შაბლონები", "ანალიტიკა და ექსპორტები"],
  },
];
const checkoutEndpoint = "/.netlify/functions/flitt-create-checkout";

const readCheckoutResponse = async (response) => {
  const text = await response.text();

  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    const isHtml = /^\s*</.test(text);

    return {
      error:
        window.location.port === "5173"
          ? "Netlify Functions are not available on the Vite dev server. Run the app with netlify dev and open http://localhost:8888."
          : isHtml
            ? "Checkout function returned HTML instead of JSON. Redeploy with public/_redirects and make sure Netlify Functions are included."
          : "Checkout function returned an invalid response.",
      raw: text.slice(0, 300),
    };
  }
};

export default function Paywall() {
  const navigate = useNavigate();
  const {
    user,
    profile,
    profileError,
    authLoading,
    profileLoading,
    refreshProfile,
    logout,
  } = useAuth();
  const [timedOut, setTimedOut] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [paymentLoadingPlan, setPaymentLoadingPlan] = useState(null);
  const [freeRequestLoadingPlan, setFreeRequestLoadingPlan] = useState(null);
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
    cardPaymentEnabled,
    bankTransferEnabled,
    flittSandboxEnabled,
    noPaymentMethods,
  } = usePlatformPaymentSettings();
  const allowed = hasProfileAccess(profile);
  const showCardPaymentActions = !paymentSettingsLoading && cardPaymentEnabled;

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

  const handleFlittPayment = async (plan) => {
    if (!cardPaymentEnabled) {
      return;
    }

    if (!user) {
      alert("გეგმის გასააქტიურებლად ჯერ გაიარე ავტორიზაცია.");
      navigate("/login");
      return;
    }

    try {
      setPaymentLoadingPlan(plan);

      const response = await fetch(checkoutEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          plan,
          userId: user?.id,
          email: user?.email,
        }),
      });

      const data = await readCheckoutResponse(response);

      if (!response.ok || !data.checkout_url) {
        console.error("Flitt checkout error:", data);
        alert(
          data.error ||
            "გადახდის ლინკის შექმნა ვერ მოხერხდა. გაუშვი აპი netlify dev-ით.",
        );
        return;
      }

      window.location.href = data.checkout_url;
    } catch (error) {
      console.error("Payment redirect error:", error);
      alert(
        window.location.port === "5173"
          ? "გადახდის სატესტო checkout მუშაობს Netlify Functions-ით. გაუშვი netlify dev და გახსენი http://localhost:8888"
          : "გადახდის პროცესის დაწყება ვერ მოხერხდა",
      );
    } finally {
      setPaymentLoadingPlan(null);
    }
  };

  const handleFreePackageRequest = async () => {
    if (!user?.id) {
      alert("ავტორიზაცია აუცილებელია მოთხოვნის გასაგზავნად.");
      navigate("/login");
      return;
    }

    setFreeRequestLoadingPlan(FREE_REQUEST_PLAN_ID);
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
      setFreeRequestLoadingPlan(null);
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

  useEffect(() => {
    if (!authLoading && !profileLoading) {
      setTimedOut(false);
      return undefined;
    }

    const timer = window.setTimeout(() => setTimedOut(true), 8000);
    return () => window.clearTimeout(timer);
  }, [authLoading, profileLoading]);

  if (authLoading || profileLoading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4">
        <div>იტვირთება...</div>
        {timedOut && (
          <button
            type="button"
            onClick={refreshProfile}
            className="px-4 py-2 rounded-lg bg-card border border-border text-sm text-foreground hover:bg-surface transition"
          >
            ხელახლა ცდა
          </button>
        )}
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4 text-center px-4">
        <p className="text-sm text-muted-foreground">
          {profileError || "პროფილი ვერ ჩაიტვირთა"}
        </p>
        <button
          type="button"
          onClick={refreshProfile}
          className="px-4 py-2 rounded-lg bg-card border border-border text-sm text-foreground hover:bg-surface transition"
        >
          ხელახლა ცდა
        </button>
      </div>
    );
  }

  if (allowed) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <PublicLayout wide>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="text-center max-w-2xl mx-auto">
          <div className="mb-5 rounded-2xl border border-green-500/30 bg-green-500/10 p-3 space-y-2 text-left shadow-[0_0_0_1px_rgba(34,197,94,0.08)]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-green-500/15 text-green-400 shrink-0">
                  <Gift size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">უფასო მოთხოვნა</p>
                  <p className="text-[11px] text-green-300">19.99 ₾ პაკეტი, 30 დღე ადმინისტრატორის დამტკიცებით</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-green-500/30 bg-green-500/15 px-2.5 py-1 text-[10px] font-bold text-green-300">
                FREE
              </span>
            </div>

            {freeRequestChecking ? (
              <div className="w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm leading-snug bg-card/80 border border-green-500/20 text-muted-foreground">
                <Loader2 size={14} className="animate-spin" />
                მოთხოვნის სტატუსი მოწმდება...
              </div>
            ) : freeRequestAvailability.available ? (
              <button
                type="button"
                onClick={handleFreePackageRequest}
                disabled={freeRequestLoadingPlan === FREE_REQUEST_PLAN_ID || Boolean(freeRequestLoadingPlan)}
                className="w-full min-h-12 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm leading-snug bg-green-500 hover:bg-green-600 text-white font-bold transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {freeRequestLoadingPlan === FREE_REQUEST_PLAN_ID ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    მოთხოვნა იგზავნება...
                  </>
                ) : (
                  <>
                    <Gift size={15} />
                    მოითხოვე პაკეტი უფასოდ
                  </>
                )}
              </button>
            ) : freeRequestAvailability.message ? (
              <div className="w-full rounded-xl bg-card/80 border border-green-500/20 px-4 py-3 text-sm font-medium text-green-200">
                {freeRequestAvailability.message}
              </div>
            ) : null}
          </div>
          <div className="inline-flex p-3 rounded-2xl bg-primary/10 text-primary mb-3">
            <Lock size={24} />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            აირჩიე Resulta-ს სატესტო გეგმა
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            გადახდა შესრულდება Flitt-ის sandbox checkout გვერდზე. ბარათის მონაცემები
            Resulta-ში არ ინახება და არ მუშავდება.
          </p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-5 grid gap-3 md:grid-cols-3">
          <div className="flex justify-between items-center text-sm md:block md:space-y-1">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <User size={12} className="opacity-60" />
              მომხმარებელი
            </span>
            <span className="text-foreground font-medium break-all">{user.email}</span>
          </div>

          <div className="flex justify-between items-center text-sm md:block md:space-y-1">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <Activity size={12} className="opacity-60" />
              სტატუსი
            </span>
            <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-red-500/10 text-red-400 border-red-500/20">
              {profile.subscription_status || "inactive"}
            </span>
          </div>

          <div className="flex justify-between items-center text-sm md:block md:space-y-1">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <CreditCard size={12} className="opacity-60" />
              გადახდის რეჟიმი
            </span>
            <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-primary/10 text-primary border-primary/20">
              {cardPaymentEnabled
                ? flittSandboxEnabled
                  ? "Flitt Sandbox"
                  : "Card"
                : bankTransferEnabled
                  ? "Bank Transfer"
                  : "Unavailable"}
            </span>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {plans.map((plan) => {
            const loading = paymentLoadingPlan === plan.id;

            return (
              <div
                key={plan.id}
                className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-5 min-w-0"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-foreground">{plan.name}</h2>
                      <p className="text-xs text-muted-foreground mt-1">
                        {plan.description}
                      </p>
                    </div>
                    <span className="rounded-xl bg-primary/10 text-primary px-2.5 py-1 text-[10px] font-bold uppercase">
                      Test
                    </span>
                  </div>
                  <div className="mt-5">
                    <span className="text-3xl font-black text-foreground whitespace-nowrap">
                      {plan.price}
                    </span>
                    <span className="text-sm text-muted-foreground"> / თვე</span>
                  </div>
                </div>

                <ul className="space-y-2 text-sm text-muted-foreground flex-1">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <Check size={14} className="text-green-400 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>

                {paymentSettingsLoading ? (
                  <div className="w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm leading-snug bg-surface border border-border text-muted-foreground">
                    <Loader2 size={14} className="animate-spin" />
                    გადახდის მეთოდები იტვირთება...
                  </div>
                ) : showCardPaymentActions ? (
                  <button
                    type="button"
                    onClick={() => handleFlittPayment(plan.id)}
                    disabled={loading}
                    className="w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm leading-snug bg-primary hover:bg-primary-hover text-primary-foreground transition disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        გადახდის გვერდზე გადასვლა...
                      </>
                    ) : (
                      <>
                        <CreditCard size={14} />
                        {plan.price} გეგმის გააქტიურება
                      </>
                    )}
                  </button>
                ) : (
                  <div className="w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm leading-snug bg-surface border border-border text-muted-foreground">
                    ბარათით გადახდა დროებით გამორთულია
                  </div>
                )}

              </div>
            );
          })}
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

        <BankTransferDetails
          settings={paymentSettings}
          loading={paymentSettingsLoading}
        />

        {!paymentSettingsLoading && noPaymentMethods && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-2xl p-4 text-sm text-yellow-200">
            ამ ეტაპზე გადახდის მეთოდი დროებით მიუწვდომელია. დაგვიკავშირდით ადმინისტრატორთან.
          </div>
        )}

        {showCardPaymentActions && (
          <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex gap-3">
            <AlertCircle size={16} className="text-primary shrink-0 mt-0.5" />
            <div className="text-xs text-foreground/80 space-y-1">
              <p>
                Local development-ზე Flitt checkout გვერდზე გადამისამართება იმუშავებს,
                მაგრამ callback-ის მისაღებად საჭიროა https://app.resulta.ge ან ngrok/localtunnel.
              </p>
            </div>
          </div>
        )}

        <div className="pt-2 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm bg-card border border-border hover:bg-surface text-muted-foreground hover:text-foreground transition"
          >
            <ArrowLeft size={14} />
            მთავარ გვერდზე დაბრუნება
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm bg-red-500/10 border border-red-500/20 hover:bg-red-500/15 text-red-500 transition disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <LogOut size={14} />
            {isSigningOut ? "გასვლა..." : "ანგარიშიდან გასვლა"}
          </button>
        </div>
      </div>
    </PublicLayout>
  );
}
