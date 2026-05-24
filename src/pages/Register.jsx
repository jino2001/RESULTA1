import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Building2,
  User,
  Mail,
  Lock,
  Phone,
  AlertCircle,
  Loader2,
  UserPlus,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PublicLayout from "../layouts/PublicLayout";
import Button from "../components/Button";
import { isValidOptionalPhone, normalizeOptionalPhone } from "../utils/phone";

const REQUIRED_CONSENT_MESSAGE =
  "რეგისტრაციის გასაგრძელებლად აუცილებელია გამოყენების პირობებსა და კონფიდენციალურობის პოლიტიკაზე თანხმობა.";
const REQUIRED_MARKETING_CONSENT_MESSAGE =
  "რეგისტრაციის გასაგრძელებლად აუცილებელია მარკეტინგული შეტყობინებების მიღებაზე თანხმობა.";
const REQUIRED_FIELDS_MESSAGE = "გთხოვთ, შეავსოთ რეგისტრაციის ყველა ველი";

export default function Register() {
  const navigate = useNavigate();
  const { register, user } = useAuth();

  const [form, setForm] = useState({
    full_name: "",
    company_name: "",
    contact_phone: "",
    email: "",
    password: "",
  });
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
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

    const normalizedForm = {
      full_name: form.full_name.trim(),
      company_name: form.company_name.trim(),
      contact_phone: normalizeOptionalPhone(form.contact_phone),
      email: form.email.trim(),
      password: form.password,
    };

    if (
      !normalizedForm.full_name ||
      !normalizedForm.company_name ||
      !normalizedForm.contact_phone ||
      !normalizedForm.email ||
      !normalizedForm.password.trim()
    ) {
      setError(REQUIRED_FIELDS_MESSAGE);
      return;
    }

    const emailRegex = /\S+@\S+\.\S+/;
    if (!emailRegex.test(normalizedForm.email)) {
      setError("ელ. ფოსტის ფორმატი არასწორია");
      return;
    }

    if (normalizedForm.password.length < 6) {
      setError("პაროლი უნდა იყოს მინიმუმ 6 სიმბოლო");
      return;
    }

    if (!isValidOptionalPhone(normalizedForm.contact_phone)) {
      setError("საკონტაქტო ნომრის ფორმატი არასწორია");
      return;
    }

    if (!privacyAccepted) {
      setError(REQUIRED_CONSENT_MESSAGE);
      return;
    }

    if (!marketingConsent) {
      setError(REQUIRED_MARKETING_CONSENT_MESSAGE);
      return;
    }

    setSubmitting(true);
    try {
      const res = await register({
        full_name: normalizedForm.full_name,
        company_name: normalizedForm.company_name,
        contact_phone: normalizedForm.contact_phone,
        email: normalizedForm.email,
        password: normalizedForm.password,
        privacyAccepted,
        termsAccepted: privacyAccepted,
        marketingConsent,
        signupUserAgent:
          typeof navigator !== "undefined" ? navigator.userAgent : "",
      });

      if (!res.ok) {
        setError(res.message);
        return;
      }

      navigate("/paywall");
    } catch (err) {
      console.error("Registration failed", err);
      setError("რეგისტრაცია ვერ მოხერხდა");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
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
            required
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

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
            required
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

        <div>
          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
            <Phone size={11} /> საკონტაქტო ნომერი
          </label>
          <input
            name="contact_phone"
            value={form.contact_phone}
            onChange={change}
            placeholder="მაგ: 599 12 34 56"
            disabled={submitting}
            required
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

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
            required
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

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
            required
            className="w-full h-11 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
          />
        </div>

        <div className="rounded-2xl border border-border bg-surface/60 p-3.5 space-y-3">
          <ConsentCheckbox
            id="privacyAccepted"
            checked={privacyAccepted}
            onChange={(event) => {
              setPrivacyAccepted(event.target.checked);
              if (error === REQUIRED_CONSENT_MESSAGE) setError("");
            }}
            required
          >
            ვეთანხმები გამოყენების პირობებსა და კონფიდენციალურობის პოლიტიკას.
          </ConsentCheckbox>

          <div className="ml-6 text-[11px] leading-relaxed text-muted-foreground">
            დოკუმენტები:{" "}
            <Link to="/terms" className="font-semibold text-primary hover:text-primary-hover">
              გამოყენების პირობები
            </Link>
            <span className="mx-1">·</span>
            <Link to="/privacy" className="font-semibold text-primary hover:text-primary-hover">
              კონფიდენციალურობის პოლიტიკა
            </Link>
          </div>

          <ConsentCheckbox
            id="marketingConsent"
            checked={marketingConsent}
            onChange={(event) => {
              setMarketingConsent(event.target.checked);
              if (error === REQUIRED_MARKETING_CONSENT_MESSAGE) setError("");
            }}
            required
          >
            ვეთანხმები მარკეტინგული შეტყობინებების მიღებას.
          </ConsentCheckbox>
        </div>

        {error && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/20">
            <AlertCircle size={14} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed text-red-400">{error}</p>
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
            <UserPlus size={14} />
          )}
          {submitting ? "რეგისტრაცია..." : "რეგისტრაცია"}
        </Button>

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

function ConsentCheckbox({ id, checked, onChange, required = false, children }) {
  return (
    <label htmlFor={id} className="flex items-start gap-2.5 text-left cursor-pointer">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-required={required}
        required={required}
        className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-border bg-input text-primary accent-primary focus:ring-2 focus:ring-primary/30"
      />
      <span className="text-[11px] leading-[1.6] text-foreground">
        {children}
      </span>
    </label>
  );
}
