import { Outlet, useLocation } from "react-router-dom";
import { Bell, ChevronDown, Menu } from "lucide-react";
import { useState } from "react";
import Sidebar from "./Sidebar";
import { useAuth } from "../context/AuthContext";

const TITLES = {
  "/dashboard": "Dashboard",
  "/invoices": "ინვოისები",
  "/invoices/new": "ახალი ინვოისი",
  "/documents": "დოკუმენტები",
  "/clients": "კლიენტები",
  "/inventory": "პროდუქტების ბაზა",
  "/sales": "გაყიდვები",
  "/purchases": "შესყიდვები",
  "/vendors": "მომწოდებლები",
  "/employees": "თანამშრომლები",
  "/expenses": "ხარჯები", // ← ახალი
  "/settings": "პარამეტრები",
  "/admin/users": "მომხმარებლების მართვა",
};

export default function Layout() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth();

  if (user === undefined) return null;
  if (!user) return null;

  const title = TITLES[location.pathname] || "Invoice Studio";

  const initials =
    user.name
      ?.split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() ||
    user.email?.[0]?.toUpperCase() ||
    "U";

  return (
    <div className="flex h-screen bg-background text-foreground overflow-x-hidden">
      <Sidebar open={menuOpen} setOpen={setMenuOpen} />

      <div className="flex flex-1 flex-col min-w-0">
        <header
          className="
          sticky top-0 z-30
          flex items-center justify-between
          border-b border-border/80
          bg-card backdrop-blur-glass
          px-4 md:px-6 py-4
          shadow-smooth
        "
        >
          <button
            className="md:hidden p-2 rounded-lg bg-surface border border-border text-muted-foreground hover:bg-card hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={20} />
          </button>

          <div>
            <h1 className="text-xl md:text-2xl font-semibold tracking-tight">
              {title}
            </h1>
            <p className="hidden md:block text-sm text-muted-foreground">
              პრემიუმ დონის Dark SaaS ინვოისების პლატფორმა
            </p>
          </div>

          <div className="flex items-center gap-4">
            <button className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-muted-foreground hover:border-primary/60 hover:text-primary transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
              <Bell size={18} />
              <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-danger shadow-glow" />
            </button>

            <div className="hidden sm:flex items-center gap-3 rounded-full border border-border bg-card px-3 py-1.5 hover:border-primary/60 transition cursor-pointer">
              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-neon-blue to-brand-soft flex items-center justify-center text-xs font-semibold">
                {initials}
              </div>

              <div className="flex flex-col leading-tight">
                <span className="text-sm font-medium">
                  {user.name || user.email}
                </span>
                <span className="text-xs text-muted-foreground">
                  {user.role === "admin" ? "Admin" : "User"}
                </span>
              </div>

              <ChevronDown size={16} className="text-muted-foreground" />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-background/95">
          <div className="w-full px-4 py-6 space-y-6 md:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
