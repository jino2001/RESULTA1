import { useMemo, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  Calendar,
  Clock,
  DollarSign,
  History,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Plus,
  X,
  ChevronRight,
  Trash2,
  User,
  FileText,
  Wallet,
  Activity,
  Hash,
  CreditCard,
  TrendingUp,
  CalendarDays,
  Repeat,
  Info,
  Percent,
} from "lucide-react";
import { useEmployees } from "../context/EmployeesContext";
import { useExpenses } from "../context/ExpensesContext";
import { useSettings } from "../context/SettingsContext";
import { calculatePayroll, netToGross } from "../utils/payroll";
import Button from "../components/Button";

/* ───── UTILS ───────────────────────────────────────────── */
const parseNumber = (v, fallback = 0) => {
  if (v === null || v === undefined || v === "") return fallback;
  const normalized = typeof v === "number" ? v : String(v).replace(",", ".");
  const n = typeof normalized === "number" ? normalized : parseFloat(normalized);
  return Number.isFinite(n) ? n : fallback;
};

const generateLocalId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return String(Date.now() + Math.random());
};

const formatCurrency = (v = 0) =>
  `₾ ${Number(v || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;

  return date.toLocaleDateString("ka-GE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const DAYS_OF_WEEK = [
  { key: "monday",    label: "ორშაბათი" },
  { key: "tuesday",   label: "სამშაბათი" },
  { key: "wednesday", label: "ოთხშაბათი" },
  { key: "thursday",  label: "ხუთშაბათი" },
  { key: "friday",    label: "პარასკევი" },
  { key: "saturday",  label: "შაბათი" },
  { key: "sunday",    label: "კვირა" },
];

const SALARY_TYPE_LABELS = {
  monthly: "თვიური",
  hourly: "საათობრივი",
  project: "საპროექტო",
};

const AVATAR_COLORS = [
  { bg: "bg-primary/20", text: "text-primary" },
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
    green:  { bg: "bg-green-500/10",  text: "text-green-400" },
    red:    { bg: "bg-red-500/10",    text: "text-red-400" },
    white:  { bg: "bg-surface",       text: "text-foreground" },
    purple: { bg: "bg-primary/10",    text: "text-primary" },
    orange: { bg: "bg-orange-500/10", text: "text-orange-400" },
    blue:   { bg: "bg-blue-500/10",   text: "text-blue-400" },
  };
  const c = colorMap[color] || colorMap.purple;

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

/* ───── INFO ROW ────────────────────────────────────────── */
function InfoRow({ label, value, icon: Icon, mono = false, children }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1">
        {Icon && <Icon size={11} className="text-muted-foreground/60" />}
        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
      </div>
      {children ? children : (
        <p className={`text-sm text-foreground ${mono ? "font-mono" : ""}`}>
          {value || "—"}
        </p>
      )}
    </div>
  );
}

/* ───── PAYMENT MODAL ───────────────────────────────────── */
function PaymentModal({ employee, defaultAmount, taxSettings, onClose, onConfirm }) {
  const [form, setForm] = useState({
    amount: defaultAmount || "",
    inputMode: "gross", // "gross" | "net"
    date: new Date().toISOString().split("T")[0],
    note: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const taxesEnabled = taxSettings?.enabled !== false;
  const employeePensionEnrolled = employee?.pensionEnrolled !== false;
  const employeeIncomeTaxRate = parseNumber(employee?.incomeTaxRate, null);
  const effectiveTaxSettings = useMemo(
    () => ({
      ...(taxSettings || {}),
      incomeTaxRate: Number.isFinite(employeeIncomeTaxRate)
        ? employeeIncomeTaxRate
        : taxSettings?.incomeTaxRate,
      pensionEmployeeEnabled: employeePensionEnrolled,
    }),
    [taxSettings, employeeIncomeTaxRate, employeePensionEnrolled],
  );

  // Calculate payroll preview live
  const payroll = useMemo(() => {
    const inputAmount = parseNumber(form.amount);
    if (inputAmount <= 0) return null;

    const gross = form.inputMode === "net" && taxesEnabled
      ? netToGross(inputAmount, effectiveTaxSettings)
      : inputAmount;

    const calculated = calculatePayroll(gross, effectiveTaxSettings) || {};

    return {
      ...calculated,
      gross: parseNumber(calculated.gross, gross),
      netPay: parseNumber(calculated.netPay, gross),
      pensionEmployee: parseNumber(calculated.pensionEmployee),
      incomeTax: parseNumber(calculated.incomeTax),
      pensionEmployer: 0,
      totalCompanyCost: parseNumber(calculated.totalCompanyCost, gross),
      rates: calculated.rates || {},
      taxesEnabled,
    };
  }, [form.amount, form.inputMode, effectiveTaxSettings, taxesEnabled]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.amount || parseNumber(form.amount) <= 0) {
      setError("თანხა უნდა იყოს > 0");
      return;
    }
    if (!payroll) {
      setError("გამოთვლა ვერ მოხერხდა");
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm({
        date: form.date,
        note: form.note,
        payroll, // full breakdown
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError("გადახდა ვერ შეიქმნა");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <form
        onSubmit={handleSubmit}
        className="bg-surface border border-border rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
      >
        <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-surface z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-green-500/10 text-green-400">
              <CreditCard size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">ხელფასის გადახდა</h2>
              <p className="text-[10px] text-muted-foreground font-mono">PAY-NEW</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-card rounded-lg transition"
          >
            <X size={18} className="text-muted-foreground" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Recipient */}
          <div className="p-3 rounded-xl bg-primary/5 border border-primary/20">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">მიმღები</p>
            <p className="text-foreground font-bold">
              {employee.firstName} {employee.lastName}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">
              {employee.position}
              {employee.salaryType && (
                <span className="ml-1">· {SALARY_TYPE_LABELS[employee.salaryType]}</span>
              )}
            </p>
          </div>

          {/* Input mode toggle (only if taxes enabled) */}
          {taxesEnabled && (
            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                შეყვანის რეჟიმი
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, inputMode: "gross" })}
                  className={`py-2 rounded-xl text-xs font-medium transition ${
                    form.inputMode === "gross"
                      ? "bg-primary/10 text-primary border border-primary/30"
                      : "bg-card text-muted-foreground border border-border hover:text-foreground"
                  }`}
                >
                  ბრუტო (დამქირავებლის თვალით)
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, inputMode: "net" })}
                  className={`py-2 rounded-xl text-xs font-medium transition ${
                    form.inputMode === "net"
                      ? "bg-primary/10 text-primary border border-primary/30"
                      : "bg-card text-muted-foreground border border-border hover:text-foreground"
                  }`}
                >
                  Net (გადასახადების შემდეგ)
                </button>
              </div>
            </div>
          )}

          {/* Amount */}
          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              {form.inputMode === "net" ? "Net" : "ასაღები / ბრუტო"} თანხა (GEL) <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              autoFocus
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-lg font-mono text-foreground transition"
              value={form.amount}
              onChange={(e) => {
                setForm({ ...form, amount: e.target.value });
                setError("");
              }}
              disabled={submitting}
            />
          </div>

          {/* Live breakdown */}
          {payroll && taxesEnabled && (
            <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/20">
              <div className="flex items-center gap-2 mb-3">
                <Percent size={12} className="text-blue-400" />
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">
                  გადასახადების ჩაშლა
                </p>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">ბრუტო ხელფასი</span>
                  <span className="font-mono text-foreground font-bold">
                    {formatCurrency(payroll.gross)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    საპენსიო ({payroll.rates?.pensionEmployee ?? 0}%)
                  </span>
                  <span className="font-mono text-red-400">
                    −{formatCurrency(payroll.pensionEmployee)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    საშემოსავლო ({payroll.rates?.incomeTax ?? 0}%)
                  </span>
                  <span className="font-mono text-red-400">
                    −{formatCurrency(payroll.incomeTax)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-border">
                  <span className="text-foreground font-bold">Net გადასახადების შემდეგ</span>
                  <span className="font-mono text-green-400 font-bold">
                    {formatCurrency(payroll.netPay)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {payroll && !taxesEnabled && (
            <div className="p-3 rounded-xl bg-orange-500/5 border border-orange-500/20 flex gap-2">
              <Info size={14} className="text-orange-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-foreground/80">
                გადასახადები გათიშულია (Settings-ში). ხელფასი გადაიხდება სრულად: <strong className="text-foreground">{formatCurrency(payroll.gross)}</strong>
              </p>
            </div>
          )}

          {/* Date */}
          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              გადახდის თარიღი
            </label>
            <input
              type="date"
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground font-mono transition"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              disabled={submitting}
            />
          </div>

          {/* Note */}
          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              შენიშვნა
            </label>
            <input
              type="text"
              placeholder="მაგ: ოქტომბრის ხელფასი"
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              disabled={submitting}
            />
          </div>

          {error && (
            <p className="text-sm text-red-400 flex items-center gap-2">
              <AlertCircle size={14} /> {error}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 p-6 border-t border-border bg-card">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={submitting}
          >
            გაუქმება
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="bg-green-500 hover:bg-green-600 text-white border-green-500 flex items-center gap-2 min-w-[180px] justify-center"
          >
            {submitting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <CheckCircle2 size={14} />
            )}
            {submitting ? "გადახდა..." : "გადახდის დაფიქსირება"}
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ───── MAIN ────────────────────────────────────────────── */
export default function EmployeeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { employees, getEmployeeById, deleteEmployee, loading } = useEmployees();
  const { addExpense, getExpensesForEmployee } = useExpenses();
  const { settings } = useSettings();

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const taxSettings = settings?.taxSettings;

  const employee = useMemo(() => {
    if (typeof getEmployeeById === "function") {
      return getEmployeeById(id) || null;
    }

    return Array.isArray(employees)
      ? employees.find((e) => String(e.id) === String(id)) || null
      : null;
  }, [id, employees, getEmployeeById]);

  const paymentHistory = useMemo(() => {
    if (!employee?.id || typeof getExpensesForEmployee !== "function") return [];
    const records = getExpensesForEmployee(employee.id);
    return Array.isArray(records) ? records : [];
  }, [employee?.id, getExpensesForEmployee]);

  const salaryPayments = useMemo(
    () =>
      paymentHistory.filter(
        (p) =>
          p.category === "salary" &&
          p.isEmployerContribution !== true &&
          p.payrollPart !== "employee_pension" &&
          p.payrollPart !== "income_tax" &&
          p.payrollPart !== "employer_pension",
      ),
    [paymentHistory]
  );

  const salaryStats = useMemo(() => {
    const sorted = [...salaryPayments].sort(
      (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
    );
    const last = sorted[0];

    return {
      totalPaid: salaryPayments.reduce(
        (sum, p) => sum + parseNumber(p.payrollBreakdown?.netPay ?? p.amount),
        0
      ),
      paymentCount: salaryPayments.length,
      lastPaymentDate: last?.date || null,
      lastPaymentAmount: parseNumber(last?.payrollBreakdown?.netPay ?? last?.amount),
    };
  }, [salaryPayments]);

  // Payroll totals across salary rows only. Employer contribution rows are excluded
  // because the main salary row already stores totalCompanyCost in payrollBreakdown.
  const payrollTotals = useMemo(() => {
    return salaryPayments.reduce(
      (acc, p) => {
        const b = p.payrollBreakdown;
        if (b) {
          acc.gross += parseNumber(b.gross);
          acc.netPay += parseNumber(b.netPay);
          acc.pensionEmployee += parseNumber(b.pensionEmployee);
          acc.incomeTax += parseNumber(b.incomeTax);
        } else {
          // Backward compatibility — ხარჯი breakdown-ის გარეშე
          const amount = parseNumber(p.amount);
          acc.gross += amount;
          acc.netPay += amount;
        }
        return acc;
      },
      { gross: 0, netPay: 0, pensionEmployee: 0, incomeTax: 0 }
    );
  }, [salaryPayments]);

  const expectedMonthly = useMemo(() => {
    if (!employee) return 0;
    const base = parseNumber(employee.salary);
    if (employee.salaryType === "monthly") return base;
    if (employee.salaryType === "hourly") return base * 168;
    return 0;
  }, [employee]);

  const tenure = useMemo(() => {
    if (!employee?.hireDate) return null;
    const start = new Date(employee.hireDate);
    const end = employee.terminationDate ? new Date(employee.terminationDate) : new Date();
    const months = Math.floor((end - start) / (1000 * 60 * 60 * 24 * 30));
    if (months < 1) return "< 1 თვე";
    if (months < 12) return `${months} თვე`;
    const years = Math.floor(months / 12);
    const remMonths = months % 12;
    return remMonths > 0 ? `${years} წ. ${remMonths} თვე` : `${years} წელი`;
  }, [employee]);

  const handlePayment = useCallback(async ({ date, note, payroll }) => {
    if (!employee || !payroll) return;

    const employeeName = [employee.firstName, employee.lastName].filter(Boolean).join(" ") || "თანამშრომელი";
    const payrollTaxesEnabled = payroll.taxesEnabled !== false;
    const payrollGroupId = generateLocalId();

    const gross = parseNumber(payroll.gross);
    const netPay = parseNumber(payroll.netPay ?? payroll.gross);
    const pensionEmployee = parseNumber(payroll.pensionEmployee);
    const incomeTax = parseNumber(payroll.incomeTax);

    const normalizedPayroll = {
      ...payroll,
      gross,
      netPay,
      pensionEmployee,
      incomeTax,
    };

    // Business rule:
    // Gross salary is split into separate expenses:
    //   salary category = net pay paid to employee
    //   tax category    = employee pension + income tax
    const salaryNote = [
      note || "",
      payrollTaxesEnabled
        ? `ბრუტო: ${gross.toFixed(2)} | საპენსიო: ${pensionEmployee.toFixed(2)} | საშემოსავლო: ${incomeTax.toFixed(2)}`
        : "",
    ].filter(Boolean).join(" — ");

    await addExpense({
      date,
      category: "salary",
      amount: netPay,
      description: `${employeeName} — ხელზე ასაღები ხელფასი`,
      vendor: employeeName,
      note: salaryNote,
      employeeId: employee.id,
      payrollBreakdown: normalizedPayroll,
      payrollGroupId,
      payrollPart: "net_salary",
    });

    if (payrollTaxesEnabled && pensionEmployee > 0) {
      await addExpense({
        date,
        category: "tax",
        amount: pensionEmployee,
        description: `${employeeName} — საპენსიო შენატანი (დასაქმებული)`,
        vendor: "საპენსიო ფონდი",
        note: `ხელფასიდან დაკავებული საპენსიო ${normalizedPayroll.rates?.pensionEmployee ?? 2}%`,
        employeeId: employee.id,
        payrollGroupId,
        payrollPart: "employee_pension",
      });
    }

    if (payrollTaxesEnabled && incomeTax > 0) {
      await addExpense({
        date,
        category: "tax",
        amount: incomeTax,
        description: `${employeeName} — საშემოსავლო გადასახადი`,
        vendor: "ბიუჯეტი / საშემოსავლო",
        note: `საშემოსავლო ბაზა: ${parseNumber(gross - pensionEmployee).toFixed(2)} | განაკვეთი ${normalizedPayroll.rates?.incomeTax ?? 20}%`,
        employeeId: employee.id,
        payrollGroupId,
        payrollPart: "income_tax",
      });
    }
  }, [employee, addExpense]);

  const handleBack = useCallback(() => navigate("/employees"), [navigate]);

  const confirmDelete = useCallback(async () => {
    if (!employee) return;
    const deleted = await deleteEmployee(employee.id);
    if (deleted) {
      setDeleteConfirm(false);
      navigate("/employees");
    }
  }, [employee, deleteEmployee, navigate]);

  /* ───── LOADING / ERROR ───────────────────────────────── */
  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="max-w-2xl mx-auto space-y-6 text-foreground">
        <Button
          onClick={handleBack}
          variant="outline"
          className="flex items-center gap-2"
        >
          <ArrowLeft size={16} /> უკან
        </Button>
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-8 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-foreground mb-2">თანამშრომელი არ მოიძებნა</h2>
          <Button
            onClick={() => navigate("/employees")}
            className="mt-3"
          >
            თანამშრომლებზე გადასვლა
          </Button>
        </div>
      </div>
    );
  }

  const fullName = [employee.firstName, employee.lastName].filter(Boolean).join(" ") || "თანამშრომელი";
  const avatar = getAvatarColor(fullName);
  const isActive = employee.status ? employee.status === "active" : true;

  /* Status pill */
  const statusPill = isActive
    ? { label: "აქტიური", bg: "bg-green-500/10", text: "text-green-400", border: "border-green-500/20" }
    : { label: "გათავისუფლებული", bg: "bg-orange-500/10", text: "text-orange-400", border: "border-orange-500/20" };

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* BREADCRUMB */}
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <button
          onClick={() => navigate("/employees")}
          className="hover:text-foreground transition"
        >
          თანამშრომლები
        </button>
        <ChevronRight size={14} className="text-muted-foreground/50" />
        <span className="text-foreground">{fullName}</span>
      </nav>

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">თანამშრომლის დეტალები</h1>
          <p className="text-sm text-muted-foreground mt-1">
            HR ინფორმაცია, გრაფიკი და ხელფასების ისტორია
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            onClick={handleBack}
            variant="outline"
            className="flex items-center gap-2"
          >
            <ArrowLeft size={14} /> უკან
          </Button>
          {isActive && (
            <Button
              onClick={() => setPaymentModalOpen(true)}
              className="bg-green-500 hover:bg-green-600 text-white border-green-500 flex items-center gap-2"
            >
              <CreditCard size={14} /> გადახდა
            </Button>
          )}
          <Button
            onClick={() => setDeleteConfirm(true)}
            variant="danger"
            className="flex items-center gap-2"
          >
            <Trash2 size={14} /> წაშლა
          </Button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="ხელფასი"
          value={formatCurrency(employee.salary)}
          icon={Wallet}
          color="green"
          subtitle={`${SALARY_TYPE_LABELS[employee.salaryType] || "—"}${
            employee.salaryType === "hourly" ? " /სთ" : ""
          }`}
        />
        <KpiCard
          title="სულ გადახდილი ხელფასი"
          value={formatCurrency(salaryStats.totalPaid)}
          icon={DollarSign}
          color="purple"
          subtitle={`${salaryStats.paymentCount} გადახდა`}
        />
        <KpiCard
          title="ბოლო გადახდა"
          value={salaryStats.lastPaymentAmount > 0 ? formatCurrency(salaryStats.lastPaymentAmount) : "—"}
          icon={CalendarDays}
          color="blue"
          subtitle={salaryStats.lastPaymentDate ? formatDate(salaryStats.lastPaymentDate) : "გადახდა არ ყოფილა"}
        />
        <KpiCard
          title="სტაჟი"
          value={tenure || "—"}
          icon={TrendingUp}
          color="orange"
          subtitle={`დაიწყო: ${formatDate(employee.hireDate)}`}
        />
      </div>

      {/* 3-COLUMN INFO GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* პირადი ინფორმაცია */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-500/10">
                <User className="text-blue-400" size={14} />
              </div>
              <h3 className="text-sm font-bold">პირადი ინფორმაცია</h3>
            </div>
            <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusPill.bg} ${statusPill.text} ${statusPill.border}`}>
              {statusPill.label}
            </span>
          </div>

          {/* Avatar + Name */}
          <div className="flex items-center gap-4 mb-5 pb-5 border-b border-border">
            <div className={`h-16 w-16 rounded-full ${avatar.bg} ${avatar.text} flex items-center justify-center font-black text-2xl shrink-0`}>
              {(employee.firstName?.[0] || "?").toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-foreground truncate">
                {fullName}
              </h2>
              <p className="text-sm text-muted-foreground truncate">{employee.position}</p>
              {employee.department && (
                <p className="text-[11px] text-muted-foreground/70 truncate">{employee.department}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <InfoRow label="თანამშრომლის ID" icon={Hash} mono>
              <p className="text-sm text-foreground font-mono">
                EMP-{String(employee.id).slice(-8).toUpperCase()}
              </p>
            </InfoRow>
            <InfoRow
              label="დეპარტამენტი"
              value={employee.department}
              icon={Briefcase}
            />
            <InfoRow label="ელ-ფოსტა" icon={Mail}>
              {employee.email ? (
                <a
                  href={`mailto:${employee.email}`}
                  className="text-sm text-foreground hover:text-primary transition truncate block"
                >
                  {employee.email}
                </a>
              ) : (
                <p className="text-sm text-muted-foreground">—</p>
              )}
            </InfoRow>
            <InfoRow label="ტელეფონი" icon={Phone}>
              {employee.phone ? (
                <a
                  href={`tel:${employee.phone}`}
                  className="text-sm text-foreground font-mono hover:text-primary transition"
                >
                  {employee.phone}
                </a>
              ) : (
                <p className="text-sm text-muted-foreground">—</p>
              )}
            </InfoRow>
            <InfoRow
              label="დაწყების თარიღი"
              value={formatDate(employee.hireDate)}
              icon={Calendar}
              mono
            />
            <InfoRow label="სტატუსი" icon={Activity}>
              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusPill.bg} ${statusPill.text} ${statusPill.border}`}>
                {statusPill.label}
              </span>
            </InfoRow>
          </div>

          {employee.address && (
            <div className="mt-4 pt-4 border-t border-border">
              <InfoRow
                label="მისამართი"
                value={employee.address}
                icon={MapPin}
              />
            </div>
          )}

          {employee.notes && (
            <div className="mt-4 pt-4 border-t border-border">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">შენიშვნა</p>
              <p className="text-xs text-foreground/80">{employee.notes}</p>
            </div>
          )}
        </div>

        {/* გრაფიკი */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-cyan-500/10">
                <Clock className="text-cyan-400" size={14} />
              </div>
              <h3 className="text-sm font-bold">სამუშაო გრაფიკი</h3>
            </div>
          </div>

          <div className="space-y-2">
            {DAYS_OF_WEEK.map((d) => {
              const slot = employee.schedule?.[d.key];
              const hasHours = slot?.start && slot?.end;
              return (
                <div
                  key={d.key}
                  className={`flex justify-between items-center px-3 py-2 rounded-lg ${
                    hasHours
                      ? "bg-surface border border-border"
                      : "bg-transparent"
                  }`}
                >
                  <span className={`text-xs ${hasHours ? "text-foreground font-medium" : "text-muted-foreground/40"}`}>
                    {d.label}
                  </span>
                  <span className={`font-mono text-xs ${hasHours ? "text-foreground" : "text-muted-foreground/30"}`}>
                    {hasHours ? `${slot.start} – ${slot.end}` : "გამოსასვლელი"}
                  </span>
                </div>
              );
            })}
          </div>

          {!employee.schedule || !Object.values(employee.schedule).some((s) => s?.start) ? (
            <div className="mt-4 pt-4 border-t border-border text-center">
              <Clock className="w-6 h-6 text-muted-foreground/30 mx-auto mb-1" />
              <p className="text-xs text-muted-foreground">გრაფიკი არ არის მითითებული</p>
            </div>
          ) : null}
        </div>

        {/* ხელშეკრულება + ხელფასი */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-primary/10">
                <FileText className="text-primary" size={14} />
              </div>
              <h3 className="text-sm font-bold">ხელშეკრულება და ხელფასი</h3>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center py-2">
              <span className="text-xs text-muted-foreground">ხელშეკრულების ტიპი</span>
              <span className="text-sm text-foreground">{employee.contractType || "—"}</span>
            </div>

            <div className="flex justify-between items-center py-2 border-t border-border">
              <span className="text-xs text-muted-foreground">ვადა</span>
              <span className="text-sm text-foreground font-mono">
                {employee.contractEnd ? formatDate(employee.contractEnd) : "უვადო"}
              </span>
            </div>

            <div className="flex justify-between items-center py-2 border-t border-border">
              <span className="text-xs text-muted-foreground">ხელფასის ტიპი</span>
              <span className="text-sm text-foreground">
                {SALARY_TYPE_LABELS[employee.salaryType] || "—"}
              </span>
            </div>

            <div className="flex justify-between items-center py-2 border-t border-border">
              <span className="text-xs text-muted-foreground">საბაზო ხელფასი</span>
              <span className="text-sm font-mono text-green-400 font-bold">
                {formatCurrency(employee.salary)}
                {employee.salaryType === "hourly" && (
                  <span className="text-[10px] text-muted-foreground ml-1">/სთ</span>
                )}
              </span>
            </div>

            {employee.salaryType === "hourly" && expectedMonthly > 0 && (
              <div className="flex justify-between items-center py-2 border-t border-border">
                <span className="text-xs text-muted-foreground">თვიური ≈ (168 სთ)</span>
                <span className="text-sm font-mono text-foreground">
                  {formatCurrency(expectedMonthly)}
                </span>
              </div>
            )}

            <div className="flex justify-between items-center py-2 border-t border-border">
              <span className="text-xs text-muted-foreground">საპენსიო ფონდი</span>
              <span className={`text-xs font-bold ${
                employee.pensionEnrolled !== false ? "text-green-400" : "text-orange-400"
              }`}>
                {employee.pensionEnrolled !== false ? "ჩართულია" : "არ არის ჩართული"}
              </span>
            </div>

            <div className="flex justify-between items-center py-2 border-t border-border">
              <span className="text-xs text-muted-foreground">საშემოსავლოს განაკვეთი</span>
              <span className="text-sm font-mono text-foreground">
                {Number.isFinite(parseNumber(employee.incomeTaxRate, null))
                  ? `${parseNumber(employee.incomeTaxRate).toFixed(2)}%`
                  : `${parseNumber(settings?.taxSettings?.incomeTaxRate, 20).toFixed(2)}% (საერთო)`}
              </span>
            </div>

            {/* Tax breakdown totals */}
            {(payrollTotals.pensionEmployee > 0 || payrollTotals.incomeTax > 0) && (
              <>
                <div className="flex justify-between items-center py-2 border-t border-border">
                  <span className="text-xs text-muted-foreground">სულ საპენსიო (დასაქ.)</span>
                  <span className="text-sm font-mono text-red-400">
                    {formatCurrency(payrollTotals.pensionEmployee)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-t border-border">
                  <span className="text-xs text-muted-foreground">სულ საშემოსავლო</span>
                  <span className="text-sm font-mono text-red-400">
                    {formatCurrency(payrollTotals.incomeTax)}
                  </span>
                </div>
              </>
            )}

            <div className="flex justify-between items-center py-3 pt-4 border-t border-border-strong">
              <span className="text-sm font-bold">სულ ბრუტო ხელფასი</span>
              <span className="font-mono text-lg font-black text-foreground">
                {formatCurrency(payrollTotals.gross)}
              </span>
            </div>

            {(payrollTotals.netPay > 0 && payrollTotals.netPay !== payrollTotals.gross) && (
              <div className="flex justify-between items-center py-2">
                <span className="text-xs text-muted-foreground">სულ ხელზე ასაღები (Net)</span>
                <span className="text-sm font-mono text-green-400 font-bold">
                  {formatCurrency(payrollTotals.netPay)}
                </span>
              </div>
            )}

          </div>

          {/* Termination info */}
          {!isActive && employee.terminationDate && (
            <div className="mt-4 pt-4 border-t border-border p-3 rounded-xl bg-orange-500/5 border border-orange-500/20">
              <p className="text-[10px] text-orange-400 uppercase tracking-wider font-bold mb-1">
                გათავისუფლება
              </p>
              <p className="text-xs text-foreground">
                თარიღი: <span className="font-mono">{formatDate(employee.terminationDate)}</span>
              </p>
              {employee.terminationReason && (
                <p className="text-[11px] text-muted-foreground mt-1">{employee.terminationReason}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* PAYMENT HISTORY TABLE */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-green-500/10">
              <History className="text-green-400" size={14} />
            </div>
            <h3 className="text-sm font-bold">გადახდების ისტორია</h3>
            <span className="text-xs text-muted-foreground ml-1">({salaryPayments.length})</span>
          </div>
          {isActive && (
            <button
              onClick={() => setPaymentModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 text-green-400 text-xs font-medium transition"
            >
              <Plus size={12} /> ახალი გადახდა
            </button>
          )}
        </div>

        {salaryPayments.length === 0 ? (
          <div className="p-12 text-center">
            <DollarSign className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">ჯერ გადახდები არ დაფიქსირებულა</p>
            {isActive && (
              <Button
                onClick={() => setPaymentModalOpen(true)}
                className="mt-4 inline-flex items-center gap-2"
              >
                <Plus size={14} /> პირველი გადახდა
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="bg-surface border-b border-border">
                <tr>
                  <th className="px-6 py-3 text-left text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                    ID
                  </th>
                  <th className="px-6 py-3 text-left text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                    თარიღი
                  </th>
                  <th className="px-6 py-3 text-right text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                    ბრუტო ხელფასი
                  </th>
                  <th className="px-6 py-3 text-right text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                    საპენსიო
                  </th>
                  <th className="px-6 py-3 text-right text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                    საშემოსავლო
                  </th>
                  <th className="px-6 py-3 text-right text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                    ხელზე ასაღები
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {salaryPayments.map((p, index) => {
                  const b = p.payrollBreakdown;
                  const grossAmount = parseNumber(b?.gross ?? p.amount);
                  const pensionEmployee = parseNumber(b?.pensionEmployee);
                  const incomeTax = parseNumber(b?.incomeTax);
                  const netPay = parseNumber(b?.netPay ?? grossAmount);

                  return (
                    <tr key={p.id || `${p.date || "payment"}-${index}`} className="hover:bg-surface transition">
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs text-foreground font-medium">
                          EXP-{String(p.id).slice(-8).toUpperCase()}
                        </span>
                        {p.recurringId && (
                          <span className="ml-2 inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                            <Repeat size={8} /> ავტო
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-muted-foreground whitespace-nowrap">
                        {formatDate(p.date)}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <span className="font-mono font-bold text-foreground">
                          {formatCurrency(grossAmount)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        {pensionEmployee > 0 ? (
                          <span className="font-mono text-xs text-red-400">
                            −{formatCurrency(pensionEmployee)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/30 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        {incomeTax > 0 ? (
                          <span className="font-mono text-xs text-red-400">
                            −{formatCurrency(incomeTax)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/30 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <span className="font-mono font-bold text-green-400">
                          {formatCurrency(netPay)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-surface border-t border-border-strong">
                <tr>
                  <td colSpan="2" className="px-6 py-4 text-right text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                    ჯამი:
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className="font-mono font-black text-foreground">
                      {formatCurrency(payrollTotals.gross)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    {payrollTotals.pensionEmployee > 0 ? (
                      <span className="font-mono text-red-400 font-bold">
                        −{formatCurrency(payrollTotals.pensionEmployee)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/30 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {payrollTotals.incomeTax > 0 ? (
                      <span className="font-mono text-red-400 font-bold">
                        −{formatCurrency(payrollTotals.incomeTax)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/30 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className="font-mono font-black text-green-400 text-base">
                      {formatCurrency(payrollTotals.netPay || payrollTotals.gross)}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* PAYMENT MODAL */}
      {paymentModalOpen && (
        <PaymentModal
          employee={employee}
          defaultAmount={expectedMonthly || parseNumber(employee.salary)}
          taxSettings={taxSettings}
          onClose={() => setPaymentModalOpen(false)}
          onConfirm={handlePayment}
        />
      )}

      {/* DELETE MODAL */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          role="dialog" aria-modal="true"
        >
          <div className="bg-surface border border-border rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-red-500/20 rounded-lg">
                <AlertCircle className="text-red-400" size={24} />
              </div>
              <div>
                <h3 className="font-bold text-foreground">დაადასტურეთ წაშლა</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  <strong className="text-foreground">{fullName}</strong>-ის ჩანაწერი მთლიანად წაიშლება.
                </p>
                <div className="mt-3 p-2 bg-orange-500/5 border border-orange-500/20 rounded-lg flex gap-2">
                  <AlertCircle className="text-orange-400 shrink-0 mt-0.5" size={12} />
                  <p className="text-[11px] text-orange-400">
                    რჩევა: თუ თანამშრომელი წავიდა, უმჯობესია "გათავისუფლება" — ისტორია დარჩება.
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-border">
              <Button
                variant="outline"
                onClick={() => setDeleteConfirm(false)}
              >
                გაუქმება
              </Button>
              <Button
                onClick={confirmDelete}
                variant="danger"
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
