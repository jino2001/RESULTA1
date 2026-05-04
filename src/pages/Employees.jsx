import { useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  Users,
  UserCheck,
  UserX,
  Edit2,
  Trash2,
  X,
  Mail,
  Phone,
  Briefcase,
  Calendar,
  Clock,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  ExternalLink,
  Download,
  FilterX,
  Wallet,
  Save,
  ChevronRight,
} from "lucide-react";
import { useEmployees } from "../context/EmployeesContext";
import { useExpenses } from "../context/ExpensesContext";
import Button from "../components/Button";

/* ───── UTILS ───────────────────────────────────────────── */
const parseNumber = (value, fallback = 0) => {
  const num = typeof value === "number" ? value : parseFloat(value);
  return isNaN(num) ? fallback : num;
};

const formatCurrency = (v = 0) =>
  `₾ ${Number(v || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("ka-GE", {
      year: "numeric", month: "short", day: "numeric",
    });
  } catch {
    return dateStr;
  }
};

const DAYS_OF_WEEK = [
  { key: "monday",    label: "ორშ" },
  { key: "tuesday",   label: "სამ" },
  { key: "wednesday", label: "ოთხ" },
  { key: "thursday",  label: "ხუთ" },
  { key: "friday",    label: "პარ" },
  { key: "saturday",  label: "შაბ" },
  { key: "sunday",    label: "კვი" },
];

const SALARY_TYPE_LABELS = {
  monthly: "თვიური",
  hourly: "საათობრივი",
  project: "საპროექტო",
};

const validateEmployee = (data) => {
  const errors = {};
  if (!data.firstName?.trim()) errors.firstName = "სახელი აუცილებელია";
  if (!data.lastName?.trim()) errors.lastName = "გვარი აუცილებელია";
  if (!data.position?.trim()) errors.position = "პოზიცია აუცილებელია";
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = "არასწორი email";
  }
  if (data.salary && parseNumber(data.salary) < 0) {
    errors.salary = "ხელფასი უნდა იყოს ≥ 0";
  }
  if (data.incomeTaxRate !== "" && data.incomeTaxRate !== null && data.incomeTaxRate !== undefined) {
    const incomeTaxRate = parseNumber(data.incomeTaxRate, NaN);
    if (!Number.isFinite(incomeTaxRate) || incomeTaxRate < 0 || incomeTaxRate > 100) {
      errors.incomeTaxRate = "საშემოსავლოს პროცენტი უნდა იყოს 0-100";
    }
  }
  return errors;
};

const createInitialForm = () => ({
  firstName: "",
  lastName: "",
  position: "",
  department: "",
  email: "",
  phone: "",
  address: "",
  hireDate: new Date().toISOString().split("T")[0],
  salaryType: "monthly",
  salary: "",
  pensionEnrolled: true,
  incomeTaxRate: "",
  schedule: DAYS_OF_WEEK.reduce((acc, d) => {
    acc[d.key] = { start: "", end: "" };
    return acc;
  }, {}),
  contractType: "ხელშეკრულება",
  contractEnd: "",
  notes: "",
});

const AVATAR_COLORS = [
  { bg: "bg-purple-500/20", text: "text-purple-400" },
  { bg: "bg-blue-500/20", text: "text-blue-400" },
  { bg: "bg-green-500/20", text: "text-green-400" },
  { bg: "bg-orange-500/20", text: "text-orange-400" },
  { bg: "bg-pink-500/20", text: "text-pink-400" },
  { bg: "bg-cyan-500/20", text: "text-cyan-400" },
];

const getAvatarColor = (str) => {
  if (!str) return AVATAR_COLORS[0];
  return AVATAR_COLORS[str.charCodeAt(0) % AVATAR_COLORS.length];
};

/* ───── KPI CARD ────────────────────────────────────────── */
function KpiCard({ title, value, subtitle, icon: Icon, color = "purple" }) {
  const colorMap = {
    green:  { bg: "bg-success/10",    text: "text-success" },
    red:    { bg: "bg-danger/10",     text: "text-danger" },
    white:  { bg: "bg-surface",       text: "text-foreground" },
    purple: { bg: "bg-primary/10",    text: "text-primary" },
    orange: { bg: "bg-warning/10",    text: "text-warning" },
    blue:   { bg: "bg-info/10",       text: "text-info" },
  };
  const c = colorMap[color];

  return (
    <div className="bg-card border border-border rounded-2xl p-5 hover:border-border-strong transition-all">
      <div className="flex items-start justify-between mb-3">
        <div className={`p-2 rounded-xl ${c.bg}`}>
          <Icon className={c.text} size={16} />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">{title}</p>
      <h3 className={`text-2xl font-black ${c.text} font-mono`}>{value}</h3>
      {subtitle && <p className="text-[10px] text-muted-foreground mt-1">{subtitle}</p>}
    </div>
  );
}

/* ───── EMPLOYEE MODAL ──────────────────────────────────── */
function EmployeeModal({ employee, onClose, onSubmit }) {
  const [form, setForm] = useState(() =>
    employee ? { ...createInitialForm(), ...employee } : createInitialForm()
  );
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");

  const update = (field, value) => {
    setForm((p) => ({ ...p, [field]: value }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: null }));
  };

  const updateSchedule = (day, field, value) => {
    setForm((p) => ({
      ...p,
      schedule: {
        ...p.schedule,
        [day]: { ...(p.schedule?.[day] || {}), [field]: value },
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validateEmployee(form);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      setActiveTab("basic");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      console.error(err);
      setErrors({ submit: "შენახვა ვერ მოხერხდა" });
    } finally {
      setSubmitting(false);
    }
  };

  const tabs = [
    { id: "basic",    label: "ძირითადი", icon: Users },
    { id: "schedule", label: "გრაფიკი",  icon: Clock },
    { id: "salary",   label: "ხელფასი",  icon: DollarSign },
  ];

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <form
        onSubmit={handleSubmit}
        className="bg-card border border-border rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
              <Users size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {employee ? "თანამშრომლის რედაქტირება" : "ახალი თანამშრომელი"}
              </h2>
              <p className="text-[10px] text-muted-foreground font-mono">
                EMP-{employee ? String(employee.id).slice(-8).toUpperCase() : "NEW"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-surface rounded-lg transition"
          >
            <X size={18} className="text-muted-foreground" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border px-6 gap-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition border-b-2 -mb-px ${
                  activeTab === t.id
                    ? "border-purple-500 text-purple-400"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">

          {/* BASIC TAB */}
          {activeTab === "basic" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    სახელი <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm text-foreground ${
                      errors.firstName ? "border-red-500" : "border-border focus:border-primary/40"
                    }`}
                    value={form.firstName}
                    onChange={(e) => update("firstName", e.target.value)}
                    disabled={submitting}
                  />
                  {errors.firstName && <p className="text-[10px] text-red-400 mt-1">{errors.firstName}</p>}
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    გვარი <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm text-foreground ${
                      errors.lastName ? "border-red-500" : "border-border focus:border-primary/40"
                    }`}
                    value={form.lastName}
                    onChange={(e) => update("lastName", e.target.value)}
                    disabled={submitting}
                  />
                  {errors.lastName && <p className="text-[10px] text-red-400 mt-1">{errors.lastName}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    პოზიცია <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm text-foreground ${
                      errors.position ? "border-red-500" : "border-border focus:border-primary/40"
                    }`}
                    placeholder="მაგ: მენეჯერი"
                    value={form.position}
                    onChange={(e) => update("position", e.target.value)}
                    disabled={submitting}
                  />
                  {errors.position && <p className="text-[10px] text-red-400 mt-1">{errors.position}</p>}
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    დეპარტამენტი
                  </label>
                  <input
                    type="text"
                    list="departments"
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                    placeholder="მაგ: გაყიდვები"
                    value={form.department}
                    onChange={(e) => update("department", e.target.value)}
                    disabled={submitting}
                  />
                  <datalist id="departments">
                    <option value="გაყიდვები" />
                    <option value="ადმინისტრაცია" />
                    <option value="IT" />
                    <option value="მარკეტინგი" />
                    <option value="ფინანსები" />
                  </datalist>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  ელ-ფოსტა
                </label>
                <input
                  type="email"
                  className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm text-foreground ${
                    errors.email ? "border-red-500" : "border-border focus:border-primary/40"
                  }`}
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  disabled={submitting}
                />
                {errors.email && <p className="text-[10px] text-red-400 mt-1">{errors.email}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    ტელეფონი
                  </label>
                  <input
                    type="tel"
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                    value={form.phone}
                    onChange={(e) => update("phone", e.target.value)}
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    დაწყების თარიღი
                  </label>
                  <input
                    type="date"
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground font-mono transition"
                    value={form.hireDate}
                    onChange={(e) => update("hireDate", e.target.value)}
                    disabled={submitting}
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  მისამართი
                </label>
                <input
                  type="text"
                  className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                  value={form.address}
                  onChange={(e) => update("address", e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  შენიშვნა
                </label>
                <textarea
                  rows={2}
                  className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground resize-none transition"
                  value={form.notes}
                  onChange={(e) => update("notes", e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>
          )}

          {/* SCHEDULE TAB */}
          {activeTab === "schedule" && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                შეავსე მხოლოდ სამუშაო დღეები (დანარჩენი დარჩეს ცარიელი = გამოსასვლელი)
              </p>
              {DAYS_OF_WEEK.map((d) => (
                <div
                  key={d.key}
                  className="grid grid-cols-4 gap-3 items-center p-3 rounded-xl bg-surface border border-border"
                >
                  <span className="text-sm font-bold text-foreground">{d.label}</span>
                  <div>
                    <input
                      type="time"
                      className="w-full bg-input border border-border rounded-lg px-3 py-2 outline-none focus:border-primary/40 text-xs text-foreground font-mono transition"
                      value={form.schedule?.[d.key]?.start || ""}
                      onChange={(e) => updateSchedule(d.key, "start", e.target.value)}
                      disabled={submitting}
                    />
                  </div>
                  <span className="text-muted-foreground text-center text-xs">—</span>
                  <div>
                    <input
                      type="time"
                      className="w-full bg-input border border-border rounded-lg px-3 py-2 outline-none focus:border-primary/40 text-xs text-foreground font-mono transition"
                      value={form.schedule?.[d.key]?.end || ""}
                      onChange={(e) => updateSchedule(d.key, "end", e.target.value)}
                      disabled={submitting}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* SALARY TAB */}
          {activeTab === "salary" && (
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  ხელფასის ტიპი
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(SALARY_TYPE_LABELS).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => update("salaryType", key)}
                      className={`py-2.5 rounded-xl text-sm font-medium transition ${
                        form.salaryType === key
                          ? "bg-primary/10 text-primary border border-primary/30"
                          : "bg-surface text-muted-foreground border border-border hover:text-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  ხელფასი (GEL)
                  {form.salaryType === "hourly" && " — საათობრივი"}
                  {form.salaryType === "monthly" && " — ყოველთვიური"}
                  {form.salaryType === "project" && " — პროექტზე"}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  className={`w-full bg-input border rounded-xl px-4 py-3 outline-none text-sm font-mono text-foreground transition ${
                    errors.salary ? "border-red-500" : "border-border focus:border-primary/40"
                  }`}
                  value={form.salary}
                  onChange={(e) => update("salary", e.target.value)}
                  disabled={submitting}
                />
                {errors.salary && <p className="text-[10px] text-red-400 mt-1">{errors.salary}</p>}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <label className="flex items-start gap-3 p-4 rounded-xl bg-surface border border-border cursor-pointer hover:border-primary/30 transition">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 rounded border-border bg-input accent-primary"
                      checked={form.pensionEnrolled !== false}
                      onChange={(e) => update("pensionEnrolled", e.target.checked)}
                      disabled={submitting}
                    />
                    <span>
                      <span className="block text-sm font-bold text-foreground">საპენსიო ფონდში ჩართულია</span>
                      <span className="block text-[11px] text-muted-foreground mt-1">
                        გამორთვისას 2% საპენსიო არ დაიკავება.
                      </span>
                    </span>
                  </label>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                      საშემოსავლოს ინდივიდუალური %
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      placeholder="ცარიელი = Settings"
                      className={`w-full bg-input border rounded-xl px-4 py-3 outline-none text-sm font-mono text-foreground transition ${
                        errors.incomeTaxRate ? "border-red-500" : "border-border focus:border-primary/40"
                      }`}
                      value={form.incomeTaxRate ?? ""}
                      onChange={(e) => update("incomeTaxRate", e.target.value)}
                      disabled={submitting}
                    />
                    {errors.incomeTaxRate && (
                      <p className="text-[10px] text-red-400 mt-1">{errors.incomeTaxRate}</p>
                    )}
                    <p className="text-[11px] text-muted-foreground mt-2">
                      მაგ: 0, 5, 10 ან 20. ცარიელი დატოვე საერთო პარამეტრისთვის.
                    </p>
                  </div>
                </div>

                {form.salaryType === "hourly" && form.salary && (
                  <p className="text-[11px] text-muted-foreground mt-2">
                    ყოველთვიური ≈ {formatCurrency(parseNumber(form.salary) * 168)} (168 სთ/თვეში)
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    ხელშეკრულების ტიპი
                  </label>
                  <select
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                    value={form.contractType}
                    onChange={(e) => update("contractType", e.target.value)}
                    disabled={submitting}
                  >
                    <option value="ხელშეკრულება">ხელშეკრულება</option>
                    <option value="შრომის კონტრაქტი">შრომის კონტრაქტი</option>
                    <option value="საპროექტო">საპროექტო</option>
                    <option value="მომსახურება">მომსახურება</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    ხელშეკრულების ვადა
                  </label>
                  <input
                    type="date"
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground font-mono transition"
                    value={form.contractEnd || ""}
                    onChange={(e) => update("contractEnd", e.target.value)}
                    disabled={submitting}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-border bg-surface">
          {errors.submit && (
            <p className="text-sm text-red-400 flex items-center gap-2">
              <AlertCircle size={14} /> {errors.submit}
            </p>
          )}
          <div className="flex gap-3 ml-auto">
            <Button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="bg-card border border-border hover:bg-surface text-muted-foreground"
            >
              გაუქმება
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-purple-600 hover:bg-purple-500 text-white flex items-center gap-2 min-w-[140px] justify-center"
            >
              {submitting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Save size={14} />
              )}
              {submitting ? "შენახვა..." : employee ? "განახლება" : "დამატება"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ───── TERMINATE MODAL ─────────────────────────────────── */
function TerminateModal({ employee, onClose, onConfirm }) {
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [reason, setReason] = useState("");

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
      <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-orange-500/20 rounded-lg">
            <UserX className="text-orange-400" size={24} />
          </div>
          <div className="flex-1">
            <h3 className="font-bold text-foreground">გათავისუფლება</h3>
            <p className="text-sm text-muted-foreground mt-1">
              <strong className="text-foreground">{employee.firstName} {employee.lastName}</strong>-ს გათავისუფლება
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              გათავისუფლების თარიღი
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground font-mono transition"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              მიზეზი (არასავალდ.)
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground resize-none transition"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button
            onClick={onClose}
            className="bg-card border border-border hover:bg-surface text-muted-foreground"
          >
            გაუქმება
          </Button>
          <Button
            onClick={() => onConfirm({ terminationDate: date, reason })}
            className="bg-orange-500 hover:bg-orange-600 text-white"
          >
            დადასტურება
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ───── MAIN ────────────────────────────────────────────── */
export default function Employees() {
  const navigate = useNavigate();
  const {
    employees,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    terminateEmployee,
    reactivateEmployee,
    getEmployeeStats,
    loading,
    error,
    refresh,
  } = useEmployees();
  const { getEmployeeSalaryStats } = useExpenses();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [terminateTarget, setTerminateTarget] = useState(null);

  const filteredEmployees = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return employees
      .filter((e) => {
        if (statusFilter !== "all" && e.status !== statusFilter) return false;
        if (!term) return true;
        const haystack = [
          e.firstName, e.lastName, e.position, e.department, e.email, e.phone,
        ].join(" ").toLowerCase();
        return haystack.includes(term);
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === "active" ? -1 : 1;
        return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
      });
  }, [employees, searchTerm, statusFilter]);

  const stats = useMemo(() => getEmployeeStats(), [getEmployeeStats]);

  const handleOpenModal = useCallback((emp = null) => {
    setEditingEmployee(emp);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setEditingEmployee(null);
    setIsModalOpen(false);
  }, []);

  const handleSubmit = useCallback(async (data) => {
    if (editingEmployee?.id) {
      await updateEmployee(editingEmployee.id, data);
    } else {
      await addEmployee(data);
    }
  }, [editingEmployee, addEmployee, updateEmployee]);

  const confirmDelete = useCallback(async () => {
    if (!deleteConfirm) return;
    const deleted = await deleteEmployee(deleteConfirm.id);
    if (deleted) setDeleteConfirm(null);
  }, [deleteConfirm, deleteEmployee]);

  const confirmTerminate = useCallback(async ({ terminationDate, reason }) => {
    if (!terminateTarget) return;
    const terminated = await terminateEmployee(terminateTarget.id, { terminationDate, reason });
    if (terminated) setTerminateTarget(null);
  }, [terminateTarget, terminateEmployee]);

  if (loading && !employees.length) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-center">
          <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-3" />
          <p className="text-red-400">{error}</p>
          <Button onClick={refresh} className="mt-3 bg-purple-600 hover:bg-purple-500 text-white">
            განახლება
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">თანამშრომლები</h1>
          <p className="text-sm text-muted-foreground mt-1">
            HR ბაზა, გრაფიკები და ხელფასების მართვა
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button className="bg-card border border-border hover:bg-surface text-foreground flex items-center gap-2">
            <Download size={16} /> ექსპორტი
          </Button>
          <Button
            onClick={() => handleOpenModal()}
            className="bg-purple-600 hover:bg-purple-500 text-white flex items-center gap-2"
          >
            <Plus size={16} /> ახალი თანამშრომელი
          </Button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="სულ თანამშრომლები"
          value={stats.total}
          icon={Users}
          color="blue"
          subtitle="ბაზაში დამატებული"
        />
        <KpiCard
          title="აქტიური"
          value={stats.active}
          icon={UserCheck}
          color="green"
          subtitle="მუშაობს ამ მომენტში"
        />
        <KpiCard
          title="გათავისუფლებული"
          value={stats.inactive}
          icon={UserX}
          color="orange"
          subtitle="ყოფილი თანამშრომელი"
        />
        <KpiCard
          title="თვიური ფონდი"
          value={formatCurrency(stats.monthlySalaryTotal)}
          icon={Wallet}
          color="purple"
          subtitle="აქტიური ხელფასების ჯამი"
        />
      </div>

      {/* FILTERS */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            placeholder="ძებნა სახელით, პოზიციით..."
            className="w-full bg-card border border-border rounded-xl py-2.5 pl-11 pr-4 outline-none focus:border-primary/40 text-sm text-foreground"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-1 bg-card border border-border rounded-xl p-1">
          {[
            { key: "all", label: "ყველა" },
            { key: "active", label: "აქტიური" },
            { key: "inactive", label: "გათავისუფლებული" },
          ].map((opt) => (
            <button
              key={opt.key}
              onClick={() => setStatusFilter(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                statusFilter === opt.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {(searchTerm || statusFilter !== "all") && (
          <Button
            onClick={() => {
              setSearchTerm("");
              setStatusFilter("all");
            }}
            className="bg-card border border-border hover:bg-surface text-muted-foreground flex items-center gap-2"
          >
            <FilterX size={14} /> გასუფთავება
          </Button>
        )}
      </div>

      {/* TABLE */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px]">
            <thead className="bg-surface border-b border-border">
              <tr>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  თანამშრომლის ID
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  თანამშრომელი
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  დეპარტამენტი
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  კონტაქტი
                </th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  დაიწყო
                </th>
                <th className="px-6 py-4 text-center text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  სტატუსი
                </th>
                <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  ხელფასი
                </th>
                <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  მოქმედება
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3 text-muted-foreground">
                      <Users size={40} className="opacity-20" />
                      <p className="text-sm">
                        {searchTerm || statusFilter !== "all"
                          ? "ძებნის შედეგი არ მოიძებნა"
                          : "თანამშრომლები ჯერ არ არის დამატებული"}
                      </p>
                      {!searchTerm && statusFilter === "all" && (
                        <Button
                          onClick={() => handleOpenModal()}
                          className="bg-purple-600 hover:bg-purple-500 mt-2"
                        >
                          <Plus size={14} className="mr-2" /> პირველი თანამშრომელი
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const salaryStats = getEmployeeSalaryStats(emp.id);
                  const fullName = `${emp.firstName} ${emp.lastName}`;
                  const initial = (emp.firstName?.[0] || "?").toUpperCase();
                  const avatar = getAvatarColor(fullName);
                  const isInactive = emp.status === "inactive";

                  return (
                    <tr
                      key={emp.id}
                      onClick={() => navigate(`/employees/${emp.id}`)}
                      className={`group hover:bg-surface transition cursor-pointer ${
                        isInactive ? "opacity-60" : ""
                      }`}
                    >
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs text-foreground font-medium">
                          EMP-{String(emp.id).slice(-8).toUpperCase()}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`h-9 w-9 rounded-full ${avatar.bg} ${avatar.text} flex items-center justify-center font-bold text-sm shrink-0`}>
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {fullName}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {emp.position}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        {emp.department ? (
                          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <Briefcase size={11} className="opacity-60 shrink-0" />
                            <span className="truncate max-w-[150px]">{emp.department}</span>
                          </div>
                        ) : (
                          <span className="text-subtle text-xs">—</span>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          {emp.email && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Mail size={11} className="opacity-60 shrink-0" />
                              <span className="truncate max-w-[180px]">{emp.email}</span>
                            </div>
                          )}
                          {emp.phone && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Phone size={11} className="opacity-60 shrink-0" />
                              <span className="font-mono">{emp.phone}</span>
                            </div>
                          )}
                          {!emp.email && !emp.phone && (
                            <span className="text-subtle text-xs">—</span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4 text-sm text-muted-foreground font-mono whitespace-nowrap">
                        {formatDate(emp.hireDate)}
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          emp.status === "active"
                            ? "bg-green-500/10 text-green-400 border-green-500/20"
                            : "bg-orange-500/10 text-orange-400 border-orange-500/20"
                        }`}>
                          {emp.status === "active" ? "აქტიური" : "გათავის."}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        {parseNumber(emp.salary) > 0 ? (
                          <div>
                            <div className="font-mono font-bold text-green-400">
                              {formatCurrency(emp.salary)}
                              {emp.salaryType === "hourly" && (
                                <span className="text-[10px] text-muted-foreground ml-1">/სთ</span>
                              )}
                            </div>
                            <div className="text-[10px] text-muted-foreground mt-0.5">
                              {SALARY_TYPE_LABELS[emp.salaryType] || "—"}
                              {salaryStats.paymentCount > 0 && (
                                <span> · ბოლო: {formatDate(salaryStats.lastPaymentDate)}</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-subtle text-xs">—</span>
                        )}
                      </td>

                      <td
                        className="px-6 py-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                          <button
                            onClick={() => handleOpenModal(emp)}
                            className="p-2 text-muted-foreground hover:text-yellow-500 hover:bg-surface rounded-lg transition"
                            title="რედაქტირება"
                          >
                            <Edit2 size={14} />
                          </button>
                          {emp.status === "active" ? (
                            <button
                              onClick={() => setTerminateTarget(emp)}
                              className="p-2 text-muted-foreground hover:text-orange-500 hover:bg-surface rounded-lg transition"
                              title="გათავისუფლება"
                            >
                              <UserX size={14} />
                            </button>
                          ) : (
                            <button
                              onClick={() => reactivateEmployee(emp.id)}
                              className="p-2 text-muted-foreground hover:text-green-500 hover:bg-surface rounded-lg transition"
                              title="დაბრუნება"
                            >
                              <RotateCcw size={14} />
                            </button>
                          )}
                          <button
                            onClick={() => setDeleteConfirm(emp)}
                            className="p-2 text-muted-foreground hover:text-red-500 hover:bg-surface rounded-lg transition"
                            title="წაშლა"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        {filteredEmployees.length > 0 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-border">
            <span className="text-xs text-muted-foreground">
              ნაჩვენებია {filteredEmployees.length} თანამშრომელი
              {(searchTerm || statusFilter !== "all") && ` / სულ ${employees.length}`}
            </span>
          </div>
        )}
      </div>

      {/* MODALS */}
      {isModalOpen && (
        <EmployeeModal
          employee={editingEmployee}
          onClose={handleCloseModal}
          onSubmit={handleSubmit}
        />
      )}

      {terminateTarget && (
        <TerminateModal
          employee={terminateTarget}
          onClose={() => setTerminateTarget(null)}
          onConfirm={confirmTerminate}
        />
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-red-500/20 rounded-lg">
                <AlertCircle className="text-red-400" size={24} />
              </div>
              <div>
                <h3 className="font-bold text-foreground">დაადასტურეთ წაშლა</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  <strong className="text-foreground">
                    {deleteConfirm.firstName} {deleteConfirm.lastName}
                  </strong>
                  -ის ჩანაწერი მთლიანად წაიშლება. ისტორიაც დაიკარგება.
                </p>
                <div className="mt-3 p-2 bg-orange-500/5 border border-orange-500/20 rounded-lg flex gap-2">
                  <AlertCircle className="text-orange-400 shrink-0 mt-0.5" size={12} />
                  <p className="text-[11px] text-orange-400">
                    რჩევა: თუ თანამშრომელი წავიდა, უმჯობესია "გათავისუფლება" (ისტორია რჩება).
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-border">
              <Button
                onClick={() => setDeleteConfirm(null)}
                className="bg-card border border-border hover:bg-surface text-muted-foreground"
              >
                გაუქმება
              </Button>
              <Button
                onClick={confirmDelete}
                className="bg-red-500 hover:bg-red-600 text-white"
              >
                წაშლა
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
