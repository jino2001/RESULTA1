import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Landmark, Loader2, Save } from "lucide-react";
import Button from "../../components/Button";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabaseClient";
import { logSupabaseError } from "../../utils/subscriptionRequests";

const emptyForm = {
  bank_name: "",
  bank_code: "",
  receiver_name: "",
  account_name: "",
  account_number: "",
  iban: "",
  payment_purpose: "",
  payment_instructions: "",
  is_active: true,
  card_payment_enabled: true,
  bank_transfer_enabled: true,
  flitt_sandbox_enabled: true,
};

const fields = [
  ["receiver_name", "მიმღები"],
  ["bank_name", "ბანკი"],
  ["bank_code", "ბანკის კოდი"],
  ["account_name", "ანგარიშის დასახელება"],
  ["account_number", "ანგარიშის ნომერი"],
  ["iban", "IBAN"],
  ["payment_purpose", "დანიშნულება"],
];

const formatSupabaseError = (error) => ({
  message: error?.message || "",
  details: error?.details || "",
  hint: error?.hint || "",
  code: error?.code || "",
});

export default function AdminPaymentSettings() {
  const { user } = useAuth();
  const [settingId, setSettingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState(null);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    setErrorDetails(null);

    try {
      if (!user?.isAdmin || user?.role !== "admin") {
        setSettingId(null);
        setForm(emptyForm);
        return;
      }

      const { data, error: fetchError } = await supabase
        .from("platform_payment_settings")
        .select("*")
        .order("is_active", { ascending: false })
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (data) {
        setSettingId(data.id);
        setForm({
          bank_name: data.bank_name || "",
          bank_code: data.bank_code || "",
          receiver_name: data.receiver_name || "",
          account_name: data.account_name || "",
          account_number: data.account_number || "",
          iban: data.iban || "",
          payment_purpose: data.payment_purpose || "",
          payment_instructions: data.payment_instructions || "",
          is_active: Boolean(data.is_active),
          card_payment_enabled: data.card_payment_enabled !== false,
          bank_transfer_enabled: data.bank_transfer_enabled !== false,
          flitt_sandbox_enabled: data.flitt_sandbox_enabled !== false,
        });
      } else {
        setSettingId(null);
        setForm(emptyForm);
      }
    } catch (err) {
      logSupabaseError("Failed to load platform payment settings", err);
      setError("საბანკო რეკვიზიტების ჩატვირთვა ვერ მოხერხდა");
      setErrorDetails(formatSupabaseError(err));
      setSettingId(null);
      setForm(emptyForm);
    } finally {
      setLoading(false);
    }
  }, [user?.isAdmin, user?.role]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const saveSettings = async (event) => {
    event.preventDefault();

    if (!user?.isAdmin || user?.role !== "admin") {
      setError("ამ მოქმედებისთვის საჭიროა admin როლი");
      return;
    }

    setSaving(true);
    setError("");
    setErrorDetails(null);
    setSuccessMessage("");

    try {
      const payload = {
        ...form,
        bank_name: form.bank_name || null,
        bank_code: form.bank_code || null,
        receiver_name: form.receiver_name || null,
        account_name: form.account_name || null,
        account_number: form.account_number || null,
        iban: form.iban || null,
        payment_purpose: form.payment_purpose || null,
        payment_instructions: form.payment_instructions || null,
        is_active: Boolean(form.is_active),
        card_payment_enabled: Boolean(form.card_payment_enabled),
        bank_transfer_enabled: Boolean(form.bank_transfer_enabled),
        flitt_sandbox_enabled: Boolean(form.flitt_sandbox_enabled),
      };

      if (settingId) {
        const { error: updateError } = await supabase
          .from("platform_payment_settings")
          .update(payload)
          .eq("id", settingId);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from("platform_payment_settings")
          .insert(payload);

        if (insertError) throw insertError;
      }

      await fetchSettings();
      setSuccessMessage("საბანკო რეკვიზიტები წარმატებით შეინახა");
    } catch (err) {
      logSupabaseError("Failed to save platform payment settings", err);
      setError("საბანკო რეკვიზიტების შენახვა ვერ მოხერხდა");
      setErrorDetails(formatSupabaseError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">საბანკო რეკვიზიტები</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Resulta-ს საბანკო გადარიცხვის დეტალები Paywall/Payment გვერდებისთვის
        </p>
      </div>

      {successMessage && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-2xl p-4 text-sm text-green-300 flex items-center gap-2">
          <CheckCircle2 size={16} />
          {successMessage}
        </div>
      )}

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-sm text-red-300 space-y-2">
          <p>{error}</p>
          {errorDetails && (
            <div className="rounded-xl bg-black/20 border border-red-500/20 p-3 text-xs font-mono text-red-200/90 space-y-1">
              {errorDetails.code && <p>code: {errorDetails.code}</p>}
              {errorDetails.message && <p>message: {errorDetails.message}</p>}
              {errorDetails.details && <p>details: {errorDetails.details}</p>}
              {errorDetails.hint && <p>hint: {errorDetails.hint}</p>}
            </div>
          )}
        </div>
      )}

      <form
        onSubmit={saveSettings}
        className="bg-card border border-border rounded-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border">
          <div className="p-1.5 rounded-lg bg-primary/10">
            <Landmark className="text-primary" size={16} />
          </div>
          <div>
            <h3 className="text-sm font-bold">საბანკო გადარიცხვა</h3>
            <p className="text-[11px] text-muted-foreground">public.platform_payment_settings</p>
          </div>
        </div>

        <div className="p-6 grid gap-4 md:grid-cols-2">
          {fields.map(([field, label]) => (
            <label key={field} className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">{label}</span>
              <input
                type="text"
                value={form[field]}
                onChange={(event) => updateField(field, event.target.value)}
                className="w-full bg-surface border border-border rounded-xl px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary/40"
              />
            </label>
          ))}

          <label className="space-y-1.5 md:col-span-2">
            <span className="text-xs font-medium text-muted-foreground">ინსტრუქცია</span>
            <textarea
              value={form.payment_instructions}
              onChange={(event) => updateField("payment_instructions", event.target.value)}
              rows={4}
              className="w-full bg-surface border border-border rounded-xl px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary/40 resize-none"
            />
          </label>

          <label className="md:col-span-2 inline-flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(event) => updateField("is_active", event.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            აქტიური რეკვიზიტები გამოჩნდეს მომხმარებლებისთვის
          </label>

          <div className="md:col-span-2 grid gap-3 md:grid-cols-3">
            {[
              ["card_payment_enabled", "ბარათით გადახდა"],
              ["bank_transfer_enabled", "საბანკო გადარიცხვა"],
              ["flitt_sandbox_enabled", "Flitt Sandbox რეჟიმი"],
            ].map(([field, label]) => (
              <label
                key={field}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface border border-border px-3 py-2.5 text-sm text-foreground"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={form[field]}
                  onChange={(event) => updateField(field, event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border flex justify-end">
          <Button type="submit" disabled={saving} className="flex items-center gap-2">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            შენახვა
          </Button>
        </div>
      </form>
    </div>
  );
}
