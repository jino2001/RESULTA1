import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { Mail, Lock, AlertCircle, Loader2, LogIn } from "lucide-react";
import Button from "../components/Button";
import PublicLayout from "../layouts/PublicLayout";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const navigate = useNavigate();
  const { login, user } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      navigate("/dashboard", { replace: true });
    }
  }, [navigate, user]);

  const submitLogin = async (e) => {
    e.preventDefault();
    setError("");

    if (!email || !password) {
      setError("შეიყვანეთ ელ. ფოსტა და პაროლი");
      return;
    }

    setSubmitting(true);
    try {
      const res = await login(email, password);

      if (!res.ok) {
        setError(res.message);
        return;
      }

      navigate("/dashboard");
    } catch (err) {
      setError("შესვლა ვერ მოხერხდა");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      {/* Header */}
      <div className="text-center mb-6">
        <div className="inline-flex p-3 rounded-2xl bg-primary/10 text-primary mb-3">
          <LogIn size={24} />
        </div>
        <h2 className="text-2xl font-bold text-foreground">შესვლა</h2>
        <p className="text-sm text-muted-foreground mt-1">
          შედი შენი ანგარიშით
        </p>
      </div>

      <form onSubmit={submitLogin} className="space-y-4">
        {/* Email */}
        <div>
          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
            <Mail size={11} /> ელ. ფოსტა
          </label>
          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }}
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

        {/* Password */}
        <div>
          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
            <Lock size={11} /> პაროლი
          </label>
          <input
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }}
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
          <div className="flex justify-end mt-2">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-primary hover:opacity-80 transition"
            >
              დაგავიწყდა პაროლი?
            </Link>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/20">
            <AlertCircle size={14} className="text-red-400 shrink-0" />
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}

        {/* Submit */}
        <Button
          type="submit"
          disabled={submitting}
          className="w-full h-11 mt-2 flex items-center justify-center gap-2"
        >
          {submitting ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <LogIn size={14} />
          )}
          {submitting ? "შესვლა..." : "შესვლა"}
        </Button>

        {/* Register link */}
        <p className="text-center text-sm text-muted-foreground mt-6">
          არ გაქვს ანგარიში?
          <Link to="/register" className="text-primary ml-1 hover:opacity-80 transition font-medium">
            რეგისტრაცია
          </Link>
        </p>
      </form>
    </PublicLayout>
  );
}
