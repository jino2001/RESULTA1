// src/components/Button.jsx
const base =
  "inline-flex items-center justify-center rounded-xl border text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50";

const variants = {
  primary:
    "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/10 hover:bg-primary-hover hover:border-primary-hover disabled:shadow-none",
  secondary:
    "border-border bg-card text-foreground hover:bg-surface hover:border-border-strong",
  danger:
    "border-danger/30 bg-danger/10 text-danger hover:bg-danger/15 hover:border-danger/50",
  destructive:
    "border-danger bg-danger text-primary-foreground shadow-sm shadow-danger/10 hover:bg-danger/90 disabled:shadow-none",
  ghost:
    "border-transparent bg-transparent text-muted-foreground hover:text-foreground hover:bg-surface",
  outline:
    "border-border bg-transparent text-foreground hover:bg-surface hover:border-border-strong",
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
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
