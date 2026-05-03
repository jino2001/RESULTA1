export const PAYMENT_STATUS = {
  paid: {
    value: "paid",
    label: "გადახდილი",
    incomeLabel: "მიღებული",
    tone: "green",
  },
  payable: {
    value: "payable",
    label: "გადასახდელი",
    incomeLabel: "მისაღები",
    tone: "yellow",
  },
};

export const normalizePaymentStatus = (status) =>
  status === PAYMENT_STATUS.payable.value ? PAYMENT_STATUS.payable.value : PAYMENT_STATUS.paid.value;

export const getPaymentStatusLabel = (status, type = "expense") => {
  const normalized = normalizePaymentStatus(status);
  const item = PAYMENT_STATUS[normalized];
  return type === "income" ? item.incomeLabel : item.label;
};

export const getPaymentStatusClassName = (status) =>
  normalizePaymentStatus(status) === PAYMENT_STATUS.paid.value
    ? "bg-green-500/10 text-green-400 border-green-500/20"
    : "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";
