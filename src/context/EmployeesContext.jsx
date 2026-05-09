import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "./AuthContext";
import { useLocation } from "react-router-dom";

const EmployeesContext = createContext(null);

export function useEmployees() {
  const ctx = useContext(EmployeesContext);
  if (!ctx) throw new Error("useEmployees must be used within EmployeesProvider");
  return ctx;
}

const EMPLOYEE_COLUMNS = new Set([
  "id",
  "user_id",
  "name",
  "position",
  "email",
  "phone",
  "personal_id",
  "address",
  "bank_account",
  "salary",
  "employment_type",
  "status",
  "hire_date",
  "termination_date",
  "notes",
  "raw_data",
  "created_at",
  "updated_at",
]);

const FRONTEND_FIELDS = new Set([
  "id",
  "firstName",
  "lastName",
  "name",
  "position",
  "department",
  "email",
  "phone",
  "personalId",
  "address",
  "bankAccount",
  "salary",
  "salaryType",
  "pensionEnrolled",
  "incomeTaxRate",
  "employmentType",
  "contractType",
  "contractEnd",
  "schedule",
  "status",
  "hireDate",
  "terminationDate",
  "terminationReason",
  "notes",
  "createdAt",
  "updatedAt",
]);

const generateId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `emp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const todayISO = () => new Date().toISOString().split("T")[0];

const parseMoney = (value, fallback = 0) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;

  const normalized = String(value ?? "")
    .trim()
    .replace(/\s/g, "")
    .replace(",", ".");

  const n = Number.parseFloat(normalized);
  return Number.isFinite(n) ? n : fallback;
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

const splitName = (fullName = "") => {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" "),
  };
};

const buildName = (employee = {}) => {
  const joined = [employee.firstName, employee.lastName].filter(Boolean).join(" ").trim();
  return safeTrim(employee.name) || joined || safeTrim(employee.email) || "თანამშრომელი";
};

const extractRawData = (employee = {}) => {
  const raw = {
    ...(employee.raw_data && typeof employee.raw_data === "object" ? employee.raw_data : {}),
    ...(employee.rawData && typeof employee.rawData === "object" ? employee.rawData : {}),
  };

  Object.entries(employee).forEach(([key, value]) => {
    if (!FRONTEND_FIELDS.has(key) && !EMPLOYEE_COLUMNS.has(key) && value !== undefined) {
      raw[key] = value;
    }
  });

  [
    "firstName",
    "lastName",
    "department",
    "salaryType",
    "pensionEnrolled",
    "incomeTaxRate",
    "schedule",
    "contractType",
    "contractEnd",
    "terminationReason",
  ].forEach((key) => {
    if (employee[key] !== undefined) raw[key] = employee[key];
  });

  return raw;
};

const normalizeEmployee = (employee = {}) => ({
  id: employee.id || generateId(),
  firstName: safeTrim(employee.firstName),
  lastName: safeTrim(employee.lastName),
  position: safeTrim(employee.position),
  department: safeTrim(employee.department),
  email: safeTrim(employee.email),
  phone: safeTrim(employee.phone),
  personalId: safeTrim(employee.personalId),
  address: safeTrim(employee.address),
  bankAccount: safeTrim(employee.bankAccount),
  hireDate: employee.hireDate || todayISO(),
  salaryType: ["monthly", "hourly", "project"].includes(employee.salaryType)
    ? employee.salaryType
    : "monthly",
  salary: parseMoney(employee.salary),
  pensionEnrolled: employee.pensionEnrolled !== false,
  incomeTaxRate: parseMoney(employee.incomeTaxRate, null),
  schedule: employee.schedule && typeof employee.schedule === "object" ? employee.schedule : {},
  employmentType: employee.employmentType || employee.contractType || "",
  contractType: employee.contractType || employee.employmentType || "",
  contractEnd: employee.contractEnd || null,
  notes: safeTrim(employee.notes),
  status: employee.status === "inactive" ? "inactive" : "active",
  terminationDate: employee.terminationDate || null,
  terminationReason: employee.terminationReason || "",
  createdAt: employee.createdAt || new Date().toISOString(),
  updatedAt: employee.updatedAt || null,
});

const mapEmployeeFromSupabase = (row = {}) => {
  const raw = row.raw_data && typeof row.raw_data === "object" ? row.raw_data : {};
  const fallbackName = splitName(row.name);
  const merged = {
    ...raw,
    id: row.id,
    name: row.name,
    firstName: raw.firstName ?? fallbackName.firstName,
    lastName: raw.lastName ?? fallbackName.lastName,
    position: row.position ?? raw.position,
    email: row.email ?? raw.email,
    phone: row.phone ?? raw.phone,
    personalId: row.personal_id ?? raw.personalId,
    address: row.address ?? raw.address,
    bankAccount: row.bank_account ?? raw.bankAccount,
    salary: row.salary ?? raw.salary,
    employmentType: row.employment_type ?? raw.employmentType,
    status: row.status ?? raw.status,
    hireDate: row.hire_date ?? raw.hireDate,
    terminationDate: row.termination_date ?? raw.terminationDate,
    notes: row.notes ?? raw.notes,
    createdAt: row.created_at ?? raw.createdAt,
    updatedAt: row.updated_at ?? raw.updatedAt,
  };

  const normalized = normalizeEmployee(merged);
  return { ...raw, ...normalized };
};

const mapEmployeeToSupabase = (employee = {}, userId) => {
  const normalized = normalizeEmployee(employee);

  return {
    id: normalized.id,
    user_id: userId,
    name: buildName(normalized),
    position: normalized.position || null,
    email: normalized.email || null,
    phone: normalized.phone || null,
    personal_id: normalized.personalId || null,
    address: normalized.address || null,
    bank_account: normalized.bankAccount || null,
    salary: normalized.salary,
    employment_type: normalized.employmentType || normalized.contractType || null,
    status: normalized.status,
    hire_date: normalized.hireDate || null,
    termination_date: normalized.terminationDate || null,
    notes: normalized.notes || null,
    raw_data: extractRawData({ ...employee, ...normalized }),
  };
};

const getMonthlyEquivalent = (employee) => {
  const salary = parseMoney(employee?.salary);
  if (employee?.salaryType === "monthly") return salary;
  if (employee?.salaryType === "hourly") return salary * 168;
  return 0;
};

export function EmployeesProvider({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasFetchedRef = useRef(false);
  const lastUserIdRef = useRef(null);

  const loadEmployees = useCallback(async (force = true) => {
    if (!user?.id) {
      setEmployees([]);
      setError(null);
      setLoading(false);
      hasFetchedRef.current = false;
      lastUserIdRef.current = null;
      return;
    }

    const pathname = location.pathname || "";
    const shouldLoad =
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/employees");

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
      const { data, error: queryError } = await supabase
        .from("employees")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (queryError) {
        logSupabaseError("Failed to fetch employees from Supabase", queryError);
        setError("თანამშრომლების ჩატვირთვა ვერ მოხერხდა");
        setEmployees([]);
        return;
      }

      setEmployees((data || []).map(mapEmployeeFromSupabase));
      hasFetchedRef.current = true;
      lastUserIdRef.current = user.id;
      setError(null);
    } catch (err) {
      console.error("Unexpected error loading employees:", err);
      setError("თანამშრომლების ჩატვირთვა ვერ მოხერხდა");
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, [location.pathname, user?.id]);

  useEffect(() => {
    loadEmployees(false);
  }, [loadEmployees]);

  const addEmployee = useCallback(
    async (data = {}) => {
      if (!user?.id) return null;

      const newEmp = {
        ...data,
        ...normalizeEmployee({
          ...data,
          id: data.id || generateId(),
          hireDate: data.hireDate || todayISO(),
          status: "active",
          terminationDate: null,
          terminationReason: "",
          createdAt: new Date().toISOString(),
          updatedAt: null,
        }),
      };

      try {
        const { data: inserted, error: insertError } = await supabase
          .from("employees")
          .insert(mapEmployeeToSupabase(newEmp, user.id))
          .select("*")
          .single();

        if (insertError) {
          logSupabaseError("Failed to insert employee into Supabase", insertError);
          setError("თანამშრომლის დამატება ვერ მოხერხდა");
          return null;
        }

        const mapped = mapEmployeeFromSupabase(inserted);
        setEmployees((current) => [mapped, ...current.filter((emp) => emp.id !== mapped.id)]);
        setError(null);
        return mapped;
      } catch (err) {
        console.error("Unexpected error adding employee:", err);
        setError("თანამშრომლის დამატება ვერ მოხერხდა");
        return null;
      }
    },
    [user?.id],
  );

  const updateEmployee = useCallback(
    async (id, updates = {}) => {
      if (!user?.id || !id) return false;

      const current = employees.find((employee) => String(employee.id) === String(id));
      if (!current) return false;

      const next = {
        ...current,
        ...updates,
        ...normalizeEmployee({
          ...current,
          ...updates,
          id: current.id,
          createdAt: current.createdAt,
          updatedAt: new Date().toISOString(),
        }),
      };

      const payload = mapEmployeeToSupabase(next, user.id);
      delete payload.id;
      delete payload.user_id;

      try {
        const { data: updated, error: updateError } = await supabase
          .from("employees")
          .update(payload)
          .eq("id", id)
          .eq("user_id", user.id)
          .select("*")
          .single();

        if (updateError) {
          logSupabaseError("Failed to update employee in Supabase", updateError);
          setError("თანამშრომლის განახლება ვერ მოხერხდა");
          return false;
        }

        const mapped = mapEmployeeFromSupabase(updated);
        setEmployees((currentEmployees) =>
          currentEmployees.map((employee) =>
            String(employee.id) === String(id) ? mapped : employee,
          ),
        );
        setError(null);
        return true;
      } catch (err) {
        console.error("Unexpected error updating employee:", err);
        setError("თანამშრომლის განახლება ვერ მოხერხდა");
        return false;
      }
    },
    [employees, user?.id],
  );

  const deleteEmployee = useCallback(
    async (id) => {
      if (!user?.id || !id) return false;

      try {
        const { count, error: countError } = await supabase
          .from("expenses")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("employee_id", id);

        if (countError) {
          logSupabaseError("Failed to check employee payroll history", countError);
          setError("თანამშრომლის წაშლამდე ისტორიის შემოწმება ვერ მოხერხდა");
          return false;
        }

        if ((count || 0) > 0) {
          setError("ამ თანამშრომელს აქვს ხელფასის/ხარჯის ისტორია. ისტორიის შესანარჩუნებლად გამოიყენეთ გათავისუფლება წაშლის ნაცვლად.");
          return false;
        }

        const { error: deleteError } = await supabase
          .from("employees")
          .delete()
          .eq("id", id)
          .eq("user_id", user.id);

        if (deleteError) {
          logSupabaseError("Failed to delete employee from Supabase", deleteError);
          setError("თანამშრომლის წაშლა ვერ მოხერხდა");
          return false;
        }

        setEmployees((current) => current.filter((employee) => String(employee.id) !== String(id)));
        setError(null);
        return true;
      } catch (err) {
        console.error("Unexpected error deleting employee:", err);
        setError("თანამშრომლის წაშლა ვერ მოხერხდა");
        return false;
      }
    },
    [user?.id],
  );

  const terminateEmployee = useCallback(
    (id, { terminationDate, reason } = {}) =>
      updateEmployee(id, {
        status: "inactive",
        terminationDate: terminationDate || todayISO(),
        terminationReason: reason || "",
      }),
    [updateEmployee],
  );

  const reactivateEmployee = useCallback(
    (id) =>
      updateEmployee(id, {
        status: "active",
        terminationDate: null,
        terminationReason: "",
      }),
    [updateEmployee],
  );

  const getEmployeeById = useCallback(
    (id) => employees.find((employee) => String(employee.id) === String(id)) || null,
    [employees],
  );

  const getActiveEmployees = useCallback(
    () => employees.filter((employee) => employee.status !== "inactive"),
    [employees],
  );

  const getInactiveEmployees = useCallback(
    () => employees.filter((employee) => employee.status === "inactive"),
    [employees],
  );

  const getEmployeeStats = useCallback(() => {
    const active = employees.filter((employee) => employee.status !== "inactive");
    const inactive = employees.filter((employee) => employee.status === "inactive");

    const monthlySalaryTotal = active.reduce(
      (sum, employee) => sum + getMonthlyEquivalent(employee),
      0,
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
    loadEmployees(true);
  }, [loadEmployees]);

  const persist = useCallback(
    async (updated) => {
      if (!Array.isArray(updated) || !user?.id) return false;
      setEmployees(updated.map(normalizeEmployee));
      await loadEmployees();
      return true;
    },
    [loadEmployees, user?.id],
  );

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
    ],
  );

  return <EmployeesContext.Provider value={value}>{children}</EmployeesContext.Provider>;
}
