import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { hasProfileAccess } from "../utils/subscriptionAccess";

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

export default function SubscriptionGuard({ children }) {
  const {
    user,
    profile,
    profileError,
    authLoading,
    profileLoading,
    refreshProfile,
  } = useAuth();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!authLoading && !profileLoading) {
      setTimedOut(false);
      return undefined;
    }

    const timer = window.setTimeout(() => setTimedOut(true), 8000);
    return () => window.clearTimeout(timer);
  }, [authLoading, profileLoading]);

  const allowed = useMemo(() => hasProfileAccess(profile), [profile]);

  useEffect(() => {
    console.debug("[subscription] access result", allowed);
  }, [allowed]);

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
      <RetryState
        message={profileError || "პროფილი ვერ ჩაიტვირთა"}
        onRetry={refreshProfile}
      />
    );
  }

  if (!allowed) {
    return <Navigate to="/paywall" replace />;
  }

  return children;
}
