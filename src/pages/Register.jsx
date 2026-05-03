import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Building2,
  User,
  Mail,
  Lock,
  AlertCircle,
  Loader2,
  UserPlus,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PublicLayout from "../layouts/PublicLayout";
import Button from "../components/Button";

export default function Register() {
  const navigate = useNavigate();
  const { register, user } = useAuth();

  const [form, setForm] = useState({
    full_name: "",
    company_name: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      navigate("/dashboard", { replace: true });
    }
  }, [navigate, user]);

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (error) setError("");
  };

  const submitRegister = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.full_name || !form.email || !form.password) {
      setError("გთხოვ, შეავსო ყველა ველი");
      return;
    }

    const emailRegex = /\S+@\S+\.\S+/;
    if (!emailRegex.test(form.email)) {
      setError("ელ. ფოსტის ფორმატი არასწორია");
      return;
    }

    if (form.password.length < 6) {
      setError("პაროლი უნდა იყოს მინ. 6 სიმბოლო");
      return;
    }

    setSubmitting(true);
    try {
      const res = await register({
        full_name: form.full_name,
        company_name: form.company_name,
        email: form.email,
        password: form.password,
      });

      if (!res.ok) {
        setError(res.message);
        return;
      }

      navigate("/paywall");
    } catch (err) {
      setError("რეგისტრაცია ვერ მოხერხდა");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      {/* Header */}
      <div className="text-center mb-6">
        <div className="inline-flex p-3 rounded-2xl bg-primary/10 text-primary mb-3">
          <UserPlus size={24} />
        </div>
        <h2 className="text-2xl font-bold text-foreground">რეგისტრაცია</h2>
        <p className="text-sm text-muted-foreground mt-1">
          შექმენი ანგარიში 30 წამში
        </p>
      </div>

      <form onSubmit={submitRegister} className="space-y-4">
        {/* Name */}
        <div>
          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
            <User size={11} /> სახელი და გვარი
          </label>
          <input
            name="full_name"
            value={form.full_name}
            onChange={change}
            placeholder="შენი სახელი"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

        {/* Company */}
        <div>
          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
            <Building2 size={11} /> კომპანია
          </label>
          <input
            name="company_name"
            value={form.company_name}
            onChange={change}
            placeholder="კომპანიის სახელი"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

        {/* Email */}
        <div>
          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
            <Mail size={11} /> ელ. ფოსტა
          </label>
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={change}
            placeholder="info@example.com"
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
            name="password"
            value={form.password}
            onChange={change}
            placeholder="მინიმუმ 6 სიმბოლო"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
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
            <UserPlus size={14} />
          )}
          {submitting ? "რეგისტრაცია..." : "რეგისტრაცია"}
        </Button>

        {/* Login link */}
        <p className="text-center text-sm text-muted-foreground mt-6">
          უკვე გაქვს ანგარიში?
          <Link to="/login" className="text-primary ml-1 hover:opacity-80 transition font-medium">
            შესვლა
          </Link>
        </p>
      </form>
    </PublicLayout>
  );
}
