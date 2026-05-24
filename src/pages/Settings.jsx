import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Save,
  Building2,
  Settings as SettingsIcon,
  Mail,
  Phone,
  Hash,
  MapPin,
  Landmark,
  Languages,
  Calendar,
  CheckCircle2,
  Loader2,
  CreditCard,
  Image as ImageIcon,
  Receipt,
  Info,
  Percent,
} from "lucide-react";
import Toast from "../components/Toast";
import LogoUploader from "../components/LogoUploader";
import { useSettings } from "../context/SettingsContext";
import { calculatePayroll } from "../utils/payroll";
import { isValidOptionalPhone, normalizeOptionalPhone } from "../utils/phone";
import Button from "../components/Button";

/* ───── INPUT FIELD ─────────────────────────────────────── */
function Field({ label, name, value, onChange, placeholder, icon: Icon, type = "text" }) {
  return (
    <div>
      <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
        {Icon && <Icon size={11} />} {label}
      </label>
      <input
        type={type}
        name={name}
        value={value || ""}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
      />
    </div>
  );
}

/* ───── SECTION CARD ────────────────────────────────────── */
function SectionCard({ title, description, icon: Icon, color = "purple", children }) {
  const colorMap = {
    purple: { bg: "bg-primary/10", text: "text-primary" },
    blue: { bg: "bg-blue-500/10", text: "text-blue-400" },
    green: { bg: "bg-green-500/10", text: "text-green-400" },
    orange: { bg: "bg-orange-500/10", text: "text-orange-400" },
  };
  const c = colorMap[color] || colorMap.purple;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border">
        <div className={`p-2 rounded-xl ${c.bg}`}>
          <Icon className={c.text} size={16} />
        </div>
        <div>
          <h3 className="text-sm font-bold text-foreground">{title}</h3>
          {description && (
            <p className="text-[11px] text-muted-foreground mt-0.5">{description}</p>
          )}
        </div>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

/* ───── TOGGLE SWITCH ───────────────────────────────────── */
function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
        checked ? "bg-primary" : "bg-border"
      } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

/* ───── MAIN ────────────────────────────────────────────── */
export default function Settings() {
  const { settings, updateSettings, loading, error: loadError } = useSettings();
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  const handleChange = useCallback((e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }, []);

  const updateTax = useCallback((field, value) => {
    const topLevelKey =
      field === "enabled"
        ? "payrollEnabled"
        : field === "incomeTaxRate" || field === "pensionEmployeeRate"
        ? field
        : null;

    setForm((prev) => ({
      ...prev,
      ...(topLevelKey ? { [topLevelKey]: value } : {}),
      taxSettings: { ...(prev.taxSettings || {}), [field]: value },
    }));
  }, []);

  const save = useCallback(async () => {
    setSubmitting(true);
    setError("");
    try {
      const cleanForm = {
        ...form,
        taxSettings: { ...(form.taxSettings || {}) },
      };

      delete cleanForm.taxSettings.pensionEmployerRate;
      cleanForm.contactPhone = normalizeOptionalPhone(cleanForm.contactPhone);

      if (!isValidOptionalPhone(cleanForm.contactPhone)) {
        setError("საკონტაქტო ნომრის ფორმატი არასწორია");
        return;
      }

      const result = await updateSettings(cleanForm);
      if (!result?.ok) {
        setError(result?.message || "პარამეტრების შენახვა ვერ მოხერხდა");
        return;
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error("Failed to save settings:", err);
      setError("პარამეტრების შენახვა ვერ მოხერხდა");
    } finally {
      setSubmitting(false);
    }
  }, [form, updateSettings]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!form) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 text-center text-sm text-muted-foreground">
        პარამეტრების ჩატვირთვა ვერ მოხერხდა
      </div>
    );
  }

  const taxPreview = calculatePayroll(1000, form.taxSettings);

  return (
    <div className="space-y-6 pb-10 text-foreground">
      {saved && <Toast message="ცვლილებები წარმატებით შეინახა!" />}

      {loadError && <Toast message={loadError} type="error" />}

      {error && <Toast message={error} type="error" />}

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">პარამეტრები</h1>
          <p className="text-sm text-muted-foreground mt-1">
            კომპანიისა და პლატფორმის დეტალების მართვა
          </p>
        </div>
        <Link
          to="/payment"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary/20 bg-primary/10 px-4 py-2.5 text-sm font-medium text-primary transition hover:bg-primary/15"
        >
          <CreditCard size={14} />
          გადახდა
        </Link>
        <Button
          onClick={save}
          disabled={submitting}
          className="flex items-center gap-2 min-w-[200px] justify-center"
        >
          {submitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          {submitting ? "შენახვა..." : "ცვლილებების შენახვა"}
        </Button>
      </div>

      <SectionCard
        title="ანგარიშის საკონტაქტო ინფორმაცია"
        icon={Phone}
        color="green"
      >
        <div className="max-w-xl space-y-2">
          <Field
            label="საკონტაქტო ნომერი"
            name="contactPhone"
            value={form.contactPhone}
            onChange={handleChange}
            placeholder="მაგ: 599 12 34 56"
            icon={Phone}
          />
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            ეს ნომერი გამოიყენება ანგარიშთან დაკავშირებული კომუნიკაციისთვის და არ არის კომპანიის საკონტაქტო ნომერი.
          </p>
        </div>
      </SectionCard>

      {/* MAIN GRID — Company + Platform */}
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="კომპანიის დეტალები"
          description="ეს ინფორმაცია გამოჩნდება ინვოისებზე და დოკუმენტებზე"
          icon={Building2}
          color="purple"
        >
          <div className="space-y-4">
            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
                <ImageIcon size={11} /> კომპანიის ლოგო
              </label>
              <div className="bg-input border border-border rounded-xl p-4">
                <LogoUploader
                  value={form.companyLogoUrl || form.logo}
                  onChange={(logo) =>
                    setForm({ ...form, companyLogoUrl: logo, logoUrl: logo, logo })
                  }
                />
              </div>
            </div>

            <Field
              label="კომპანიის დასახელება"
              name="companyName"
              value={form.companyName}
              onChange={handleChange}
              placeholder="შენი კომპანია LLC"
              icon={Building2}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field
                label="ელ. ფოსტა"
                name="companyEmail"
                type="email"
                value={form.companyEmail || form.email}
                onChange={handleChange}
                placeholder="info@company.com"
                icon={Mail}
              />
              <Field
                label="ტელეფონი"
                name="companyPhone"
                value={form.companyPhone || form.phone}
                onChange={handleChange}
                placeholder="+995 5XX XX XX XX"
                icon={Phone}
              />
            </div>

            <Field
              label="საიდენტიფიკაციო კოდი"
              name="companyCode"
              value={form.companyCode || form.code}
              onChange={handleChange}
              placeholder="123456789"
              icon={Hash}
            />

            <Field
              label="იურიდიული მისამართი"
              name="companyAddress"
              value={form.companyAddress || form.address}
              onChange={handleChange}
              placeholder="ქალაქი, ქუჩა, ნომერი"
              icon={MapPin}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field
                label="ბანკის დასახელება"
                name="bankName"
                value={form.bankName}
                onChange={handleChange}
                placeholder="თიბისი ბანკი"
                icon={Landmark}
              />
              <Field
                label="საბანკო ანგარიში (IBAN)"
                name="iban"
                value={form.iban || form.bankAccount || form.bank}
                onChange={handleChange}
                placeholder="GE00TB00XXXXXX..."
                icon={Landmark}
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="პლატფორმის პარამეტრები"
          description="ვალუტა, ენა და ინტერფეისის ფორმატები"
          icon={SettingsIcon}
          color="blue"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field
                label="ძირითადი ვალუტა"
                name="defaultCurrency"
                value={form.defaultCurrency || form.currency}
                onChange={handleChange}
                placeholder="GEL"
                icon={CreditCard}
              />
              <Field
                label="ენის პარამეტრი"
                name="language"
                value={form.language}
                onChange={handleChange}
                placeholder="ქართული"
                icon={Languages}
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
                <Calendar size={11} /> თარიღის ფორმატი
              </label>
              <select
                name="dateFormat"
                value={form.dateFormat || "YYYY-MM-DD"}
                onChange={handleChange}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition appearance-none"
              >
                <option value="YYYY-MM-DD" className="bg-surface">YYYY-MM-DD</option>
                <option value="DD/MM/YYYY" className="bg-surface">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY" className="bg-surface">MM/DD/YYYY</option>
              </select>
            </div>

            <div className="p-4 rounded-xl bg-primary/5 border border-primary/20">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">
                ფორმატის მაგალითი
              </p>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">ვალუტა:</span>
                  <span className="font-mono text-foreground">{form.defaultCurrency || form.currency || "GEL"} 1,234.56</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">თარიღი:</span>
                  <span className="font-mono text-foreground">
                    {(() => {
                      const today = new Date();
                      const yyyy = today.getFullYear();
                      const mm = String(today.getMonth() + 1).padStart(2, "0");
                      const dd = String(today.getDate()).padStart(2, "0");
                      const fmt = form.dateFormat || "YYYY-MM-DD";
                      return fmt.replace("YYYY", yyyy).replace("MM", mm).replace("DD", dd);
                    })()}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">ენა:</span>
                  <span className="text-foreground">{form.language || "ქართული"}</span>
                </div>
              </div>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* TAX SETTINGS — full width */}
      <SectionCard
        title="ხელფასის გადასახადები"
        description="დასაქმებულის საპენსიო და საშემოსავლო — ავტომატურად დაითვლება ხელფასების გადახდისას"
        icon={Receipt}
        color="green"
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between p-4 rounded-xl bg-surface border border-border">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Percent size={14} />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">გადასახადების დაკავება</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  თუ ჩართულია — ხელფასიდან ავტომატურად დაიჭრება დასაქმებულის საპენსიო და საშემოსავლო
                </p>
              </div>
            </div>
            <Toggle
              checked={form.taxSettings?.enabled !== false}
              onChange={(v) => updateTax("enabled", v)}
            />
          </div>

          <div className={`grid grid-cols-1 md:grid-cols-2 gap-3 transition-opacity ${
            form.taxSettings?.enabled === false ? "opacity-40" : ""
          }`}>
            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
                <Percent size={11} /> საშემოსავლო (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={form.taxSettings?.incomeTaxRate ?? 20}
                onChange={(e) => updateTax("incomeTaxRate", parseFloat(e.target.value) || 0)}
                disabled={form.taxSettings?.enabled === false}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm font-mono text-foreground transition disabled:cursor-not-allowed"
              />
              <p className="text-[10px] text-muted-foreground mt-1">
                იჭრება საპენსიოს შემდეგ დარჩენილი ბაზიდან
              </p>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
                <Percent size={11} /> საპენსიო — დასაქმებული (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={form.taxSettings?.pensionEmployeeRate ?? 2}
                onChange={(e) => updateTax("pensionEmployeeRate", parseFloat(e.target.value) || 0)}
                disabled={form.taxSettings?.enabled === false}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm font-mono text-foreground transition disabled:cursor-not-allowed"
              />
              <p className="text-[10px] text-muted-foreground mt-1">
                იჭრება ბრუტო ხელფასიდან
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/20">
            <div className="flex items-center gap-2 mb-3">
              <Info size={12} className="text-blue-400" />
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">
                მაგალითი — ბრუტო ხელფასი ₾ 1,000
              </p>
            </div>

            {taxPreview.taxesEnabled ? (
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">ბრუტო ხელფასი</span>
                  <span className="font-mono text-foreground font-bold">₾ 1,000.00</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">საპენსიო ({taxPreview.rates.pensionEmployee}%)</span>
                  <span className="font-mono text-red-400">−₾ {taxPreview.pensionEmployee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">საშემოსავლო ({taxPreview.rates.incomeTax}%)</span>
                  <span className="font-mono text-red-400">−₾ {taxPreview.incomeTax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground font-bold">ხელზე ასაღები</span>
                  <span className="font-mono text-green-400 font-bold">₾ {taxPreview.netPay.toFixed(2)}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground italic">
                გადასახადები გათიშულია — ხელფასი გადაიხდება სრულად, ხელზე ასაღები = ₾ 1,000
              </p>
            )}
          </div>
        </div>
      </SectionCard>

      <div className="flex justify-end gap-3 pt-4 border-t border-border">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {saved && (
            <span className="flex items-center gap-1.5 text-green-400">
              <CheckCircle2 size={14} />
              შენახულია
            </span>
          )}
        </div>
        <Button
          onClick={save}
          disabled={submitting}
          className="flex items-center gap-2 min-w-[200px] justify-center"
        >
          {submitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          {submitting ? "შენახვა..." : "ცვლილებების შენახვა"}
        </Button>
      </div>
    </div>
  );
}
