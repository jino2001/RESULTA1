import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
} from "lucide-react";
import Button from "../components/Button";
import PublicLayout from "../layouts/PublicLayout";
import { supabase } from "../lib/supabaseClient";

const MIN_PASSWORD_LENGTH = 8;

const getResetErrorMessage = (error) => {
  if (!error) return "პაროლის განახლება ვერ მოხერხდა";

  const message = error.message || "";

  if (/auth session missing|session_not_found|invalid refresh token/i.test(message)) {
    return "პაროლის აღდგენის ბმული არასწორია ან ვადაგასულია. მოითხოვეთ ახალი ბმული.";
  }

  if (/weak password|password/i.test(message)) {
    return "პაროლი უნდა იყოს მინიმუმ 8 სიმბოლო";
  }

  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return "კავშირი ვერ დამყარდა. შეამოწმეთ ინტერნეტი და სცადეთ ხელახლა.";
  }

  return message || "პაროლის განახლება ვერ მოხერხდა";
};

export default function ResetPassword() {
  const navigate = useNavigate();
  const redirectTimerRef = useRef(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [checkingSession, setCheckingSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const verifyRecoverySession = async () => {
      setCheckingSession(true);
      setError("");

      try {
        const { data, error: sessionError } = await supabase.auth.getSession();

        if (cancelled) return;

        if (sessionError) {
          setError(getResetErrorMessage(sessionError));
          return;
        }

        if (!data.session) {
          const code = new URLSearchParams(window.location.search).get("code");

          if (code) {
            const { error: exchangeError } =
              await supabase.auth.exchangeCodeForSession(code);

            if (cancelled) return;

            if (exchangeError) {
              setError(getResetErrorMessage(exchangeError));
            }

            return;
          }

          setError("პაროლის შესაცვლელად გამოიყენეთ ელ.ფოსტაზე მიღებული ბმული.");
        }
      } catch (unexpectedError) {
        if (!cancelled) {
          console.error("Failed to verify password recovery session", unexpectedError);
          setError(getResetErrorMessage(unexpectedError));
        }
      } finally {
        if (!cancelled) {
          setCheckingSession(false);
        }
      }
    };

    verifyRecoverySession();

    return () => {
      cancelled = true;
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const submitNewPassword = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError("პაროლი უნდა იყოს მინიმუმ 8 სიმბოლო");
      return;
    }

    if (password !== confirmPassword) {
      setError("პაროლები ერთმანეთს არ ემთხვევა");
      return;
    }

    setSubmitting(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        setError(getResetErrorMessage(updateError));
        return;
      }

      setSuccess("პაროლი წარმატებით განახლდა. გადამისამართება შესვლის გვერდზე...");
      await supabase.auth.signOut();

      redirectTimerRef.current = window.setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1800);
    } catch (unexpectedError) {
      console.error("Password reset failed", unexpectedError);
      setError(getResetErrorMessage(unexpectedError));
    } finally {
      setSubmitting(false);
    }
  };

  const disabled = submitting || checkingSession || Boolean(success);

  return (
    <PublicLayout>
      <div className="text-center mb-6">
        <div className="inline-flex p-3 rounded-2xl bg-primary/10 text-primary mb-3">
          <KeyRound size={24} />
        </div>
        <h2 className="text-2xl font-bold text-foreground">ახალი პაროლი</h2>
        <p className="text-sm text-muted-foreground mt-1">
          შექმენი ახალი უსაფრთხო პაროლი
        </p>
      </div>

      <form onSubmit={submitNewPassword} className="space-y-4">
        <div>
          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
            <Lock size={11} /> ახალი პაროლი
          </label>
          <input
            type="password"
            placeholder="მინიმუმ 8 სიმბოლო"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (error) setError("");
            }}
            disabled={disabled}
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

        <div>
          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
            <Lock size={11} /> გაიმეორე პაროლი
          </label>
          <input
            type="password"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              if (error) setError("");
            }}
            disabled={disabled}
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

        {checkingSession && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface/70 border border-border">
            <Loader2 size={14} className="text-primary shrink-0 animate-spin" />
            <p className="text-xs text-muted-foreground">ბმული მოწმდება...</p>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/20">
            <AlertCircle size={14} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed text-red-400">{error}</p>
          </div>
        )}

        {success && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-success/10 border border-success/20">
            <CheckCircle2 size={14} className="text-success shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed text-foreground">{success}</p>
          </div>
        )}

        <Button
          type="submit"
          disabled={disabled}
          className="w-full h-11 mt-2 flex items-center justify-center gap-2"
        >
          {submitting ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <KeyRound size={14} />
          )}
          {submitting ? "ახლდება..." : "პაროლის განახლება"}
        </Button>

        <p className="text-center text-sm text-muted-foreground mt-6">
          ახალი ბმული გჭირდება?
          <Link
            to="/forgot-password"
            className="text-primary ml-1 hover:opacity-80 transition font-medium"
          >
            პაროლის აღდგენა
          </Link>
        </p>
      </form>
    </PublicLayout>
  );
}
