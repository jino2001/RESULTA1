// src/components/Card.jsx
export default function Card({
  title,
  description,
  children,
  className = "",
  onClick,
  ...rest
}) {
  const clickable = typeof onClick === "function";

  return (
    <section
      className={`rounded-2xl border border-border bg-card shadow-sm shadow-black/5 backdrop-blur-glass transition-colors dark:shadow-none ${
        clickable ? "cursor-pointer hover:border-primary/50 hover:bg-surface/70" : ""
      } ${className}`}
      onClick={onClick}
      {...rest}
    >
      {(title || description) && (
        <header className="border-b border-border px-4 py-3 md:px-5 md:py-4">
          {title && (
            <h2 className="text-sm md:text-base font-semibold tracking-tight text-foreground">
              {title}
            </h2>
          )}
          {description && (
            <p className="mt-1 text-xs md:text-sm text-muted-foreground">{description}</p>
          )}
        </header>
      )}
      <div className="px-4 py-4 md:px-5 md:py-5">{children}</div>
    </section>
  );
}
