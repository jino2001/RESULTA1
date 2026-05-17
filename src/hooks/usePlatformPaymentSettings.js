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
          .limit(1)
          .maybeSingle();

        if (error) throw error;
        if (!cancelled) setSettings(data || null);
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
    const cardPaymentEnabled = settings
      ? settings.card_payment_enabled !== false
      : true;
    const bankTransferEnabled = settings
      ? settings.bank_transfer_enabled !== false
      : false;
    const flittSandboxEnabled = settings
      ? settings.flitt_sandbox_enabled !== false
      : true;

    return {
      cardPaymentEnabled,
      bankTransferEnabled,
      flittSandboxEnabled,
      noPaymentMethods: Boolean(settings) && !cardPaymentEnabled && !bankTransferEnabled,
    };
  }, [settings]);

  return {
    settings,
    loading,
    ...flags,
  };
}
