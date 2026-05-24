// src/layouts/PublicLayout.jsx
export default function PublicLayout({ children, wide = false }) {
  return (
    <div
      className={`min-h-screen flex ${wide ? "items-start py-8 md:py-12" : "items-center"} justify-center px-4 bg-background bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.15),transparent_70%)]`}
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
          shadow-2xl
          animate-fade-in"
        >
          <div className="flex flex-col items-center mb-8">
            <img
              src="/image/resulta-logo-192.png"
              alt="RESULTA"
              width="192"
              height="192"
              fetchPriority="high"
              className="h-16 w-auto max-w-[180px] object-contain"
            />

            <h1 className="text-xl font-semibold mt-4">RESULTA</h1>
            <p className="text-muted-foreground text-sm">Business Suite</p>
          </div>

          {/* Auth Form content */}
          {children}
        </div>
      </div>
    </div>
  );
}
