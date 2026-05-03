// ===================== SettingsContext.jsx =====================
import { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "../lib/supabaseClient";

const SettingsContext = createContext(null);

const DEFAULT_SETTINGS = {
  companyName: "",
  bank: "",
  bankAccount: "",
  bankName: "",
  code: "",
  address: "",
  email: "",
  phone: "",
  currency: "GEL",
  language: "Georgian",
  dateFormat: "YYYY-MM-DD",
  logo: "",
  taxSettings: {
    enabled: true,
    incomeTaxRate: 20,
    pensionEmployeeRate: 2,
  },
};

const safeParseJSON = (key, fallback = {}) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch (error) {
    console.error(`Failed to parse ${key}:`, error);
    return fallback;
  }
};

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);

const mergeSettings = (saved = {}) => {
  const taxSettings = {
    ...DEFAULT_SETTINGS.taxSettings,
    ...(saved.taxSettings || {}),
  };
  delete taxSettings.pensionEmployerRate;
  const bankAccount = hasOwn(saved, "bankAccount") ? saved.bankAccount || "" : saved.bank || "";

  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    bank: bankAccount,
    bankAccount,
    bankName: saved.bankName || "",
    taxSettings,
  };
};

export function SettingsProvider({ children }) {
  const { user, refreshProfile } = useAuth();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);

    try {
      if (!user?.email) {
        setSettings(DEFAULT_SETTINGS);
        return;
      }

      const allSettings = safeParseJSON("allSettings", {});
      const userSettings = allSettings[user.email];

      setSettings(userSettings ? mergeSettings(userSettings) : DEFAULT_SETTINGS);
    } catch (error) {
      console.error("Failed to load settings:", error);
      setSettings(DEFAULT_SETTINGS);
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  const updateSettings = useCallback(
    async (newData) => {
      if (!user?.email || !user?.id) {
        return {
          ok: false,
          message: "მომხმარებელი ვერ მოიძებნა",
        };
      }

      const allSettings = safeParseJSON("allSettings", {});
      const nextBankAccount = hasOwn(newData, "bankAccount")
        ? newData.bankAccount || ""
        : hasOwn(newData, "bank")
        ? newData.bank || ""
        : settings?.bankAccount || settings?.bank || "";
      const updated = mergeSettings({
        ...settings,
        ...newData,
        bankAccount: nextBankAccount,
        bank: nextBankAccount,
        taxSettings: {
          ...(settings?.taxSettings || DEFAULT_SETTINGS.taxSettings),
          ...(newData?.taxSettings || {}),
        },
      });

      allSettings[user.email] = updated;

      try {
        const profileUpdates = {
          company_name: updated.companyName || null,
        };

        if (hasOwn(newData, "fullName")) {
          profileUpdates.full_name = newData.fullName || null;
        }

        const { data: updatedProfile, error: profileError } = await supabase
          .from("profiles")
          .update(profileUpdates)
          .eq("id", user.id)
          .select("id, full_name, company_name")
          .maybeSingle();

        console.debug("[profile] update result", {
          profile: updatedProfile,
          error: profileError,
        });

        if (profileError) {
          console.error("Failed to update Supabase profile:", profileError);
          return {
            ok: false,
            message: "პროფილის განახლება ვერ მოხერხდა",
            error: profileError,
          };
        }

        const refreshed = await refreshProfile();
        if (!refreshed?.ok) {
          console.error("Failed to refresh Supabase profile:", refreshed?.error);
          return {
            ok: false,
            message: "პროფილის განახლებული მონაცემების ჩატვირთვა ვერ მოხერხდა",
            error: refreshed?.error,
          };
        }

        const syncedSettings = mergeSettings({
          ...updated,
          companyName: refreshed.user?.companyName || updated.companyName,
        });
        allSettings[user.email] = syncedSettings;

        localStorage.setItem("allSettings", JSON.stringify(allSettings));
        setSettings(syncedSettings);
        return { ok: true };
      } catch (error) {
        console.error("Failed to save settings:", error);
        return {
          ok: false,
          message: "პარამეტრების შენახვა ვერ მოხერხდა",
          error,
        };
      }
    },
    [refreshProfile, settings, user?.email, user?.id]
  );

  useEffect(() => {
    if (!user?.email || !settings) return;

    const allSuppliers = safeParseJSON("allSuppliers", {});

    allSuppliers[user.email] = {
      company: settings.companyName || "",
      address: settings.address || "",
      email: settings.email || user.email,
      phone: settings.phone || "",
      code: settings.code || "",
      bankAccount: settings.bankAccount || settings.bank || "",
      bankName: settings.bankName || "",
      logo: settings.logo || "",
    };

    try {
      localStorage.setItem("allSuppliers", JSON.stringify(allSuppliers));
    } catch (error) {
      console.error("Failed to sync supplier profile:", error);
    }
  }, [settings, user?.email]);

  const value = useMemo(
    () => ({ settings, updateSettings, loading }),
    [settings, updateSettings, loading]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
