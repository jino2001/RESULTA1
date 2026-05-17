import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FilePlus2,
  FileText,
  Users,
  Settings,
  LogOut,
  Shield,
  X,
  PackageSearch,
  ArrowUpRight,
  ArrowDownLeft,
  Truck,
  Files,
  UserCog,
  Wallet,
  Landmark,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useInvoices } from "../context/InvoicesContext";
import { useClients } from "../context/ClientsContext";
import { useFinancial } from "../context/FinancialContext";
import { useEmployees } from "../context/EmployeesContext";
import ThemeToggle from "./ThemeToggle";
import { canUseFeature } from "../utils/planFeatures";

export default function Sidebar({ open, setOpen }) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  // ─── Count badges ─────────────────────────────────────
  const { invoices = [] } = useInvoices() || {};
  const { clients = [] } = useClients() || {};
  const { sales = [], purchases = [], inventory = [] } = useFinancial() || {};
  const { employees = [] } = useEmployees() || {};
  const showTemplateManagement =
    Boolean(user) && user?.role !== "admin" && canUseFeature(user, "templateManagement");

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  // ─── Logical groups (workflow order) ──────────────────
  const sections = [
    {
      label: "Overview",
      items: [
        { title: "მთავარი", icon: LayoutDashboard, path: "/dashboard" },
      ],
    },
    {
      label: "გაყიდვები & ინვოისები",
      items: [
        { title: "ახალი ინვოისი", icon: FilePlus2, path: "/invoices/new" },
        { title: "ინვოისები", icon: FileText, path: "/invoices", count: invoices.length },
        { title: "გაყიდვები", icon: ArrowUpRight, path: "/sales", count: sales.length },
        { title: "დოკუმენტები", icon: Files, path: "/documents" },
      ],
    },
    {
      label: "შესყიდვები & ხარჯები",
      items: [
        { title: "შესყიდვები", icon: ArrowDownLeft, path: "/purchases", count: purchases.length },
        { title: "ხარჯები", icon: Wallet, path: "/expenses" },
      ],
    },
    {
      label: "კატალოგი",
      items: [
        { title: "პროდუქტის ბაზა", icon: PackageSearch, path: "/inventory", count: inventory.length },
      ],
    },
    {
      label: "კონტრაგენტები",
      items: [
        { title: "კლიენტები", icon: Users, path: "/clients", count: clients.length },
        { title: "მომწოდებლები", icon: Truck, path: "/vendors" },
        { title: "თანამშრომლები", icon: UserCog, path: "/employees", count: employees.length },
      ],
    },
    {
      label: "სისტემა",
      items: [
        { title: "პარამეტრები", icon: Settings, path: "/settings" },
        ...(showTemplateManagement
          ? [{ title: "შაბლონები", icon: FileText, path: "/templates" }]
          : []),
      ],
    },
  ];

  const adminMenu = [
    { title: "Admin Dashboard", icon: Shield, path: "/admin" },
    { title: "შაბლონები", icon: FileText, path: "/templates" },
    { title: "მომხმარებლები", icon: Users, path: "/admin/users" },
    { title: "საბანკო რეკვიზიტები", icon: Landmark, path: "/admin/payment-settings" },
  ];

  /* ───── NAV ITEM ──────────────────────────────────────── */
  const NavItem = ({ title, icon: Icon, path, count }) => (
    <NavLink
      to={path}
      onClick={() => setOpen(false)}
      end={path === "/dashboard"}
      className={({ isActive }) =>
        `group flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all relative
        ${
          isActive
            ? "bg-primary/10 text-primary"
            : "text-muted-foreground hover:text-foreground hover:bg-surface"
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-r-full" />
          )}
          <Icon size={15} className="shrink-0" />
          <span className="font-medium truncate flex-1">{title}</span>
          {count !== undefined && count > 0 && (
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md font-mono shrink-0 transition-colors ${
                isActive
                  ? "bg-primary/20 text-primary"
                  : "bg-surface text-muted-foreground group-hover:bg-card group-hover:text-foreground"
              }`}
            >
              {count}
            </span>
          )}
        </>
      )}
    </NavLink>
  );

  /* ───── SECTION HEADER ────────────────────────────────── */
  const SectionLabel = ({ children }) => (
    <div className="px-3 pt-4 pb-1.5 text-[10px] text-muted-foreground/70 uppercase tracking-wider font-semibold">
      {children}
    </div>
  );

  /* ───── USER INITIALS ─────────────────────────────────── */
  const userName = user?.name || user?.email || "User";
  const userInitial = (userName[0] || "?").toUpperCase();
  const userRole = user?.role === "admin" ? "Administrator" : "Business User";

  return (
    <>
      {/* MOBILE OVERLAY */}
      {open && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`
          fixed md:static top-0 left-0 h-full w-[260px] z-50
          bg-card
          border-r border-border
          transition-transform duration-300
          flex flex-col
          ${open ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
        `}
      >
        {/* HEADER — Logo */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/image/resulta-logo-192.png"
              alt="RESULTA"
              width="40"
              height="40"
              className="h-10 w-10 rounded-lg object-contain shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-foreground truncate leading-tight">
                RESULTA
              </h1>
              <p className="text-[10px] text-muted-foreground truncate">
                {user?.role === "admin" ? "Admin Console" : "Business Suite"}
              </p>
            </div>
          </div>

          {/* Mobile close */}
          <button
            onClick={() => setOpen(false)}
            className="md:hidden p-1.5 rounded-lg bg-surface border border-border hover:bg-card transition shrink-0"
          >
            <X size={14} className="text-muted-foreground" />
          </button>
        </div>

        {/* NAVIGATION */}
        <nav className="flex-1 px-2 py-2 overflow-y-auto select-none">

          {/* Admin section (top, separated) */}
          {user?.role === "admin" && (
            <>
              <SectionLabel>ადმინისტრაცია</SectionLabel>
              <div className="space-y-0.5">
                {adminMenu.map((item) => (
                  <NavItem key={item.path} {...item} />
                ))}
              </div>
              <div className="my-3 mx-3 border-t border-border" />
            </>
          )}

          {/* User sections */}
          {sections.map((section, idx) => (
            <div key={section.label}>
              <SectionLabel>{section.label}</SectionLabel>
              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <NavItem key={item.path} {...item} />
                ))}
              </div>
              {idx < sections.length - 1 && (
                <div className="my-2 mx-3 border-t border-border/50" />
              )}
            </div>
          ))}
        </nav>

        {/* FOOTER */}
        <div className="border-t border-border">

          {/* Theme toggle */}
          <div className="px-3 pt-3 pb-2">
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface border border-border">
              <span className="text-[11px] text-muted-foreground font-medium">თემა</span>
              <ThemeToggle />
            </div>
          </div>

          {/* User profile + logout */}
          <div className="px-3 pb-3 pt-1 space-y-2">
            <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-surface border border-border">
              <div className="h-8 w-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                {userInitial}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-foreground truncate leading-tight">
                  {userName}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {userRole}
                </p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-danger/10 hover:text-danger transition-all"
            >
              <LogOut size={14} className="shrink-0" />
              <span className="font-medium">გამოსვლა</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
