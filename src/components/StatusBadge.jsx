// src/components/StatusBadge.jsx

const variants = {
  paid: {
    classes: "bg-success/10 text-success border-success/60",
    label: "გადახდილი",
  },
  unpaid: {
    classes: "bg-warning/10 text-warning border-warning/60",
    label: "გადაუხდელი",
  },
  overdue: {
    classes: "bg-red-500/10 text-red-400 border-red-500/60",
    label: "ვადაგადაცილებული",
  },
  refunded: {
    classes: "bg-blue-500/10 text-blue-400 border-blue-500/60",
    label: "დაბრუნებულია",
  },
  cancelled: {
    classes: "bg-gray-500/10 text-gray-400 border-gray-500/60",
    label: "გაუქმებულია",
  },
  draft: {
    classes: "bg-muted/10 text-muted border-muted/50",
    label: "დრაფტი",
  },
};

export default function StatusBadge({ status = "draft" }) {
  const variant = variants[status] || variants.draft;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium uppercase tracking-wide ${variant.classes}`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {variant.label}
    </span>
  );
}
