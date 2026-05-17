import { Navigate, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Briefcase,
  Check,
  CreditCard,
  Gift,
  Info,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Rocket,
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
      <div className="mx-auto max-w-6xl space-y-7 rounded-[28px] border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/90 p-4 shadow-2xl shadow-slate-900/10 dark:border-slate-700/70 dark:from-slate-950/90 dark:to-slate-900/80 dark:shadow-purple-950/20 sm:p-6 lg:p-8">
        <div className="text-center max-w-3xl mx-auto">
          <div className="mb-6 rounded-3xl border border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 p-4 space-y-3 text-left shadow-sm shadow-green-900/5 dark:border-green-500/25 dark:from-green-500/10 dark:to-emerald-500/5 dark:shadow-green-950/10">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-green-200 bg-white text-green-600 shadow-sm dark:border-green-500/25 dark:bg-green-500/10 dark:text-green-300 shrink-0">
                  <Gift size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-950 dark:text-slate-100">უფასო მოთხოვნა</p>
                  <p className="text-[11px] font-medium text-green-700 dark:text-green-300">19.99 ₾ პაკეტი, 30 დღე ადმინისტრატორის დამტკიცებით</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-green-200 bg-white px-3 py-1 text-[10px] font-bold text-green-700 shadow-sm dark:border-green-500/25 dark:bg-green-500/10 dark:text-green-300">
                FREE
              </span>
            </div>

            {freeRequestChecking ? (
              <div className="w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm leading-snug bg-white/80 border border-green-200 text-slate-600 dark:bg-slate-900/80 dark:border-green-500/20 dark:text-slate-300">
                <Loader2 size={14} className="animate-spin" />
                მოთხოვნის სტატუსი მოწმდება...
              </div>
            ) : freeRequestAvailability.available ? (
              <button
                type="button"
                onClick={handleFreePackageRequest}
                disabled={freeRequestLoadingPlan === FREE_REQUEST_PLAN_ID || Boolean(freeRequestLoadingPlan)}
                className="w-full min-h-12 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm leading-snug bg-green-600 hover:bg-green-700 text-white font-bold shadow-lg shadow-green-900/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500/50 disabled:opacity-60 disabled:cursor-not-allowed"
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
              <div className="w-full rounded-2xl bg-white/80 border border-green-200 px-4 py-3 text-sm font-semibold text-green-700 dark:bg-slate-900/80 dark:border-green-500/20 dark:text-green-300">
                {freeRequestAvailability.message}
              </div>
            ) : null}
          </div>
          <div className="inline-flex p-4 rounded-3xl bg-primary/10 text-primary mb-4 ring-1 ring-primary/15 shadow-sm dark:shadow-purple-950/20">
            <Lock size={26} />
          </div>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight text-slate-950 dark:text-white">
            აირჩიე Resulta-ს სატესტო გეგმა
          </h1>
          <p className="text-sm md:text-base leading-relaxed text-slate-600 dark:text-slate-300 mt-3">
            გადახდა შესრულდება Flitt-ის sandbox checkout გვერდზე. ბარათის მონაცემები
            Resulta-ში არ ინახება და არ მუშავდება.
          </p>
        </div>

        <div className="grid gap-3 rounded-3xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900/80 md:grid-cols-3 md:divide-x md:divide-slate-200 md:dark:divide-slate-700">
          <div className="flex justify-between items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-950/50 md:block md:space-y-2 md:bg-transparent md:dark:bg-transparent">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Mail size={14} className="text-primary" />
              მომხმარებელი
            </span>
            <span className="text-slate-950 dark:text-slate-100 font-semibold break-all">{user.email}</span>
          </div>

          <div className="flex justify-between items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-950/50 md:block md:space-y-2 md:bg-transparent md:dark:bg-transparent md:pl-5">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Layers size={14} className="text-primary" />
              სტატუსი
            </span>
            <span className="inline-flex px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-red-50 text-red-600 border-red-200 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/25">
              {profile.subscription_status || "inactive"}
            </span>
          </div>

          <div className="flex justify-between items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-950/50 md:block md:space-y-2 md:bg-transparent md:dark:bg-transparent md:pl-5">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <CreditCard size={14} className="text-primary" />
              გადახდის რეჟიმი
            </span>
            <span className="inline-flex px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-primary/10 text-primary border-primary/20 dark:border-primary/30">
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

        <div className="grid gap-5 lg:grid-cols-2">
          {plans.map((plan) => {
            const loading = paymentLoadingPlan === plan.id;
            const isBusiness = plan.id === FREE_REQUEST_PLAN_ID;
            const PlanIcon = isBusiness ? Briefcase : Rocket;

            return (
              <div
                key={plan.id}
                className={`relative min-w-0 overflow-hidden rounded-3xl border p-5 shadow-sm transition ${
                  isBusiness
                    ? "border-purple-300 bg-white shadow-purple-900/10 ring-1 ring-purple-100 dark:border-purple-500/45 dark:bg-slate-900 dark:ring-purple-500/15"
                    : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/80"
                } flex flex-col gap-5`}
              >
                {isBusiness && (
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-purple-500 to-blue-500" />
                )}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-2xl border ${
                          isBusiness
                            ? "border-purple-200 bg-purple-50 text-primary dark:border-purple-500/30 dark:bg-purple-500/10 dark:text-purple-300"
                            : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                        }`}
                      >
                        <PlanIcon size={18} />
                      </span>
                      <div>
                      <h2 className="text-lg font-bold text-slate-950 dark:text-slate-100">{plan.name}</h2>
                      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 mt-1">
                        {plan.description}
                      </p>
                      </div>
                    </div>
                    <span className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase ${
                      isBusiness
                        ? "border-purple-200 bg-purple-50 text-primary dark:border-purple-500/30 dark:bg-purple-500/10 dark:text-purple-300"
                        : "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    }`}>
                      Test
                    </span>
                  </div>
                  <div className="mt-5">
                    <span className="text-4xl font-black tracking-tight text-slate-950 dark:text-white whitespace-nowrap">
                      {plan.price}
                    </span>
                    <span className="text-sm font-medium text-slate-500 dark:text-slate-400"> / თვე</span>
                  </div>
                </div>

                <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 flex-1">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <Check size={15} className="text-green-500 dark:text-green-400 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>

                {paymentSettingsLoading ? (
                  <div className="w-full min-h-12 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm leading-snug bg-slate-50 border border-slate-200 text-slate-500 dark:bg-slate-950 dark:border-slate-700 dark:text-slate-300">
                    <Loader2 size={14} className="animate-spin" />
                    გადახდის მეთოდები იტვირთება...
                  </div>
                ) : showCardPaymentActions ? (
                  <button
                    type="button"
                    onClick={() => handleFlittPayment(plan.id)}
                    disabled={loading}
                    className="w-full min-h-12 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm leading-snug bg-primary hover:bg-primary-hover text-primary-foreground font-bold shadow-lg shadow-purple-900/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none"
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
                  <div className="w-full min-h-12 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm leading-snug bg-slate-50 border border-slate-200 text-slate-500 dark:bg-slate-950 dark:border-slate-700 dark:text-slate-300">
                    ბარათით გადახდა დროებით გამორთულია
                  </div>
                )}

              </div>
            );
          })}
        </div>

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

        <BankTransferDetails
          settings={paymentSettings}
          loading={paymentSettingsLoading}
        />

        {!paymentSettingsLoading && noPaymentMethods && (
          <div className="rounded-3xl border border-yellow-200 bg-yellow-50 p-4 text-sm font-medium text-yellow-800 shadow-sm dark:border-yellow-500/30 dark:bg-yellow-500/10 dark:text-yellow-200">
            ამ ეტაპზე გადახდის მეთოდი დროებით მიუწვდომელია. დაგვიკავშირდით ადმინისტრატორთან.
          </div>
        )}

        {showCardPaymentActions && (
          <div className="rounded-3xl border border-blue-200 bg-blue-50 p-4 flex gap-3 text-blue-900 shadow-sm dark:border-primary/25 dark:bg-primary/10 dark:text-slate-200">
            <Info size={16} className="text-primary shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed space-y-1">
              <p>
                Local development-ზე Flitt checkout გვერდზე გადამისამართება იმუშავებს,
                მაგრამ callback-ის მისაღებად საჭიროა https://app.resulta.ge ან ngrok/localtunnel.
              </p>
            </div>
          </div>
        )}

        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-950 shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 dark:text-slate-300 dark:hover:text-white"
          >
            <ArrowLeft size={14} />
            მთავარ გვერდზე დაბრუნება
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold bg-red-50 border border-red-200 hover:bg-red-100 text-red-600 shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/35 disabled:opacity-60 disabled:cursor-not-allowed dark:bg-red-500/10 dark:border-red-500/25 dark:hover:bg-red-500/15 dark:text-red-300"
          >
            <LogOut size={14} />
            {isSigningOut ? "გასვლა..." : "ანგარიშიდან გასვლა"}
          </button>
        </div>
      </div>
    </PublicLayout>
  );
}
