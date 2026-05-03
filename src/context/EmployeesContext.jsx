import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { useAuth } from "./AuthContext";

const EmployeesContext = createContext(null);

export function useEmployees() {
  const ctx = useContext(EmployeesContext);
  if (!ctx) throw new Error("useEmployees must be used within EmployeesProvider");
  return ctx;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

const STORAGE_KEY = "allEmployees";

const generateId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `emp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const parseMoney = (value, fallback = 0) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;

  const normalized = String(value ?? "")
    .trim()
    .replace(/\s/g, "")
    .replace(",", ".");

  const n = Number.parseFloat(normalized);
  return Number.isFinite(n) ? n : fallback;
};

const normalizeEmailKey = (email) => String(email || "").trim().toLowerCase();

const todayISO = () => new Date().toISOString().split("T")[0];

const normalizeEmployee = (employee = {}) => ({
  id: employee.id || generateId(),
  firstName: employee.firstName?.trim?.() || "",
  lastName: employee.lastName?.trim?.() || "",
  position: employee.position?.trim?.() || "",
  department: employee.department?.trim?.() || "",
  email: employee.email?.trim?.() || "",
  phone: employee.phone?.trim?.() || "",
  address: employee.address?.trim?.() || "",
  hireDate: employee.hireDate || todayISO(),
  salaryType: ["monthly", "hourly", "project"].includes(employee.salaryType)
    ? employee.salaryType
    : "monthly",
  salary: parseMoney(employee.salary),
  pensionEnrolled: employee.pensionEnrolled !== false,
  incomeTaxRate: parseMoney(employee.incomeTaxRate, null),
  schedule: employee.schedule && typeof employee.schedule === "object" ? employee.schedule : {},
  contractType: employee.contractType || "",
  contractEnd: employee.contractEnd || null,
  notes: employee.notes?.trim?.() || "",
  // ძველი ჩანაწერებისთვის, სადაც status არ იყო შენახული, default არის active
  status: employee.status === "inactive" ? "inactive" : "active",
  terminationDate: employee.terminationDate || null,
  terminationReason: employee.terminationReason || "",
  createdAt: employee.createdAt || new Date().toISOString(),
  updatedAt: employee.updatedAt || null,
});

const loadFromStorage = () => {
  try {
    if (typeof window === "undefined") return {};

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};

    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (e) {
    console.error("Failed to parse allEmployees:", e);
    return {};
  }
};

const saveToStorage = (allData) => {
  try {
    if (typeof window === "undefined") return false;

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(allData));
    return true;
  } catch (e) {
    console.error("Failed to save employees:", e);
    return false;
  }
};

const getMonthlyEquivalent = (employee) => {
  const salary = parseMoney(employee?.salary);
  if (employee?.salaryType === "monthly") return salary;
  if (employee?.salaryType === "hourly") return salary * 168; // 8h × 21 დღე
  return 0; // project არ შედის monthly payroll fund-ში
};

// ─── Provider ────────────────────────────────────────────────────────────────

export function EmployeesProvider({ children }) {
  const { user } = useAuth();
  const userKey = normalizeEmailKey(user?.email);

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // ─── Load ──────────────────────────────────────────────────────────────────

  const loadEmployees = useCallback(() => {
    if (!userKey) {
      setEmployees([]);
      setError(null);
      setLoading(false);
      return;
    }

    try {
      const all = loadFromStorage();
      const userEmployees = Array.isArray(all[userKey]) ? all[userKey] : [];
      const normalized = userEmployees.map(normalizeEmployee);

      // თუ ძველი ჩანაწერები normalize-და, storage-შიც დავაბრუნოთ სუფთა ფორმით
      if (JSON.stringify(userEmployees) !== JSON.stringify(normalized)) {
        all[userKey] = normalized;
        saveToStorage(all);
      }

      setEmployees(normalized);
      setError(null);
    } catch (e) {
      console.error("Error loading employees:", e);
      setError("თანამშრომლების ჩატვირთვა ვერ მოხერხდა");
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, [userKey]);

  useEffect(() => {
    loadEmployees();

    const handler = (e) => {
      if (e.key === STORAGE_KEY && userKey) loadEmployees();
    };

    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [loadEmployees, userKey]);

  // ─── Persist helper ────────────────────────────────────────────────────────

  const persist = useCallback(
    (updated) => {
      if (!userKey) return false;

      const normalized = Array.isArray(updated) ? updated.map(normalizeEmployee) : [];
      const all = loadFromStorage();

      all[userKey] = normalized;
      return saveToStorage(all);
    },
    [userKey]
  );

  const updateAndPersist = useCallback(
    (updater) => {
      if (!userKey) return null;

      const all = loadFromStorage();
      const current = Array.isArray(all[userKey])
        ? all[userKey].map(normalizeEmployee)
        : employees.map(normalizeEmployee);

      const next = updater(current).map(normalizeEmployee);

      all[userKey] = next;
      if (!saveToStorage(all)) return null;

      setEmployees(next);
      setError(null);
      return next;
    },
    [userKey, employees]
  );

  // ─── CRUD ──────────────────────────────────────────────────────────────────

  /**
   * addEmployee
   * @param {object} data
   *   - firstName, lastName, position, department
   *   - email, phone, address
   *   - hireDate (YYYY-MM-DD)
   *   - salaryType: "monthly" | "hourly" | "project"
   *   - salary (base)
   *   - schedule: { monday: {start,end}, tuesday: {...}, ... }
   *   - contractType, contractEnd
   *   - notes
   */
  const addEmployee = useCallback(
    (data = {}) => {
      if (!userKey) return null;

      const newEmp = normalizeEmployee({
        ...data,
        id: generateId(),
        hireDate: data.hireDate || todayISO(),
        status: "active",
        terminationDate: null,
        terminationReason: "",
        createdAt: new Date().toISOString(),
        updatedAt: null,
      });

      const next = updateAndPersist((current) => [...current, newEmp]);
      return next ? newEmp : null;
    },
    [userKey, updateAndPersist]
  );

  const updateEmployee = useCallback(
    (id, updates = {}) => {
      if (!userKey || !id) return false;

      const next = updateAndPersist((current) =>
        current.map((employee) =>
          String(employee.id) === String(id)
            ? normalizeEmployee({
                ...employee,
                ...updates,
                id: employee.id,
                createdAt: employee.createdAt,
                updatedAt: new Date().toISOString(),
              })
            : employee
        )
      );

      return Boolean(next);
    },
    [userKey, updateAndPersist]
  );

  const deleteEmployee = useCallback(
    (id) => {
      if (!userKey || !id) return false;

      const next = updateAndPersist((current) =>
        current.filter((employee) => String(employee.id) !== String(id))
      );

      return Boolean(next);
    },
    [userKey, updateAndPersist]
  );

  /**
   * terminateEmployee — გათავისუფლება delete-ის გარეშე, ისტორიის შესანარჩუნებლად
   */
  const terminateEmployee = useCallback(
    (id, { terminationDate, reason } = {}) =>
      updateEmployee(id, {
        status: "inactive",
        terminationDate: terminationDate || todayISO(),
        terminationReason: reason || "",
      }),
    [updateEmployee]
  );

  /**
   * reactivateEmployee — თანამშრომლის დაბრუნება
   */
  const reactivateEmployee = useCallback(
    (id) =>
      updateEmployee(id, {
        status: "active",
        terminationDate: null,
        terminationReason: "",
      }),
    [updateEmployee]
  );

  // ─── Getters ───────────────────────────────────────────────────────────────

  const getEmployeeById = useCallback(
    (id) => employees.find((employee) => String(employee.id) === String(id)) || null,
    [employees]
  );

  const getActiveEmployees = useCallback(
    () => employees.filter((employee) => employee.status !== "inactive"),
    [employees]
  );

  const getInactiveEmployees = useCallback(
    () => employees.filter((employee) => employee.status === "inactive"),
    [employees]
  );

  // ─── Stats Dashboard-ისთვის ────────────────────────────────────────────────

  const getEmployeeStats = useCallback(() => {
    const active = employees.filter((employee) => employee.status !== "inactive");
    const inactive = employees.filter((employee) => employee.status === "inactive");

    const monthlySalaryTotal = active.reduce(
      (sum, employee) => sum + getMonthlyEquivalent(employee),
      0
    );

    const byDepartment = active.reduce((acc, employee) => {
      const dept = employee.department || "დაუკონკრეტებელი";
      acc[dept] = (acc[dept] || 0) + 1;
      return acc;
    }, {});

    const bySalaryType = active.reduce((acc, employee) => {
      const type = employee.salaryType || "monthly";
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {});

    return {
      total: employees.length,
      active: active.length,
      inactive: inactive.length,
      monthlySalaryTotal: Number(monthlySalaryTotal.toFixed(2)) || 0,
      byDepartment,
      bySalaryType,
    };
  }, [employees]);

  const refresh = useCallback(() => {
    setLoading(true);
    loadEmployees();
  }, [loadEmployees]);

  // ─── Context value ─────────────────────────────────────────────────────────

  const value = useMemo(
    () => ({
      employees,
      loading,
      error,

      addEmployee,
      updateEmployee,
      deleteEmployee,
      terminateEmployee,
      reactivateEmployee,

      getEmployeeById,
      getActiveEmployees,
      getInactiveEmployees,
      getEmployeeStats,

      refresh,

      // Exported helpers for UI consistency
      getMonthlyEquivalent,
      parseMoney,
      persist,
    }),
    [
      employees,
      loading,
      error,
      addEmployee,
      updateEmployee,
      deleteEmployee,
      terminateEmployee,
      reactivateEmployee,
      getEmployeeById,
      getActiveEmployees,
      getInactiveEmployees,
      getEmployeeStats,
      refresh,
      persist,
    ]
  );

  return <EmployeesContext.Provider value={value}>{children}</EmployeesContext.Provider>;
}
