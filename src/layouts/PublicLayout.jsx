// src/layouts/PublicLayout.jsx
export default function PublicLayout({ children, wide = false }) {
  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 
      bg-background 
      bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.15),transparent_70%)]"
    >
      <div className={`w-full ${wide ? "max-w-5xl" : "max-w-md"} relative`}>
        {/* Outer glow ring */}
        <div
          className="absolute inset-0 blur-3xl opacity-30 
          bg-[conic-gradient(from_180deg_at_50%_50%,rgba(59,130,246,0.4),transparent_60%)]"
        ></div>

        {/* Glass Card */}
        <div
          className="relative p-8 rounded-2xl 
          bg-gradient-surface  
          backdrop-blur-2xl
          border border-glow/20
          shadow-premium 
          animate-fade-in"
        >
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <div
              className="h-14 w-14 rounded-2xl 
              bg-gradient-to-br from-neon-blue to-brand-soft 
              flex items-center justify-center 
              text-white text-xl font-bold shadow-glow"
            >
              IV
            </div>

            <h1 className="text-xl font-semibold mt-4">Invoice Studio</h1>
            <p className="text-muted text-sm">Premium Dark SaaS UI</p>
          </div>

          {/* Auth Form content */}
          {children}
        </div>
      </div>
    </div>
  );
}
