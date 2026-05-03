// src/components/Button.jsx
const base =
  "inline-flex items-center justify-center rounded-xl border text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-primary/40 focus:ring-offset-2 focus:ring-offset-background disabled:opacity-40 disabled:cursor-not-allowed";

const variants = {
  primary:
    "bg-primary border-primary text-primary-foreground hover:bg-primary-hover hover:border-primary-hover",
  secondary:
    "bg-card border-border text-foreground hover:border-primary/60 hover:text-primary",
  danger:
    "bg-danger/10 border-danger/40 text-danger hover:bg-danger/20 hover:border-danger",
  ghost:
    "bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-surface",
  outline:
    "bg-transparent border-border text-foreground hover:bg-surface hover:border-border-strong",
};

const sizes = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4",
  lg: "h-11 px-5 text-base",
};

export default function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}) {
  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}