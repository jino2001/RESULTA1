import { CheckCircle } from "lucide-react";

export default function Toast({ message }) {
  return (
    <div
      className="
        fixed top-6 left-1/2 -translate-x-1/2 
        z-50 flex items-center gap-3
        px-5 py-3 rounded-xl
        bg-card/95 border border-primary/40
        text-primary backdrop-blur-xl
        shadow-lg shadow-primary/10
        animate-fade-in
        min-w-[240px] justify-center
      "
    >
      <CheckCircle size={20} />
      <span className="font-medium">{message}</span>
    </div>
  );
}