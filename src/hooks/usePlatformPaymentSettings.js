import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";

const logSupabaseError = (message, error) => {
  console.error(message, {
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
    code: error?.code,
  });
};

export default function usePlatformPaymentSettings(enabled = true) {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    let cancelled = false;

    if (!enabled) {
      setLoading(false);
      return undefined;
    }

    const loadSettings = async () => {
      setLoading(true);

      try {
        const { data, error } = await supabase
          .from("platform_payment_settings")
          .select("*")
          .eq("is_active", true)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) throw error;
        if (!cancelled) {
          setSettings(data || null);
          console.log("Loaded payment settings", data || null);
          console.log("card_payment_enabled", data?.card_payment_enabled);
          console.log("bank_transfer_enabled", data?.bank_transfer_enabled);
        }
      } catch (error) {
        logSupabaseError("Failed to load platform payment settings", error);
        if (!cancelled) setSettings(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadSettings();

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const flags = useMemo(() => {
    const cardPaymentEnabled = settings?.card_payment_enabled === true;
    const bankTransferEnabled = settings?.bank_transfer_enabled === true;
    const flittSandboxEnabled = settings?.flitt_sandbox_enabled === true;

    return {
      cardPaymentEnabled,
      bankTransferEnabled,
      flittSandboxEnabled,
      noPaymentMethods: !cardPaymentEnabled && !bankTransferEnabled,
    };
  }, [settings]);

  useEffect(() => {
    if (loading) return;

    console.log("cardPaymentEnabled normalized", flags.cardPaymentEnabled);
    console.log("bankTransferEnabled normalized", flags.bankTransferEnabled);
  }, [flags.bankTransferEnabled, flags.cardPaymentEnabled, loading]);

  return {
    settings,
    loading,
    ...flags,
  };
}
