import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, authLoading, refreshProfile } = useAuth();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      setTimedOut(false);
      return undefined;
    }

    const timer = window.setTimeout(() => setTimedOut(true), 8000);
    return () => window.clearTimeout(timer);
  }, [authLoading]);

  if (authLoading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4 bg-background text-muted-foreground">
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

  return children;
}
