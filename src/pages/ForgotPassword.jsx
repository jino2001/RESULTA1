import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
} from "lucide-react";
import Button from "../components/Button";
import PublicLayout from "../layouts/PublicLayout";
import { supabase } from "../lib/supabaseClient";

const SUCCESS_MESSAGE =
  "თუ ეს ელ.ფოსტა რეგისტრირებულია, პაროლის აღდგენის ბმულს მიიღებთ.";

const emailRegex = /\S+@\S+\.\S+/;

const getRecoveryErrorMessage = (error) => {
  if (!error) return "პაროლის აღდგენის ბმულის გაგზავნა ვერ მოხერხდა";

  if (/failed to fetch|networkerror|load failed/i.test(error.message || "")) {
    return "კავშირი ვერ დამყარდა. შეამოწმეთ ინტერნეტი და სცადეთ ხელახლა.";
  }

  return error.message || "პაროლის აღდგენის ბმულის გაგზავნა ვერ მოხერხდა";
};

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submitRecovery = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      setError("შეიყვანეთ ელ. ფოსტა");
      return;
    }

    if (!emailRegex.test(normalizedEmail)) {
      setError("ელ. ფოსტის ფორმატი არასწორია");
      return;
    }

    setSubmitting(true);

    try {
      const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
        {
          redirectTo: `${window.location.origin}/reset-password`,
        },
      );

      if (recoveryError) {
        setError(getRecoveryErrorMessage(recoveryError));
        return;
      }

      setSuccess(SUCCESS_MESSAGE);
    } catch (unexpectedError) {
      console.error("Password recovery failed", unexpectedError);
      setError(getRecoveryErrorMessage(unexpectedError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="text-center mb-6">
        <div className="inline-flex p-3 rounded-2xl bg-primary/10 text-primary mb-3">
          <KeyRound size={24} />
        </div>
        <h2 className="text-2xl font-bold text-foreground">პაროლის აღდგენა</h2>
        <p className="text-sm text-muted-foreground mt-1">
          შეიყვანე ანგარიშის ელ. ფოსტა
        </p>
      </div>

      <form onSubmit={submitRecovery} className="space-y-4">
        <div>
          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
            <Mail size={11} /> ელ. ფოსტა
          </label>
          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError("");
              if (success) setSuccess("");
            }}
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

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
          disabled={submitting}
          className="w-full h-11 mt-2 flex items-center justify-center gap-2"
        >
          {submitting ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Mail size={14} />
          )}
          {submitting ? "იგზავნება..." : "აღდგენის ბმულის გაგზავნა"}
        </Button>

        <p className="text-center text-sm text-muted-foreground mt-6">
          გაგახსენდა პაროლი?
          <Link to="/login" className="text-primary ml-1 hover:opacity-80 transition font-medium">
            შესვლა
          </Link>
        </p>
      </form>
    </PublicLayout>
  );
}
