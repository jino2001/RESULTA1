import { CheckCircle } from "lucide-react";

const variants = {
  success: "border-success/30 bg-card text-success",
  error: "border-danger/30 bg-card text-danger",
  warning: "border-warning/30 bg-card text-warning",
  info: "border-info/30 bg-card text-info",
};

export default function Toast({ message, type = "success" }) {
  return (
    <div
      className={`
        fixed top-6 left-1/2 -translate-x-1/2 
        z-50 flex items-center gap-3
        px-5 py-3 rounded-xl
        border backdrop-blur-xl
        shadow-lg shadow-black/10 dark:shadow-none
        animate-fade-in
        min-w-[240px] justify-center
        ${variants[type] || variants.info}
      `}
    >
      <CheckCircle size={20} />
      <span className="font-medium">{message}</span>
    </div>
  );
}
