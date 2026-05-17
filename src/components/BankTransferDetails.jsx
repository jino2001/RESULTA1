import { useState } from "react";
import { Check, Copy, Info, Landmark, Loader2 } from "lucide-react";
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

const IMPORTANT_DETAIL_KEYS = new Set([
  "account_number",
  "iban",
  "payment_purpose",
]);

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
      <div className="rounded-2xl border border-purple-200 bg-white p-5 text-slate-600 shadow-sm dark:border-purple-500/30 dark:bg-slate-950/60 dark:text-slate-300 flex items-center justify-center gap-2 text-sm">
        <Loader2 size={15} className="animate-spin" />
        საბანკო რეკვიზიტები იტვირთება...
      </div>
    );
  }

  if (!settings || settings.bank_transfer_enabled === false) return null;

  const visibleRows = DETAIL_ROWS.filter(([key]) => settings[key]);

  if (visibleRows.length === 0) return null;

  return (
    <div className="rounded-2xl border border-purple-200 bg-slate-50 p-5 shadow-sm shadow-purple-950/5 dark:border-purple-500/30 dark:bg-slate-950/60 dark:shadow-black/20 space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-purple-100 pb-3 dark:border-purple-500/20">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-slate-100">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-purple-200 bg-purple-50 text-primary dark:border-purple-500/30 dark:bg-purple-500/10 dark:text-purple-300">
            <Landmark size={17} />
          </span>
          საბანკო გადარიცხვა
        </div>
      </div>

      <div className={compact ? "space-y-3" : "grid gap-3 md:grid-cols-2"}>
        {visibleRows.map(([key, label, copyable]) => {
          const value = settings[key];
          const isImportant = IMPORTANT_DETAIL_KEYS.has(key);

          return (
            <div
              key={key}
              className={`rounded-xl border px-3.5 py-3 shadow-sm transition ${
                isImportant
                  ? "border-purple-200 bg-white ring-1 ring-purple-100 dark:border-purple-500/35 dark:bg-slate-900 dark:ring-purple-500/10"
                  : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {label}
                  </p>
                  <p
                    className={`mt-1 break-words text-sm leading-relaxed text-slate-900 dark:text-slate-100 ${
                      isImportant ? "font-bold" : "font-semibold"
                    }`}
                  >
                    {key === "payment_instructions" && (
                      <Info size={13} className="mr-1.5 inline-block text-primary" />
                    )}
                    {value}
                  </p>
                </div>
                {copyable && (
                  <button
                    type="button"
                    onClick={() => copyValue(key, value)}
                    className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus:outline-none focus:ring-2 focus:ring-primary/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                    title="კოპირება"
                    aria-label={`${label} კოპირება`}
                  >
                    {copiedKey === key ? (
                      <Check size={14} className="text-green-400" />
                    ) : (
                      <Copy size={14} />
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
