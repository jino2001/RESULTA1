// ===================== ExpensesContext.jsx =====================
import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  Megaphone,
  Home,
  Truck,
  Landmark,
  Briefcase,
  Wallet,
  FileText,
  Package,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "./AuthContext";
import { useLocation } from "react-router-dom";
import { normalizePaymentStatus } from "../utils/paymentStatus";

const ExpensesContext = createContext(null);

export function useExpenses() {
  const ctx = useContext(ExpensesContext);
  if (!ctx) throw new Error("useExpenses must be used within ExpensesProvider");
  return ctx;
}

const EXPENSE_COLUMNS = new Set([
  "id",
  "user_id",
  "expense_date",
  "category",
  "amount",
  "payment_status",
  "description",
  "vendor",
  "note",
  "source_type",
  "supplier_id",
  "purchase_id",
  "employee_id",
  "payroll_group_id",
  "payroll_part",
  "payroll_breakdown",
  "is_employer_contribution",
  "raw_data",
  "created_at",
  "updated_at",
]);

const RECURRING_COLUMNS = new Set([
  "id",
  "user_id",
  "title",
  "category",
  "amount",
  "vendor",
  "description",
  "note",
  "frequency",
  "next_date",
  "payment_status",
  "raw_data",
  "created_at",
  "updated_at",
]);

const generateId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return String(Date.now() + Math.random());
};

const parseNumber = (value, fallback = 0) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;

  if (typeof value === "string") {
    const parsed = Number.parseFloat(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  return fallback;
};

const safeTrim = (value) => (typeof value === "string" ? value.trim() : "");

const logSupabaseError = (label, error) => {
  if (!error) return;
  console.error(label, {
    message: error.message,
    details: error.details,
    hint: error.hint,
    code: error.code,
    error,
  });
};

const detectSourceType = (expense = {}) => {
  if (expense.sourceType) return expense.sourceType;
  if (expense.source_type) return expense.source_type;
  if (expense.purchaseId || expense.purchase_id) return "purchase";
  if (expense.payrollGroupId || expense.payroll_group_id || expense.payrollPart || expense.payroll_part) {
    return "payroll";
  }
  if (expense.employeeId || expense.employee_id) return "employee";
  return "manual";
};

const normalizeExpense = (expense = {}) => ({
  id: expense.id || generateId(),
  date: expense.date || new Date().toISOString().split("T")[0],
  category: expense.category || "other",
  amount: parseNumber(expense.amount),
  paymentStatus: normalizePaymentStatus(expense.paymentStatus),
  description: safeTrim(expense.description),
  vendor: safeTrim(expense.vendor),
  note: safeTrim(expense.note),
  recurringId: expense.recurringId || null,

  sourceType: detectSourceType(expense),
  supplierId: expense.supplierId || null,
  purchaseId: expense.purchaseId || null,
  employeeId: expense.employeeId || null,
  payrollBreakdown: expense.payrollBreakdown || null,
  payrollGroupId: expense.payrollGroupId || null,
  payrollPart: expense.payrollPart || null,
  isEmployerContribution: expense.isEmployerContribution === true,

  createdAt: expense.createdAt || new Date().toISOString(),
  updatedAt: expense.updatedAt || null,
});

const normalizeRecurring = (rec = {}) => ({
  id: rec.id || generateId(),
  title: safeTrim(rec.title) || safeTrim(rec.description),
  category: rec.category || "other",
  amount: parseNumber(rec.amount),
  paymentStatus: normalizePaymentStatus(rec.paymentStatus),
  description: safeTrim(rec.description || rec.title),
  vendor: safeTrim(rec.vendor),
  frequency: rec.frequency || "monthly",
  startDate: rec.startDate || rec.nextDate || rec.nextDueDate || new Date().toISOString().split("T")[0],
  nextDate: rec.nextDate || rec.nextDueDate || rec.startDate || new Date().toISOString().split("T")[0],
  nextDueDate: rec.nextDueDate || rec.nextDate || rec.startDate || new Date().toISOString().split("T")[0],
  active: rec.active !== false,
  note: safeTrim(rec.note),
  lastGenerated: rec.lastGenerated || null,
  createdAt: rec.createdAt || new Date().toISOString(),
  updatedAt: rec.updatedAt || null,
});

const toSupabasePaymentStatus = (status) => {
  const normalized = normalizePaymentStatus(status);
  return normalized === "payable" ? "unpaid" : normalized;
};

const toPurchaseStatus = (status) => {
  const dbStatus = toSupabasePaymentStatus(status);
  if (dbStatus === "cancelled") return "cancelled";
  return dbStatus === "paid" ? "paid" : "unpaid";
};

const expenseRawData = (expense = {}) => {
  const raw = {
    ...(expense.raw_data && typeof expense.raw_data === "object" ? expense.raw_data : {}),
    ...(expense.rawData && typeof expense.rawData === "object" ? expense.rawData : {}),
  };

  Object.entries(expense).forEach(([key, value]) => {
    const dbKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    if (!EXPENSE_COLUMNS.has(key) && !EXPENSE_COLUMNS.has(dbKey) && value !== undefined) {
      raw[key] = value;
    }
  });

  if (expense.recurringId !== undefined) raw.recurringId = expense.recurringId;
  return raw;
};

const recurringRawData = (rec = {}) => {
  const raw = {
    ...(rec.raw_data && typeof rec.raw_data === "object" ? rec.raw_data : {}),
    ...(rec.rawData && typeof rec.rawData === "object" ? rec.rawData : {}),
  };

  Object.entries(rec).forEach(([key, value]) => {
    const dbKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    if (!RECURRING_COLUMNS.has(key) && !RECURRING_COLUMNS.has(dbKey) && value !== undefined) {
      raw[key] = value;
    }
  });

  ["startDate", "nextDueDate", "active", "lastGenerated"].forEach((key) => {
    if (rec[key] !== undefined) raw[key] = rec[key];
  });

  return raw;
};

const mapExpenseFromSupabase = (row = {}) => {
  const raw = row.raw_data && typeof row.raw_data === "object" ? row.raw_data : {};
  const normalized = normalizeExpense({
    ...raw,
    id: row.id,
    date: row.expense_date ?? raw.date,
    category: row.category ?? raw.category,
    amount: row.amount ?? raw.amount,
    paymentStatus: row.payment_status ?? raw.paymentStatus,
    description: row.description ?? raw.description,
    vendor: row.vendor ?? raw.vendor,
    note: row.note ?? raw.note,
    sourceType: row.source_type ?? raw.sourceType,
    supplierId: row.supplier_id ?? raw.supplierId,
    purchaseId: row.purchase_id ?? raw.purchaseId,
    employeeId: row.employee_id ?? raw.employeeId,
    payrollGroupId: row.payroll_group_id ?? raw.payrollGroupId,
    payrollPart: row.payroll_part ?? raw.payrollPart,
    payrollBreakdown: row.payroll_breakdown ?? raw.payrollBreakdown,
    isEmployerContribution: row.is_employer_contribution ?? raw.isEmployerContribution,
    createdAt: row.created_at ?? raw.createdAt,
    updatedAt: row.updated_at ?? raw.updatedAt,
  });
  return { ...raw, ...normalized };
};

const dedupePurchaseExpenses = (rows = []) => {
  const seenPurchaseIds = new Set();
  return rows.filter((expense) => {
    const sourceType = expense.sourceType || expense.source_type;
    const purchaseId = expense.purchaseId || expense.purchase_id;
    if (sourceType !== "purchase" || !purchaseId) return true;
    const key = String(purchaseId);
    if (seenPurchaseIds.has(key)) return false;
    seenPurchaseIds.add(key);
    return true;
  });
};

const mapRecurringFromSupabase = (row = {}) => {
  const raw = row.raw_data && typeof row.raw_data === "object" ? row.raw_data : {};
  const normalized = normalizeRecurring({
    ...raw,
    id: row.id,
    title: row.title ?? raw.title,
    category: row.category ?? raw.category,
    amount: row.amount ?? raw.amount,
    vendor: row.vendor ?? raw.vendor,
    description: row.description ?? raw.description ?? row.title,
    note: row.note ?? raw.note,
    frequency: row.frequency ?? raw.frequency,
    nextDate: row.next_date ?? raw.nextDate,
    nextDueDate: raw.nextDueDate ?? row.next_date,
    paymentStatus: row.payment_status ?? raw.paymentStatus,
    createdAt: row.created_at ?? raw.createdAt,
    updatedAt: row.updated_at ?? raw.updatedAt,
  });
  return { ...raw, ...normalized };
};

const mapExpenseToSupabase = (expense = {}, userId) => {
  const normalized = normalizeExpense(expense);
  return {
    id: normalized.id,
    user_id: userId,
    expense_date: normalized.date,
    category: normalized.category,
    amount: normalized.amount,
    payment_status: toSupabasePaymentStatus(normalized.paymentStatus),
    description: normalized.description || null,
    vendor: normalized.vendor || null,
    note: normalized.note || null,
    source_type: normalized.sourceType || "manual",
    supplier_id: normalized.supplierId || null,
    purchase_id: normalized.purchaseId || null,
    employee_id: normalized.employeeId || null,
    payroll_group_id: normalized.payrollGroupId || null,
    payroll_part: normalized.payrollPart || null,
    payroll_breakdown: normalized.payrollBreakdown || null,
    is_employer_contribution: normalized.isEmployerContribution === true,
    raw_data: expenseRawData({ ...expense, ...normalized }),
  };
};

const mapRecurringToSupabase = (rec = {}, userId) => {
  const normalized = normalizeRecurring(rec);
  return {
    id: normalized.id,
    user_id: userId,
    title: normalized.title || normalized.description || null,
    category: normalized.category,
    amount: normalized.amount,
    vendor: normalized.vendor || null,
    description: normalized.description || null,
    note: normalized.note || null,
    frequency: normalized.frequency,
    next_date: normalized.nextDueDate || normalized.nextDate,
    payment_status: toSupabasePaymentStatus(normalized.paymentStatus),
    raw_data: recurringRawData({ ...rec, ...normalized }),
  };
};

export const EXPENSE_CATEGORIES = {
  marketing: { label: "მარკეტინგი", icon: Megaphone, color: "blue" },
  rent: { label: "ქირა / კომუნალური", icon: Home, color: "orange" },
  transport: { label: "ტრანსპორტი", icon: Truck, color: "green" },
  bank: { label: "ბანკის მომსახურება", icon: Landmark, color: "purple" },
  office: { label: "საოფისე ხარჯები", icon: Briefcase, color: "yellow" },
  salary: { label: "ხელფასი", icon: Wallet, color: "emerald" },
  inventory_purchase: { label: "შესყიდვა", icon: Package, color: "blue" },
  net_salary: { label: "ხელზე ასაღები", icon: Wallet, color: "emerald" },
  employee_pension: { label: "საპენსიო", icon: FileText, color: "red" },
  income_tax: { label: "საშემოსავლო", icon: FileText, color: "red" },
  tax: { label: "გადასახადი", icon: FileText, color: "red" },
  other: { label: "სხვა", icon: Package, color: "gray" },
};

export const FREQUENCY_LABELS = {
  daily: "ყოველდღიურად",
  weekly: "ყოველკვირა",
  monthly: "ყოველთვიურად",
  yearly: "ყოველწლიურად",
};

export const SOURCE_TYPE_LABELS = {
  manual: "ხელით დამატებული",
  purchase: "შესყიდვიდან",
  payroll: "ხელფასიდან",
  employee: "თანამშრომლის ხარჯი",
};

const calculateNextDueDate = (currentDue, frequency) => {
  const d = new Date(currentDue);

  if (Number.isNaN(d.getTime())) {
    return new Date().toISOString().split("T")[0];
  }

  switch (frequency) {
    case "daily":
      d.setDate(d.getDate() + 1);
      break;
    case "weekly":
      d.setDate(d.getDate() + 7);
      break;
    case "monthly":
      d.setMonth(d.getMonth() + 1);
      break;
    case "yearly":
      d.setFullYear(d.getFullYear() + 1);
      break;
    default:
      return currentDue;
  }

  return d.toISOString().split("T")[0];
};

const shouldGenerateExpense = (
  rec,
  today = new Date().toISOString().split("T")[0],
) => {
  if (!rec.active) return false;
  if (!rec.nextDueDate) return false;
  return rec.nextDueDate <= today;
};

export function ExpensesProvider({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const [expenses, setExpenses] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasFetchedRef = useRef(false);
  const lastUserIdRef = useRef(null);

  const loadExpenses = useCallback(async (force = true) => {
    if (!user?.id) {
      setExpenses([]);
      setRecurring([]);
      setError(null);
      setLoading(false);
      hasFetchedRef.current = false;
      lastUserIdRef.current = null;
      return;
    }

    const pathname = location.pathname || "";
    const shouldLoad =
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/expenses") ||
      pathname.startsWith("/employees") ||
      pathname.startsWith("/vendors");

    if (!force && !shouldLoad) {
      setLoading(false);
      return;
    }

    if (!force && hasFetchedRef.current && lastUserIdRef.current === user.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [expensesResult, recurringResult] = await Promise.all([
        supabase
          .from("expenses")
          .select("*")
          .eq("user_id", user.id)
          .order("expense_date", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("recurring_expenses")
          .select("*")
          .eq("user_id", user.id)
          .order("next_date", { ascending: true }),
      ]);

      if (expensesResult.error) {
        logSupabaseError("Failed to fetch expenses from Supabase", expensesResult.error);
        setError("ხარჯების ჩატვირთვა ვერ მოხერხდა");
        setExpenses([]);
      } else {
        setExpenses(dedupePurchaseExpenses((expensesResult.data || []).map(mapExpenseFromSupabase)));
      }

      if (recurringResult.error) {
        logSupabaseError("Failed to fetch recurring expenses from Supabase", recurringResult.error);
        setError("რეგულარული ხარჯების ჩატვირთვა ვერ მოხერხდა");
        setRecurring([]);
      } else {
        setRecurring((recurringResult.data || []).map(mapRecurringFromSupabase));
      }

      if (!expensesResult.error && !recurringResult.error) setError(null);
      if (!expensesResult.error && !recurringResult.error) {
        hasFetchedRef.current = true;
        lastUserIdRef.current = user.id;
      }
    } catch (err) {
      console.error("Unexpected error loading expenses:", err);
      setError("ხარჯების ჩატვირთვა ვერ მოხერხდა");
      setExpenses([]);
      setRecurring([]);
    } finally {
      setLoading(false);
    }
  }, [location.pathname, user?.id]);

  useEffect(() => {
    loadExpenses(false);

    if (typeof window === "undefined") return undefined;

    const handleRefresh = () => {
      loadExpenses(true);
    };

    window.addEventListener("expenses:refresh", handleRefresh);
    return () => window.removeEventListener("expenses:refresh", handleRefresh);
  }, [loadExpenses]);

  const addExpense = useCallback(
    async (data = {}) => {
      if (!user?.id) return null;

      const normalized = {
        ...data,
        ...normalizeExpense({
        ...data,
        id: data.id || generateId(),
        date: data.date || new Date().toISOString().split("T")[0],
        category: data.category || "other",
        amount: parseNumber(data.amount),
        sourceType: detectSourceType(data),
        createdAt: new Date().toISOString(),
        }),
      };

      try {
        const { data: inserted, error: insertError } = await supabase
          .from("expenses")
          .insert(mapExpenseToSupabase(normalized, user.id))
          .select("*")
          .single();

        if (insertError) {
          logSupabaseError("Failed to insert expense into Supabase", insertError);
          setError("ხარჯის დამატება ვერ მოხერხდა");
          return null;
        }

        const mapped = mapExpenseFromSupabase(inserted);
        setExpenses((current) =>
          dedupePurchaseExpenses([mapped, ...current.filter((expense) => expense.id !== mapped.id)]),
        );
        setError(null);
        return mapped;
      } catch (err) {
        console.error("Unexpected error adding expense:", err);
        setError("ხარჯის დამატება ვერ მოხერხდა");
        return null;
      }
    },
    [user?.id],
  );

  const updateExpense = useCallback(
    async (id, updates = {}) => {
      if (!user?.id || !id) return false;

      const current = expenses.find((expense) => String(expense.id) === String(id));
      if (!current) return false;

      const next = {
        ...current,
        ...updates,
        ...normalizeExpense({
        ...current,
        ...updates,
        amount: parseNumber(updates.amount ?? current.amount),
        paymentStatus: normalizePaymentStatus(updates.paymentStatus ?? current.paymentStatus),
        updatedAt: new Date().toISOString(),
        }),
      };

      const payload = mapExpenseToSupabase(next, user.id);
      delete payload.id;
      delete payload.user_id;

      try {
        const { data: updated, error: updateError } = await supabase
          .from("expenses")
          .update(payload)
          .eq("id", id)
          .eq("user_id", user.id)
          .select("*")
          .single();

        if (updateError) {
          logSupabaseError("Failed to update expense in Supabase", updateError);
          setError("ხარჯის განახლება ვერ მოხერხდა");
          return false;
        }

        const mapped = mapExpenseFromSupabase(updated);
        const purchaseId = mapped.purchaseId || mapped.purchase_id || next.purchaseId || next.purchase_id;
        const sourceType = mapped.sourceType || mapped.source_type || next.sourceType || next.source_type;
        if (sourceType === "purchase" && purchaseId) {
          const nextPurchaseStatus = toPurchaseStatus(mapped.paymentStatus || next.paymentStatus);
          const { data: syncedPurchase, error: purchaseStatusError } = await supabase
            .from("purchases")
            .update({ status: nextPurchaseStatus })
            .eq("id", purchaseId)
            .eq("user_id", user.id)
            .select("id, status")
            .maybeSingle();

          if (purchaseStatusError || !syncedPurchase) {
            logSupabaseError("Failed to sync purchase status from expense", purchaseStatusError);
            setError("შესყიდვის სტატუსის სინქრონიზაცია ვერ მოხერხდა");
            return false;
          }

          if (typeof window !== "undefined") {
            window.dispatchEvent(new Event("purchases:refresh"));
          }
        }
        setExpenses((currentExpenses) =>
          dedupePurchaseExpenses(currentExpenses.map((expense) =>
            String(expense.id) === String(id) ? mapped : expense,
          )),
        );
        setError(null);
        return true;
      } catch (err) {
        console.error("Unexpected error updating expense:", err);
        setError("ხარჯის განახლება ვერ მოხერხდა");
        return false;
      }
    },
    [expenses, user?.id],
  );

  const deleteExpense = useCallback(
    async (id) => {
      if (!user?.id || !id) return false;

      try {
        const { error: deleteError } = await supabase
          .from("expenses")
          .delete()
          .eq("id", id)
          .eq("user_id", user.id);

        if (deleteError) {
          logSupabaseError("Failed to delete expense from Supabase", deleteError);
          setError("ხარჯის წაშლა ვერ მოხერხდა");
          return false;
        }

        setExpenses((current) => current.filter((expense) => String(expense.id) !== String(id)));
        setError(null);
        return true;
      } catch (err) {
        console.error("Unexpected error deleting expense:", err);
        setError("ხარჯის წაშლა ვერ მოხერხდა");
        return false;
      }
    },
    [user?.id],
  );

  const addRecurring = useCallback(
    async (data = {}) => {
      if (!user?.id) return null;

      const normalized = {
        ...data,
        ...normalizeRecurring({
        ...data,
        id: data.id || generateId(),
        createdAt: new Date().toISOString(),
        }),
      };

      try {
        const { data: inserted, error: insertError } = await supabase
          .from("recurring_expenses")
          .insert(mapRecurringToSupabase(normalized, user.id))
          .select("*")
          .single();

        if (insertError) {
          logSupabaseError("Failed to insert recurring expense into Supabase", insertError);
          setError("რეგულარული ხარჯის დამატება ვერ მოხერხდა");
          return null;
        }

        const mapped = mapRecurringFromSupabase(inserted);
        setRecurring((current) => [mapped, ...current.filter((rec) => rec.id !== mapped.id)]);
        setError(null);
        return mapped;
      } catch (err) {
        console.error("Unexpected error adding recurring expense:", err);
        setError("რეგულარული ხარჯის დამატება ვერ მოხერხდა");
        return null;
      }
    },
    [user?.id],
  );

  const updateRecurring = useCallback(
    async (id, updates = {}) => {
      if (!user?.id || !id) return false;

      const current = recurring.find((rec) => String(rec.id) === String(id));
      if (!current) return false;

      const next = {
        ...current,
        ...updates,
        ...normalizeRecurring({
        ...current,
        ...updates,
        amount: parseNumber(updates.amount ?? current.amount),
        updatedAt: new Date().toISOString(),
        }),
      };

      const payload = mapRecurringToSupabase(next, user.id);
      delete payload.id;
      delete payload.user_id;

      try {
        const { data: updated, error: updateError } = await supabase
          .from("recurring_expenses")
          .update(payload)
          .eq("id", id)
          .eq("user_id", user.id)
          .select("*")
          .single();

        if (updateError) {
          logSupabaseError("Failed to update recurring expense in Supabase", updateError);
          setError("რეგულარული ხარჯის განახლება ვერ მოხერხდა");
          return false;
        }

        const mapped = mapRecurringFromSupabase(updated);
        setRecurring((currentRecurring) =>
          currentRecurring.map((rec) => (String(rec.id) === String(id) ? mapped : rec)),
        );
        setError(null);
        return true;
      } catch (err) {
        console.error("Unexpected error updating recurring expense:", err);
        setError("რეგულარული ხარჯის განახლება ვერ მოხერხდა");
        return false;
      }
    },
    [recurring, user?.id],
  );

  const deleteRecurring = useCallback(
    async (id) => {
      if (!user?.id || !id) return false;

      try {
        const { error: deleteError } = await supabase
          .from("recurring_expenses")
          .delete()
          .eq("id", id)
          .eq("user_id", user.id);

        if (deleteError) {
          logSupabaseError("Failed to delete recurring expense from Supabase", deleteError);
          setError("რეგულარული ხარჯის წაშლა ვერ მოხერხდა");
          return false;
        }

        setRecurring((current) => current.filter((rec) => String(rec.id) !== String(id)));
        setError(null);
        return true;
      } catch (err) {
        console.error("Unexpected error deleting recurring expense:", err);
        setError("რეგულარული ხარჯის წაშლა ვერ მოხერხდა");
        return false;
      }
    },
    [user?.id],
  );

  const toggleRecurring = useCallback(
    (id) => {
      const rec = recurring.find((item) => String(item.id) === String(id));
      if (!rec) return false;

      return updateRecurring(id, { active: !rec.active });
    },
    [recurring, updateRecurring],
  );

  const generateDueExpenses = useCallback(async () => {
    if (!user?.id) return { generated: 0, updated: [] };

    const today = new Date().toISOString().split("T")[0];
    const dueRecurring = recurring.filter((rec) => shouldGenerateExpense(rec, today));
    if (dueRecurring.length === 0) return { generated: 0, updated: [] };

    const newExpenses = dueRecurring.map((rec) =>
      normalizeExpense({
        id: generateId(),
        date: rec.nextDueDate,
        category: rec.category,
        amount: parseNumber(rec.amount),
        paymentStatus: rec.paymentStatus,
        description: rec.description,
        vendor: rec.vendor,
        note: rec.note ? `${rec.note} (ავტო-გენერ.)` : "ავტო-გენერაცია რეგულარული ხარჯიდან",
        recurringId: rec.id,
        sourceType: "manual",
        createdAt: new Date().toISOString(),
      }),
    );

    const updatedRecurring = dueRecurring.map((rec) =>
      normalizeRecurring({
        ...rec,
        nextDueDate: calculateNextDueDate(rec.nextDueDate, rec.frequency),
        lastGenerated: today,
        updatedAt: new Date().toISOString(),
      }),
    );

    try {
      const { data: insertedExpenses, error: insertError } = await supabase
        .from("expenses")
        .insert(newExpenses.map((expense) => mapExpenseToSupabase(expense, user.id)))
        .select("*");

      if (insertError) {
        logSupabaseError("Failed to generate recurring expenses in Supabase", insertError);
        setError("რეგულარული ხარჯების გენერაცია ვერ მოხერხდა");
        return { generated: 0, updated: [] };
      }

      const updates = await Promise.all(
        updatedRecurring.map((rec) => {
          const payload = mapRecurringToSupabase(rec, user.id);
          delete payload.id;
          delete payload.user_id;
          return supabase
            .from("recurring_expenses")
            .update(payload)
            .eq("id", rec.id)
            .eq("user_id", user.id)
            .select("*")
            .single();
        }),
      );

      const updateError = updates.find((result) => result.error)?.error;
      if (updateError) {
        logSupabaseError("Failed to update recurring schedules in Supabase", updateError);
        setError("რეგულარული ხარჯების განრიგის განახლება ვერ მოხერხდა");
        await loadExpenses();
        return { generated: insertedExpenses?.length || 0, updated: insertedExpenses || [] };
      }

      const mappedExpenses = (insertedExpenses || []).map(mapExpenseFromSupabase);
      const mappedRecurring = updates.map((result) => mapRecurringFromSupabase(result.data));

      setExpenses((current) => dedupePurchaseExpenses([...mappedExpenses, ...current]));
      setRecurring((current) =>
        current.map((rec) => mappedRecurring.find((updated) => updated.id === rec.id) || rec),
      );
      setError(null);
      return { generated: mappedExpenses.length, updated: mappedExpenses };
    } catch (err) {
      console.error("Unexpected error generating recurring expenses:", err);
      setError("რეგულარული ხარჯების გენერაცია ვერ მოხერხდა");
      return { generated: 0, updated: [] };
    }
  }, [loadExpenses, recurring, user?.id]);

  const getExpenseStats = useCallback(() => {
    const now = new Date();

    const thisMonth = expenses.filter((expense) => {
      const d = new Date(expense.date);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });

    const totalAllTime = expenses.reduce((sum, expense) => sum + parseNumber(expense.amount), 0);
    const totalThisMonth = thisMonth.reduce((sum, expense) => sum + parseNumber(expense.amount), 0);

    const byCategory = thisMonth.reduce((acc, expense) => {
      const cat = expense.category || "other";
      acc[cat] = (acc[cat] || 0) + parseNumber(expense.amount);
      return acc;
    }, {});

    const recurringMonthly = recurring
      .filter((rec) => rec.active)
      .reduce((sum, rec) => {
        const amount = parseNumber(rec.amount);

        switch (rec.frequency) {
          case "daily":
            return sum + amount * 30;
          case "weekly":
            return sum + amount * 4.33;
          case "monthly":
            return sum + amount;
          case "yearly":
            return sum + amount / 12;
          default:
            return sum;
        }
      }, 0);

    const today = new Date();
    const in7Days = new Date(today);
    in7Days.setDate(in7Days.getDate() + 7);

    const dueSoon = recurring.filter((rec) => {
      if (!rec.active || !rec.nextDueDate) return false;

      const due = new Date(rec.nextDueDate);
      return due <= in7Days;
    });

    return {
      totalAllTime: parseFloat(totalAllTime.toFixed(2)) || 0,
      totalThisMonth: parseFloat(totalThisMonth.toFixed(2)) || 0,
      recurringMonthlyForecast: parseFloat(recurringMonthly.toFixed(2)) || 0,
      byCategory,
      dueSoonCount: dueSoon.length,
      dueSoonList: dueSoon,
      thisMonthCount: thisMonth.length,
      totalCount: expenses.length,
      activeRecurringCount: recurring.filter((rec) => rec.active).length,
    };
  }, [expenses, recurring]);

  const getExpenseById = useCallback(
    (id) => expenses.find((expense) => String(expense.id) === String(id)) || null,
    [expenses],
  );

  const getRecurringById = useCallback(
    (id) => recurring.find((rec) => String(rec.id) === String(id)) || null,
    [recurring],
  );

  const getExpensesForEmployee = useCallback(
    (employeeId) => {
      if (!employeeId) return [];

      return expenses
        .filter((expense) => String(expense.employeeId) === String(employeeId))
        .sort((a, b) => new Date(b.date) - new Date(a.date));
    },
    [expenses],
  );

  const getEmployeeSalaryStats = useCallback(
    (employeeId) => {
      if (!employeeId) {
        return {
          totalPaid: 0,
          paymentCount: 0,
          lastPaymentDate: null,
          lastPaymentAmount: 0,
        };
      }

      const salaryPayments = expenses
        .filter(
          (expense) =>
            String(expense.employeeId) === String(employeeId) &&
            expense.category === "salary" &&
            expense.isEmployerContribution !== true,
        )
        .sort((a, b) => new Date(b.date) - new Date(a.date));

      const totalPaid = salaryPayments.reduce(
        (sum, expense) => sum + parseNumber(expense.payrollBreakdown?.netPay ?? expense.amount),
        0,
      );

      const lastPayment = salaryPayments[0];

      return {
        totalPaid: parseFloat(totalPaid.toFixed(2)) || 0,
        paymentCount: salaryPayments.length,
        lastPaymentDate: lastPayment?.date || null,
        lastPaymentAmount: lastPayment
          ? parseNumber(lastPayment.payrollBreakdown?.netPay ?? lastPayment.amount)
          : 0,
      };
    },
    [expenses],
  );

  const refresh = useCallback(() => {
    loadExpenses();
  }, [loadExpenses]);

  const value = useMemo(
    () => ({
      expenses,
      recurring,
      loading,
      error,

      addExpense,
      updateExpense,
      deleteExpense,
      getExpenseById,

      addRecurring,
      updateRecurring,
      deleteRecurring,
      toggleRecurring,
      getRecurringById,
      generateDueExpenses,

      getExpenseStats,
      getExpensesForEmployee,
      getEmployeeSalaryStats,

      refresh,
    }),
    [
      expenses,
      recurring,
      loading,
      error,
      addExpense,
      updateExpense,
      deleteExpense,
      getExpenseById,
      addRecurring,
      updateRecurring,
      deleteRecurring,
      toggleRecurring,
      getRecurringById,
      generateDueExpenses,
      getExpenseStats,
      getExpensesForEmployee,
      getEmployeeSalaryStats,
      refresh,
    ],
  );

  return <ExpensesContext.Provider value={value}>{children}</ExpensesContext.Provider>;
}
