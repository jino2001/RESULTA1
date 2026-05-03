// ===================== ExpensesContext.jsx =====================
import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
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
import { useAuth } from "./AuthContext";
import { normalizePaymentStatus } from "../utils/paymentStatus";

const ExpensesContext = createContext(null);

export function useExpenses() {
  const ctx = useContext(ExpensesContext);
  if (!ctx) throw new Error("useExpenses must be used within ExpensesProvider");
  return ctx;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

const generateId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return String(Date.now() + Math.random());
};

const parseNumber = (value, fallback = 0) => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }

  if (typeof value === "string") {
    const parsed = Number.parseFloat(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  return fallback;
};

const safeTrim = (value) => (typeof value === "string" ? value.trim() : "");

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

  // Payroll/HR fields — important for employee salary split and breakdown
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
  category: rec.category || "other",
  amount: parseNumber(rec.amount),
  paymentStatus: normalizePaymentStatus(rec.paymentStatus),
  description: safeTrim(rec.description),
  vendor: safeTrim(rec.vendor),
  frequency: rec.frequency || "monthly",
  startDate: rec.startDate || new Date().toISOString().split("T")[0],
  nextDueDate: rec.nextDueDate || rec.startDate || new Date().toISOString().split("T")[0],
  active: rec.active !== false,
  note: safeTrim(rec.note),
  createdAt: rec.createdAt || new Date().toISOString(),
  updatedAt: rec.updatedAt || null,
});

// ─── Categories ─────────────────────────────────────────────────────────────

export const EXPENSE_CATEGORIES = {
  marketing: { label: "მარკეტინგი", icon: Megaphone, color: "blue" },
  rent: { label: "ქირა / კომუნალური", icon: Home, color: "orange" },
  transport: { label: "ტრანსპორტი", icon: Truck, color: "green" },
  bank: { label: "ბანკის მომსახურება", icon: Landmark, color: "purple" },
  office: { label: "საოფისე ხარჯები", icon: Briefcase, color: "yellow" },
  salary: { label: "ხელფასი", icon: Wallet, color: "emerald" },
  tax: { label: "გადასახადი", icon: FileText, color: "red" },
  other: { label: "სხვა", icon: Package, color: "gray" },
};

export const FREQUENCY_LABELS = {
  daily: "ყოველდღიურად",
  weekly: "ყოველკვირა",
  monthly: "ყოველთვიურად",
  yearly: "ყოველწლიურად",
};

// ─── localStorage ────────────────────────────────────────────────────────────

const loadFromStorage = () => {
  try {
    const raw = localStorage.getItem("allExpenses");
    if (!raw) return {};

    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    console.error("Failed to parse allExpenses:", error);
    return {};
  }
};

const saveToStorage = (allData) => {
  try {
    localStorage.setItem("allExpenses", JSON.stringify(allData));
    return true;
  } catch (error) {
    console.error("Failed to save expenses:", error);
    return false;
  }
};

// ─── Recurring helpers ──────────────────────────────────────────────────────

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

// ─── Provider ────────────────────────────────────────────────────────────────

export function ExpensesProvider({ children }) {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadExpenses = useCallback(() => {
    if (!user?.email) {
      setExpenses([]);
      setRecurring([]);
      setLoading(false);
      return;
    }

    try {
      const all = loadFromStorage();
      const userData = all[user.email] || {};

      // Backward compatibility:
      // old shape: allExpenses[email] = []
      // new shape: allExpenses[email] = { expenses: [], recurring: [] }
      const userExpenses = Array.isArray(userData)
        ? userData
        : Array.isArray(userData.expenses)
          ? userData.expenses
          : [];

      const userRecurring = Array.isArray(userData.recurring) ? userData.recurring : [];

      setExpenses(userExpenses.map(normalizeExpense));
      setRecurring(userRecurring.map(normalizeRecurring));
      setError(null);
    } catch (error) {
      console.error("Error loading expenses:", error);
      setError("ხარჯების ჩატვირთვა ვერ მოხერხდა");
      setExpenses([]);
      setRecurring([]);
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  useEffect(() => {
    loadExpenses();

    const handler = (event) => {
      if (event.key === "allExpenses" && user?.email) loadExpenses();
    };

    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [loadExpenses, user?.email]);

  const persist = useCallback(
    (newExpenses, newRecurring) => {
      if (!user?.email) return false;

      const all = loadFromStorage();

      all[user.email] = {
        expenses: newExpenses.map(normalizeExpense),
        recurring: newRecurring.map(normalizeRecurring),
      };

      return saveToStorage(all);
    },
    [user?.email],
  );

  // ─── Expenses CRUD ─────────────────────────────────────────────────────────

  const addExpense = useCallback(
    (data = {}) => {
      if (!user?.email) return null;

      const newExpense = normalizeExpense({
        ...data,
        id: generateId(),
        date: data.date || new Date().toISOString().split("T")[0],
        category: data.category || "other",
        amount: parseNumber(data.amount),

        // Payroll fields. These allow one gross payroll to be split into:
        // salary net pay + tax rows for pension and income tax.
        employeeId: data.employeeId || null,
        payrollBreakdown: data.payrollBreakdown || null,
        payrollGroupId: data.payrollGroupId || null,
        payrollPart: data.payrollPart || null,
        isEmployerContribution: data.isEmployerContribution === true,

        createdAt: new Date().toISOString(),
      });

      // Important: addExpense can be called several times in one payroll flow.
      // Read latest storage to avoid stale React state overwriting previous rows.
      const all = loadFromStorage();
      const userData = all[user.email] || {};
      const latestExpenses = Array.isArray(userData)
        ? userData.map(normalizeExpense)
        : Array.isArray(userData.expenses)
          ? userData.expenses.map(normalizeExpense)
          : expenses.map(normalizeExpense);
      const latestRecurring = Array.isArray(userData.recurring)
        ? userData.recurring.map(normalizeRecurring)
        : recurring.map(normalizeRecurring);

      const updatedExpenses = [...latestExpenses, newExpense];

      if (persist(updatedExpenses, latestRecurring)) {
        setExpenses(updatedExpenses);
        setRecurring(latestRecurring);
        return newExpense;
      }

      return null;
    },
    [user?.email, expenses, recurring, persist],
  );

  const updateExpense = useCallback(
    (id, updates = {}) => {
      if (!user?.email) return false;

      const updatedExpenses = expenses.map((expense) => {
        if (String(expense.id) !== String(id)) return expense;

        return normalizeExpense({
          ...expense,
          ...updates,
          amount: parseNumber(updates.amount ?? expense.amount),
          payrollBreakdown:
            updates.payrollBreakdown !== undefined
              ? updates.payrollBreakdown
              : expense.payrollBreakdown,
          payrollGroupId:
            updates.payrollGroupId !== undefined
              ? updates.payrollGroupId
              : expense.payrollGroupId,
          payrollPart:
            updates.payrollPart !== undefined
              ? updates.payrollPart
              : expense.payrollPart,
          isEmployerContribution:
            updates.isEmployerContribution !== undefined
              ? updates.isEmployerContribution === true
              : expense.isEmployerContribution === true,
          updatedAt: new Date().toISOString(),
        });
      });

      if (persist(updatedExpenses, recurring)) {
        setExpenses(updatedExpenses);
        return true;
      }

      return false;
    },
    [user?.email, expenses, recurring, persist],
  );

  const deleteExpense = useCallback(
    (id) => {
      if (!user?.email) return false;

      const updatedExpenses = expenses.filter((expense) => String(expense.id) !== String(id));

      if (persist(updatedExpenses, recurring)) {
        setExpenses(updatedExpenses);
        return true;
      }

      return false;
    },
    [user?.email, expenses, recurring, persist],
  );

  // ─── Recurring CRUD ────────────────────────────────────────────────────────

  const addRecurring = useCallback(
    (data = {}) => {
      if (!user?.email) return null;

      const newRec = normalizeRecurring({
        ...data,
        id: generateId(),
        createdAt: new Date().toISOString(),
      });

      const updatedRecurring = [...recurring, newRec];

      if (persist(expenses, updatedRecurring)) {
        setRecurring(updatedRecurring);
        return newRec;
      }

      return null;
    },
    [user?.email, expenses, recurring, persist],
  );

  const updateRecurring = useCallback(
    (id, updates = {}) => {
      if (!user?.email) return false;

      const updatedRecurring = recurring.map((rec) => {
        if (String(rec.id) !== String(id)) return rec;

        return normalizeRecurring({
          ...rec,
          ...updates,
          amount: parseNumber(updates.amount ?? rec.amount),
          updatedAt: new Date().toISOString(),
        });
      });

      if (persist(expenses, updatedRecurring)) {
        setRecurring(updatedRecurring);
        return true;
      }

      return false;
    },
    [user?.email, expenses, recurring, persist],
  );

  const deleteRecurring = useCallback(
    (id) => {
      if (!user?.email) return false;

      const updatedRecurring = recurring.filter((rec) => String(rec.id) !== String(id));

      if (persist(expenses, updatedRecurring)) {
        setRecurring(updatedRecurring);
        return true;
      }

      return false;
    },
    [user?.email, expenses, recurring, persist],
  );

  const toggleRecurring = useCallback(
    (id) => {
      const rec = recurring.find((item) => String(item.id) === String(id));
      if (!rec) return false;

      return updateRecurring(id, { active: !rec.active });
    },
    [recurring, updateRecurring],
  );

  // ─── Auto-generate from recurring ──────────────────────────────────────────

  const generateDueExpenses = useCallback(() => {
    if (!user?.email) return { generated: 0, updated: [] };

    const today = new Date().toISOString().split("T")[0];

    const newExpenses = [];
    const updatedRecurring = recurring.map((rec) => {
      if (!shouldGenerateExpense(rec, today)) return rec;

      newExpenses.push(
        normalizeExpense({
          id: generateId(),
          date: rec.nextDueDate,
          category: rec.category,
          amount: parseNumber(rec.amount),
          description: rec.description,
          vendor: rec.vendor,
          note: rec.note ? `${rec.note} (ავტო-გენერ.)` : "ავტო-გენერაცია რეგულარული ხარჯიდან",
          recurringId: rec.id,
          createdAt: new Date().toISOString(),
        }),
      );

      return normalizeRecurring({
        ...rec,
        nextDueDate: calculateNextDueDate(rec.nextDueDate, rec.frequency),
        lastGenerated: today,
        updatedAt: new Date().toISOString(),
      });
    });

    if (newExpenses.length === 0) return { generated: 0, updated: [] };

    const updatedExpenses = [...expenses, ...newExpenses];

    if (persist(updatedExpenses, updatedRecurring)) {
      setExpenses(updatedExpenses);
      setRecurring(updatedRecurring);
      return { generated: newExpenses.length, updated: newExpenses };
    }

    return { generated: 0, updated: [] };
  }, [user?.email, expenses, recurring, persist]);

  // ─── Stats ─────────────────────────────────────────────────────────────────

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

      // Salary stats count the amount actually paid to the employee.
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
    setLoading(true);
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
