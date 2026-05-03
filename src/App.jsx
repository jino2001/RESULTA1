{
  /* ======================
    APP.JSX (სრული ვერსია ცვლილებით)
====================== */
}
import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import SubscriptionGuard from "./components/SubscriptionGuard";
import AdminGuard from "./components/AdminGuard";

/* USER PAGES */
const UserDashboard = lazy(() => import("./pages/dashboard/UserDashboard"));
const Invoices = lazy(() => import("./pages/Invoices"));
const NewInvoice = lazy(() => import("./pages/NewInvoice"));
const InvoiceDetails = lazy(() => import("./pages/InvoiceDetails"));
const Settings = lazy(() => import("./pages/Settings"));
const Clients = lazy(() => import("./pages/Clients"));
const Documents = lazy(() => import("./pages/Documents"));
const Inventory = lazy(() => import("./pages/Inventory"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const Sales = lazy(() => import("./pages/Sales"));
const Purchases = lazy(() => import("./pages/Purchases"));
const Vendors = lazy(() => import("./pages/Vendors"));
const Employees = lazy(() => import("./pages/Employees"));
const EmployeeDetail = lazy(() => import("./pages/EmployeeDetail"));
const Expenses = lazy(() => import("./pages/Expenses"));
const TemplateManager = lazy(() => import("./pages/TemplateManager"));

/* ADMIN & AUTH */
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Paywall = lazy(() => import("./pages/Paywall"));
function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center text-muted-foreground">
      Loading...
    </div>
  );
}

export default function App() {
  const location = useLocation();

  useEffect(() => {
    console.debug("[route] current route", location.pathname);
  }, [location.pathname]);

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/paywall" element={<Paywall />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />

        <Route
          path="dashboard"
          element={
            <SubscriptionGuard>
              <UserDashboard />
            </SubscriptionGuard>
          }
        />
        <Route
          path="sales"
          element={
            <SubscriptionGuard>
              <Sales />
            </SubscriptionGuard>
          }
        />
        <Route
          path="purchases"
          element={
            <SubscriptionGuard>
              <Purchases />
            </SubscriptionGuard>
          }
        />
        <Route
          path="vendors"
          element={
            <SubscriptionGuard>
              <Vendors />
            </SubscriptionGuard>
          }
        />
        <Route
          path="clients"
          element={
            <SubscriptionGuard>
              <Clients />
            </SubscriptionGuard>
          }
        />

        {/* ======================
            EMPLOYEES
        ====================== */}
        <Route
          path="employees"
          element={
            <SubscriptionGuard>
              <Employees />
            </SubscriptionGuard>
          }
        />
        <Route
          path="employees/:id"
          element={
            <SubscriptionGuard>
              <EmployeeDetail />
            </SubscriptionGuard>
          }
        />

        {/* ======================
            EXPENSES
        ====================== */}
        <Route
          path="expenses"
          element={
            <SubscriptionGuard>
              <Expenses />
            </SubscriptionGuard>
          }
        />

        {/* ======================
            INVENTORY & DETAILS
        ====================== */}
        <Route
          path="inventory"
          element={
            <SubscriptionGuard>
              <Inventory />
            </SubscriptionGuard>
          }
        />
        <Route
          path="inventory/:id"
          element={
            <SubscriptionGuard>
              <ProductDetail />
            </SubscriptionGuard>
          }
        />

        <Route
          path="documents"
          element={
            <SubscriptionGuard>
              <Documents />
            </SubscriptionGuard>
          }
        />
        <Route
          path="invoices"
          element={
            <SubscriptionGuard>
              <Invoices />
            </SubscriptionGuard>
          }
        />
        <Route
          path="invoices/new"
          element={
            <SubscriptionGuard>
              <NewInvoice />
            </SubscriptionGuard>
          }
        />
        <Route
          path="invoices/:id"
          element={
            <SubscriptionGuard>
              <InvoiceDetails />
            </SubscriptionGuard>
          }
        />

        <Route path="settings" element={<Settings />} />

        <Route
          path="templates"
          element={
            <AdminGuard>
              <TemplateManager />
            </AdminGuard>
          }
        />

        {/* ADMIN ROUTES */}
        <Route
          path="admin"
          element={
            <AdminGuard>
              <AdminDashboard />
            </AdminGuard>
          }
        />
        <Route
          path="admin/users"
          element={
            <AdminGuard>
              <AdminUsers />
            </AdminGuard>
          }
        />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
      </Routes>
    </Suspense>
  );
}
