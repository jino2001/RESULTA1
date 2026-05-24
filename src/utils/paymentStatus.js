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
    ? "bg-success/10 text-success border-success/30"
    : normalizePaymentStatus(status) === PAYMENT_STATUS.cancelled.value
      ? "bg-danger/10 text-danger border-danger/30"
      : "bg-warning/10 text-warning border-warning/30";
