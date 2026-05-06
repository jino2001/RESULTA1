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
  cancelled: {
    value: "cancelled",
    label: "გაუქმებული",
    incomeLabel: "გაუქმებული",
    tone: "red",
  },
};

export const normalizePaymentStatus = (status) =>
  status === PAYMENT_STATUS.cancelled.value
    ? PAYMENT_STATUS.cancelled.value
    : ["payable", "unpaid", "pending"].includes(status)
      ? PAYMENT_STATUS.payable.value
      : PAYMENT_STATUS.paid.value;

export const getPaymentStatusLabel = (status, type = "expense") => {
  const normalized = normalizePaymentStatus(status);
  const item = PAYMENT_STATUS[normalized] || PAYMENT_STATUS.paid;
  return type === "income" ? item.incomeLabel : item.label;
};

export const getPaymentStatusClassName = (status) =>
  normalizePaymentStatus(status) === PAYMENT_STATUS.paid.value
    ? "bg-green-500/10 text-green-400 border-green-500/20"
    : normalizePaymentStatus(status) === PAYMENT_STATUS.cancelled.value
      ? "bg-red-500/10 text-red-400 border-red-500/20"
      : "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";
