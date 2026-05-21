// ===================== SettingsContext.jsx =====================
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "../lib/supabaseClient";
import { normalizeOptionalPhone } from "../utils/phone";

const SettingsContext = createContext(null);

const DEFAULT_SETTINGS = {
  companyName: "",
  companyCode: "",
  companyEmail: "",
  companyPhone: "",
  companyAddress: "",
  bankName: "",
  iban: "",
  companyLogoUrl: "",
  logoUrl: "",
  contactPhone: "",
  defaultCurrency: "GEL",
  language: "Georgian",
  dateFormat: "YYYY-MM-DD",
  payrollEnabled: true,
  incomeTaxRate: 20,
  pensionEmployeeRate: 2,
  pensionEmployerRate: 0,

  // Legacy aliases used across invoices, PDFs, documents and payroll UI.
  company: {},
  taxSettings: {
    enabled: true,
    incomeTaxRate: 20,
    pensionEmployeeRate: 2,
  },
  bank: "",
  bankAccount: "",
  code: "",
  address: "",
  email: "",
  phone: "",
  currency: "GEL",
  logo: "",
};

const COLUMN_KEYS = new Set([
  "id",
  "user_id",
  "company_name",
  "company_code",
  "company_email",
  "company_phone",
  "company_address",
  "bank_name",
  "iban",
  "company_logo_url",
  "default_currency",
  "language",
  "date_format",
  "payroll_enabled",
  "income_tax_rate",
  "pension_employee_rate",
  "pension_employer_rate",
  "raw_data",
  "created_at",
  "updated_at",
]);

const FRONTEND_KNOWN_KEYS = new Set([
  "id",
  "userId",
  "createdAt",
  "updatedAt",
  "rawData",
  "companyName",
  "companyCode",
  "companyEmail",
  "companyPhone",
  "companyAddress",
  "bankName",
  "iban",
  "companyLogoUrl",
  "logoUrl",
  "contactPhone",
  "contact_phone",
  "defaultCurrency",
  "language",
  "dateFormat",
  "payrollEnabled",
  "incomeTaxRate",
  "pensionEmployeeRate",
  "pensionEmployerRate",
  "company",
  "taxSettings",
  "bank",
  "bankAccount",
  "code",
  "address",
  "email",
  "phone",
  "currency",
  "logo",
]);

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);

const firstValue = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

const getUserContactPhone = (user) =>
  firstValue(user?.profile?.contact_phone, user?.contactPhone) || "";

const parseNumber = (value, fallback) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
};

const asRawData = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};

const pickUnknownFields = (data = {}) =>
  Object.fromEntries(
    Object.entries(data).filter(
      ([key, value]) => !FRONTEND_KNOWN_KEYS.has(key) && !COLUMN_KEYS.has(key) && value !== undefined,
    ),
  );

const normalizeIncomingSettings = (data = {}) => {
  const normalized = { ...data };

  const syncPair = (legacyKey, canonicalKey) => {
    if (hasOwn(data, legacyKey) && !hasOwn(data, canonicalKey)) {
      normalized[canonicalKey] = data[legacyKey];
    }
    if (hasOwn(data, canonicalKey) && !hasOwn(data, legacyKey)) {
      normalized[legacyKey] = data[canonicalKey];
    }
  };

  syncPair("code", "companyCode");
  syncPair("address", "companyAddress");
  syncPair("email", "companyEmail");
  syncPair("phone", "companyPhone");
  syncPair("currency", "defaultCurrency");
  syncPair("logo", "companyLogoUrl");
  syncPair("logoUrl", "companyLogoUrl");
  syncPair("bankAccount", "iban");
  syncPair("bank", "iban");

  if (hasOwn(data, "contact_phone") && !hasOwn(data, "contactPhone")) {
    normalized.contactPhone = data.contact_phone;
  }

  if (hasOwn(data, "taxSettings")) {
    const taxSettings = data.taxSettings || {};
    if (hasOwn(taxSettings, "enabled")) {
      normalized.payrollEnabled = taxSettings.enabled;
    }
    if (hasOwn(taxSettings, "incomeTaxRate")) {
      normalized.incomeTaxRate = taxSettings.incomeTaxRate;
    }
    if (hasOwn(taxSettings, "pensionEmployeeRate")) {
      normalized.pensionEmployeeRate = taxSettings.pensionEmployeeRate;
    }
    if (hasOwn(taxSettings, "pensionEmployerRate")) {
      normalized.pensionEmployerRate = taxSettings.pensionEmployerRate;
    }
  }

  return normalized;
};

const withLegacyAliases = (settings) => {
  const companyName = settings.companyName || "";
  const companyCode = settings.companyCode || "";
  const companyEmail = settings.companyEmail || "";
  const companyPhone = settings.companyPhone || "";
  const companyAddress = settings.companyAddress || "";
  const bankName = settings.bankName || "";
  const iban = settings.iban || "";
  const companyLogoUrl = settings.companyLogoUrl || settings.logoUrl || "";
  const contactPhone = settings.contactPhone || "";
  const defaultCurrency = settings.defaultCurrency || "GEL";
  const payrollEnabled = settings.payrollEnabled !== false;
  const incomeTaxRate = parseNumber(settings.incomeTaxRate, 20);
  const pensionEmployeeRate = parseNumber(settings.pensionEmployeeRate, 2);
  const pensionEmployerRate = parseNumber(settings.pensionEmployerRate, 0);

  return {
    ...settings,
    companyName,
    companyCode,
    companyEmail,
    companyPhone,
    companyAddress,
    bankName,
    iban,
    companyLogoUrl,
    logoUrl: companyLogoUrl,
    contactPhone,
    defaultCurrency,
    payrollEnabled,
    incomeTaxRate,
    pensionEmployeeRate,
    pensionEmployerRate,

    company: {
      ...(settings.company || {}),
      name: companyName,
      companyName,
      code: companyCode,
      companyCode,
      taxId: companyCode,
      address: companyAddress,
      companyAddress,
      email: companyEmail,
      companyEmail,
      phone: companyPhone,
      companyPhone,
      bankName,
      iban,
      bankAccount: iban,
      logo: companyLogoUrl,
      logoUrl: companyLogoUrl,
      companyLogoUrl,
    },
    taxSettings: {
      ...(settings.taxSettings || {}),
      enabled: payrollEnabled,
      incomeTaxRate,
      pensionEmployeeRate,
      pensionEmployerRate,
    },
    bank: iban,
    bankAccount: iban,
    code: companyCode,
    taxId: companyCode,
    address: companyAddress,
    email: companyEmail,
    phone: companyPhone,
    currency: defaultCurrency,
    logo: companyLogoUrl,
  };
};

const mergeSettings = (saved = {}) =>
  withLegacyAliases({
    ...DEFAULT_SETTINGS,
    ...saved,
    taxSettings: {
      ...DEFAULT_SETTINGS.taxSettings,
      ...(saved.taxSettings || {}),
    },
  });

const settingsFromRow = (row) => {
  if (!row) return mergeSettings(DEFAULT_SETTINGS);

  const rawData = asRawData(row.raw_data);
  const mapped = {
    ...rawData,
    id: row.id,
    userId: row.user_id,
    companyName: firstValue(row.company_name, rawData.companyName),
    companyCode: firstValue(row.company_code, rawData.companyCode, rawData.code),
    companyEmail: firstValue(row.company_email, rawData.companyEmail, rawData.email),
    companyPhone: firstValue(row.company_phone, rawData.companyPhone, rawData.phone),
    companyAddress: firstValue(row.company_address, rawData.companyAddress, rawData.address),
    bankName: firstValue(row.bank_name, rawData.bankName),
    iban: firstValue(row.iban, rawData.iban, rawData.bankAccount, rawData.bank),
    companyLogoUrl: firstValue(
      row.company_logo_url,
      rawData.companyLogoUrl,
      rawData.logoUrl,
      rawData.logo,
    ),
    defaultCurrency: firstValue(row.default_currency, rawData.defaultCurrency, rawData.currency),
    language: firstValue(row.language, rawData.language),
    dateFormat: firstValue(row.date_format, rawData.dateFormat),
    payrollEnabled: firstValue(row.payroll_enabled, rawData.payrollEnabled),
    incomeTaxRate: firstValue(row.income_tax_rate, rawData.incomeTaxRate),
    pensionEmployeeRate: firstValue(row.pension_employee_rate, rawData.pensionEmployeeRate),
    pensionEmployerRate: firstValue(row.pension_employer_rate, rawData.pensionEmployerRate),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    rawData,
    taxSettings: {
      ...(rawData.taxSettings || {}),
      enabled: firstValue(row.payroll_enabled, rawData.taxSettings?.enabled, rawData.payrollEnabled),
      incomeTaxRate: firstValue(
        row.income_tax_rate,
        rawData.taxSettings?.incomeTaxRate,
        rawData.incomeTaxRate,
      ),
      pensionEmployeeRate: firstValue(
        row.pension_employee_rate,
        rawData.taxSettings?.pensionEmployeeRate,
        rawData.pensionEmployeeRate,
      ),
      pensionEmployerRate: firstValue(
        row.pension_employer_rate,
        rawData.taxSettings?.pensionEmployerRate,
        rawData.pensionEmployerRate,
      ),
    },
  };

  return mergeSettings(mapped);
};

const rowFromSettings = (settings, userId, previousRawData = {}) => {
  const taxSettings = settings?.taxSettings || {};
  const companyName = firstValue(settings?.companyName, settings?.company?.companyName, settings?.company?.name);
  const companyCode = firstValue(
    settings?.companyCode,
    settings?.code,
    settings?.taxId,
    settings?.company?.companyCode,
    settings?.company?.code,
    settings?.company?.taxId,
  );
  const companyEmail = firstValue(settings?.companyEmail, settings?.email, settings?.company?.email);
  const companyPhone = firstValue(settings?.companyPhone, settings?.phone, settings?.company?.phone);
  const companyAddress = firstValue(settings?.companyAddress, settings?.address, settings?.company?.address);
  const iban = firstValue(settings?.iban, settings?.bankAccount, settings?.bank, settings?.company?.iban);
  const companyLogoUrl = firstValue(
    settings?.companyLogoUrl,
    settings?.logoUrl,
    settings?.logo,
    settings?.company?.companyLogoUrl,
    settings?.company?.logoUrl,
    settings?.company?.logo,
  );
  const payrollEnabled = firstValue(settings?.payrollEnabled, taxSettings.enabled) !== false;
  const incomeTaxRate = parseNumber(firstValue(settings?.incomeTaxRate, taxSettings.incomeTaxRate), 20);
  const pensionEmployeeRate = parseNumber(
    firstValue(settings?.pensionEmployeeRate, taxSettings.pensionEmployeeRate),
    2,
  );
  const pensionEmployerRate = parseNumber(
    firstValue(settings?.pensionEmployerRate, taxSettings.pensionEmployerRate),
    0,
  );

  const rawData = {
    ...asRawData(previousRawData),
    ...pickUnknownFields(settings),
  };

  return {
    user_id: userId,
    company_name: companyName || null,
    company_code: companyCode || null,
    company_email: companyEmail || null,
    company_phone: companyPhone || null,
    company_address: companyAddress || null,
    bank_name: settings?.bankName || settings?.company?.bankName || null,
    iban: iban || null,
    company_logo_url: companyLogoUrl || null,
    default_currency: firstValue(settings?.defaultCurrency, settings?.currency) || "GEL",
    language: settings?.language || "Georgian",
    date_format: settings?.dateFormat || "YYYY-MM-DD",
    payroll_enabled: payrollEnabled,
    income_tax_rate: incomeTaxRate,
    pension_employee_rate: pensionEmployeeRate,
    pension_employer_rate: pensionEmployerRate,
    raw_data: rawData,
    updated_at: new Date().toISOString(),
  };
};

export function SettingsProvider({ children }) {
  const { user, refreshProfile, authLoading } = useAuth();
  const [settings, setSettings] = useState(() => mergeSettings(DEFAULT_SETTINGS));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const lastUserIdRef = useRef(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadSettings = async ({ force = false } = {}) => {
      if (authLoading) {
        setLoading(true);
        return;
      }

      setLoading(true);
      setError("");

      try {
        if (!user?.id) {
          if (!cancelled) setSettings(mergeSettings(DEFAULT_SETTINGS));
          lastUserIdRef.current = null;
          setSettingsLoaded(false);
          return;
        }

        if (!force && settingsLoaded && lastUserIdRef.current === user.id) {
          if (!cancelled) {
            setSettings((current) =>
              mergeSettings({
                ...current,
                contactPhone: normalizeOptionalPhone(getUserContactPhone(user)),
              }),
            );
          }
          return;
        }

        const { data, error: fetchError } = await supabase
          .from("settings")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (fetchError) throw fetchError;

        const accountContact = {
          contactPhone: normalizeOptionalPhone(getUserContactPhone(user)),
        };
        const nextSettings = data
          ? mergeSettings({ ...settingsFromRow(data), ...accountContact })
          : mergeSettings({
              ...DEFAULT_SETTINGS,
              ...accountContact,
              companyName: user.companyName || "",
              companyEmail: user.email || "",
            });

        if (!cancelled) {
          setSettings(nextSettings);
          lastUserIdRef.current = user.id;
          setSettingsLoaded(true);
        }
      } catch (loadError) {
        console.error("Failed to load settings:", loadError);
        if (!cancelled) {
          setError("პარამეტრების ჩატვირთვა ვერ მოხერხდა");
          setSettings(mergeSettings(DEFAULT_SETTINGS));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadSettings();

    return () => {
      cancelled = true;
    };
  }, [
    authLoading,
    settingsLoaded,
    user?.companyName,
    user?.contactPhone,
    user?.email,
    user?.id,
    user?.profile?.contact_phone,
  ]);

  const updateSettings = useCallback(
    async (newData) => {
      if (!user?.id) {
        return {
          ok: false,
          message: "მომხმარებელი ვერ მოიძებნა",
        };
      }

      setError("");

      const normalizedData = normalizeIncomingSettings(newData);
      const updated = mergeSettings({
        ...settings,
        ...normalizedData,
        taxSettings: {
          ...(settings?.taxSettings || DEFAULT_SETTINGS.taxSettings),
          ...(normalizedData?.taxSettings || {}),
        },
      });
      const row = rowFromSettings(updated, user.id, settings?.rawData);

      try {
        const { data, error: upsertError } = await supabase
          .from("settings")
          .upsert(row, { onConflict: "user_id" })
          .select("*")
          .maybeSingle();

        if (upsertError) throw upsertError;

        const syncedSettings = mergeSettings({
          ...settingsFromRow(data || row),
          contactPhone: normalizeOptionalPhone(updated.contactPhone),
        });
        setSettings(syncedSettings);
        setSettingsLoaded(true);
        lastUserIdRef.current = user.id;

        const profilePayload = {};
        const nextCompanyName = syncedSettings.companyName || null;
        const currentCompanyName = user.companyName || "";
        const nextContactPhone = normalizeOptionalPhone(syncedSettings.contactPhone) || null;
        const currentContactPhone = normalizeOptionalPhone(getUserContactPhone(user)) || null;

        if ((nextCompanyName || "") !== currentCompanyName) {
          profilePayload.company_name = nextCompanyName;
        }

        if (nextContactPhone !== currentContactPhone) {
          profilePayload.contact_phone = nextContactPhone;
        }

        if (Object.keys(profilePayload).length > 0) {
          const { error: profileError } = await supabase
            .from("profiles")
            .update(profilePayload)
            .eq("id", user.id);

          if (profileError) {
            console.error("Failed to update Supabase profile:", profileError);
            throw profileError;
          }

          await refreshProfile?.();
        }

        return { ok: true, settings: syncedSettings };
      } catch (saveError) {
        console.error("Failed to save settings:", saveError);
        setError("პარამეტრების შენახვა ვერ მოხერხდა");
        return {
          ok: false,
          message: "პარამეტრების შენახვა ვერ მოხერხდა",
          error: saveError,
        };
      }
    },
    [refreshProfile, settings, user?.id],
  );

  const refresh = useCallback(() => {
    lastUserIdRef.current = null;
    setSettingsLoaded(false);
  }, []);

  const value = useMemo(
    () => ({
      settings,
      updateSettings,
      saveSettings: updateSettings,
      loading,
      error,
      settingsLoaded,
      refresh,
      reloadSettingsError: error,
    }),
    [error, loading, refresh, settings, settingsLoaded, updateSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
