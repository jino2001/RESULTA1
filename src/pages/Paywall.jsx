import { Link, Navigate, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Lock,
  User,
  Activity,
  CreditCard,
  Mail,
  ArrowLeft,
  AlertCircle,
  LogOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PublicLayout from "../layouts/PublicLayout";
import { hasProfileAccess } from "../utils/subscriptionAccess";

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
  const allowed = hasProfileAccess(profile);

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
    <PublicLayout>
      <div className="max-w-md mx-auto space-y-5">
        <div className="text-center">
          <div className="inline-flex p-3 rounded-2xl bg-orange-500/10 text-orange-400 mb-3">
            <Lock size={24} />
          </div>
          <h1 className="text-2xl font-bold text-foreground">
            წვდომა შეზღუდულია
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            ამ სერვისის სრულად გამოსაყენებლად საჭიროა ანგარიშის გააქტიურება
          </p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <User size={11} className="opacity-60" />
              მომხმარებელი
            </span>
            <span className="text-foreground font-medium">{user.email}</span>
          </div>

          <div className="border-t border-border" />

          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <Activity size={11} className="opacity-60" />
              სტატუსი
            </span>
            <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-red-500/10 text-red-400 border-red-500/20">
              არააქტიური
            </span>
          </div>

          <div className="border-t border-border" />

          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <CreditCard size={11} className="opacity-60" />
              გადახდა
            </span>
            <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-red-500/10 text-red-400 border-red-500/20">
              არ არის დადასტურებული
            </span>
          </div>
        </div>

        <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex gap-3">
          <AlertCircle size={16} className="text-primary shrink-0 mt-0.5" />
          <div className="text-xs text-foreground/80 space-y-1">
            <p>
              გადახდის შემდეგ ადმინისტრაცია ხელით გაააქტიურებს თქვენს ანგარიშს.
            </p>
          </div>
        </div>

        <div className="text-center text-xs text-muted-foreground">
          შეკითხვებისთვის დაგვიკავშირდით:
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
            to="/payment"
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm bg-primary hover:bg-primary-hover text-primary-foreground transition"
          >
            <CreditCard size={14} />
            გადახდა
          </Link>
          <Link
            to="/login"
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm bg-card border border-border hover:bg-surface text-muted-foreground hover:text-foreground transition"
          >
            <ArrowLeft size={14} />
            მთავარ გვერდზე დაბრუნება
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
