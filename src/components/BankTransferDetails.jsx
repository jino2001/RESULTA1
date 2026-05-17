import { useState } from "react";
import { Check, Clipboard, Landmark, Loader2 } from "lucide-react";
import usePlatformPaymentSettings from "../hooks/usePlatformPaymentSettings";

const DETAIL_ROWS = [
  ["receiver_name", "მიმღები"],
  ["bank_name", "ბანკი"],
  ["bank_code", "ბანკის კოდი"],
  ["account_name", "ანგარიშის დასახელება"],
  ["account_number", "ანგარიშის ნომერი", true],
  ["iban", "IBAN", true],
  ["payment_purpose", "დანიშნულება", true],
  ["payment_instructions", "ინსტრუქცია"],
];

export default function BankTransferDetails({
  compact = false,
  settings: providedSettings,
  loading: providedLoading,
}) {
  const paymentSettings = usePlatformPaymentSettings(providedSettings === undefined);
  const settings = providedSettings === undefined ? paymentSettings.settings : providedSettings;
  const loading = providedLoading === undefined ? paymentSettings.loading : providedLoading;
  const [copiedKey, setCopiedKey] = useState("");

  const copyValue = async (key, value) => {
    if (!value) return;

    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(""), 1500);
    } catch (error) {
      console.error("Failed to copy bank transfer detail", error);
    }
  };

  if (loading) {
    return (
      <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 size={15} className="animate-spin" />
        საბანკო რეკვიზიტები იტვირთება...
      </div>
    );
  }

  if (!settings || settings.bank_transfer_enabled === false) return null;

  const visibleRows = DETAIL_ROWS.filter(([key]) => settings[key]);

  if (visibleRows.length === 0) return null;

  return (
    <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 space-y-4">
      <div className="flex items-center gap-2 text-sm font-bold text-foreground">
        <Landmark size={16} className="text-primary" />
        საბანკო გადარიცხვა
      </div>

      <div className={compact ? "space-y-2" : "grid gap-2 md:grid-cols-2"}>
        {visibleRows.map(([key, label, copyable]) => {
          const value = settings[key];

          return (
            <div
              key={key}
              className="rounded-xl bg-card/80 border border-border px-3 py-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">{label}</p>
                  <p className="text-sm text-foreground font-medium break-words">
                    {value}
                  </p>
                </div>
                {copyable && (
                  <button
                    type="button"
                    onClick={() => copyValue(key, value)}
                    className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:text-foreground hover:bg-card transition"
                    title="კოპირება"
                  >
                    {copiedKey === key ? (
                      <Check size={14} className="text-green-400" />
                    ) : (
                      <Clipboard size={14} />
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
