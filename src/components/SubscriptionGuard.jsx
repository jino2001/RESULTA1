import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { hasProfileAccess, hasSubscriptionAccess } from "../utils/subscriptionAccess";
import { LOCKED_FEATURE_MESSAGE, canUseFeature } from "../utils/planFeatures";

function RetryState({ message, onRetry }) {
  return (
    <div className="h-screen flex flex-col items-center justify-center gap-4 text-center px-4">
      <p className="text-sm text-muted-foreground">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="px-4 py-2 rounded-lg bg-card border border-border text-sm text-foreground hover:bg-surface transition"
      >
        ხელახლა ცდა
      </button>
    </div>
  );
}

function LockedFeature() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="max-w-md rounded-2xl border border-border bg-card p-6 text-center">
        <p className="text-sm font-medium text-foreground">{LOCKED_FEATURE_MESSAGE}</p>
      </div>
    </div>
  );
}

export default function SubscriptionGuard({ children, feature }) {
  const {
    user,
    profile,
    profileError,
    authLoading,
    profileLoading,
    refreshProfile,
  } = useAuth();
  const [timedOut, setTimedOut] = useState(false);
  const [subscriptionAllowed, setSubscriptionAllowed] = useState(false);
  const [subscriptionChecked, setSubscriptionChecked] = useState(false);
  const [subscriptionPlan, setSubscriptionPlan] = useState("");
  const warnedSubscriptionFallbackRef = useRef(false);

  const profileAllowed = useMemo(() => hasProfileAccess(profile), [profile]);
  const allowed = profileAllowed || subscriptionAllowed;

  useEffect(() => {
    if (!authLoading && !profileLoading) {
      setTimedOut(false);
      return undefined;
    }

    const timer = window.setTimeout(() => setTimedOut(true), 8000);
    return () => window.clearTimeout(timer);
  }, [authLoading, profileLoading]);

  useEffect(() => {
    let cancelled = false;

    if (!user?.id || !profile || profileAllowed) {
      setSubscriptionAllowed(false);
      setSubscriptionPlan("");
      setSubscriptionChecked(true);
      return undefined;
    }

    setSubscriptionAllowed(false);
    setSubscriptionPlan("");
    setSubscriptionChecked(false);

    const loadSubscriptionFallback = async () => {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("status, plan, current_period_end")
        .eq("user_id", user.id)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        if (!warnedSubscriptionFallbackRef.current) {
          console.warn("Subscription fallback is unavailable", error);
          warnedSubscriptionFallbackRef.current = true;
        }

        setSubscriptionAllowed(false);
      } else {
        setSubscriptionAllowed(hasSubscriptionAccess(data));
        setSubscriptionPlan(data?.plan || "");
      }

      setSubscriptionChecked(true);
    };

    loadSubscriptionFallback();

    return () => {
      cancelled = true;
    };
  }, [profile, profileAllowed, user?.id]);

  if (
    authLoading ||
    profileLoading ||
    (user && profile && !profileAllowed && !subscriptionChecked)
  ) {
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
      <RetryState
        message={profileError || "პროფილი ვერ ჩაიტვირთა"}
        onRetry={refreshProfile}
      />
    );
  }

  if (!allowed) {
    return <Navigate to="/paywall" replace />;
  }

  const featureProfile =
    subscriptionAllowed && subscriptionPlan
      ? { ...profile, subscription_plan: subscriptionPlan }
      : profile;

  if (feature && !canUseFeature(featureProfile, feature)) {
    return <LockedFeature />;
  }

  return children;
}
