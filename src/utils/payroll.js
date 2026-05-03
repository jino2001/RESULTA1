/**
 * Payroll calculation utilities for Georgian salary system.
 *
 * App payroll model:
 *   - დასაქმებულის საპენსიო: 2% — იჭრება ბრუტოდან
 *   - საშემოსავლო: 20% — იჭრება საპენსიოს შემდეგ დარჩენილი ბაზიდან
 *   - დამქირავებლის საპენსიო ავტომატურად აღარ ითვლება.
 *     საჭიროების შემთხვევაში მომხმარებელი მას ხელით დაამატებს ხარჯებში.
 *
 * Example for gross = 1000:
 *   pensionEmployee = 1000 * 2% = 20
 *   incomeTaxBase   = 1000 - 20 = 980
 *   incomeTax       = 980 * 20% = 196
 *   netPay          = 1000 - 20 - 196 = 784
 */

const DEFAULT_TAX_SETTINGS = {
  enabled: true,
  incomeTaxRate: 20,
  pensionEmployeeRate: 2,
};

const parseNumber = (value, fallback = 0) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
};

function round2(number) {
  return Math.round((parseNumber(number) + Number.EPSILON) * 100) / 100;
}

export function getTaxSettings(settingsOrTaxSettings = DEFAULT_TAX_SETTINGS) {
  const raw = settingsOrTaxSettings?.taxSettings
    ? settingsOrTaxSettings.taxSettings
    : settingsOrTaxSettings;

  return {
    enabled: raw?.enabled !== false,
    incomeTaxRate: parseNumber(raw?.incomeTaxRate, 20),
    pensionEmployeeRate:
      raw?.pensionEmployeeEnabled === false
        ? 0
        : parseNumber(raw?.pensionEmployeeRate, 2),
  };
}

export function calculatePayroll(grossAmount, taxSettings = DEFAULT_TAX_SETTINGS) {
  const gross = round2(parseNumber(grossAmount));
  const safeGross = Math.max(gross, 0);
  const cfg = getTaxSettings(taxSettings);

  const base = {
    gross: safeGross,
    pensionEmployee: 0,
    incomeTaxBase: safeGross,
    incomeTax: 0,
    netPay: safeGross,

    // Backward-compatible fields. Employer pension is intentionally disabled.
    pensionEmployer: 0,
    totalCompanyCost: safeGross,

    taxesEnabled: cfg.enabled,
    rates: {
      incomeTax: cfg.enabled ? cfg.incomeTaxRate : 0,
      pensionEmployee: cfg.enabled ? cfg.pensionEmployeeRate : 0,
      pensionEmployer: 0,
    },
  };

  if (safeGross <= 0 || !cfg.enabled) return base;

  const pensionEmployee = round2(safeGross * (cfg.pensionEmployeeRate / 100));
  const incomeTaxBase = round2(safeGross - pensionEmployee);
  const incomeTax = round2(incomeTaxBase * (cfg.incomeTaxRate / 100));
  const netPay = round2(safeGross - pensionEmployee - incomeTax);

  return {
    ...base,
    pensionEmployee,
    incomeTaxBase,
    incomeTax,
    netPay,
  };
}

export function netToGross(netAmount, taxSettings = DEFAULT_TAX_SETTINGS) {
  const net = round2(parseNumber(netAmount));
  const cfg = getTaxSettings(taxSettings);

  if (net <= 0) return 0;
  if (!cfg.enabled) return net;

  const pensionRate = cfg.pensionEmployeeRate / 100;
  const incomeRate = cfg.incomeTaxRate / 100;
  const denominator = (1 - pensionRate) * (1 - incomeRate);

  if (denominator <= 0) return net;

  return round2(net / denominator);
}
