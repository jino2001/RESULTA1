{
  /* ======================
    APP.JSX (სრული ვერსია ცვლილებით)
====================== */
}
import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import SubscriptionGuard from "./components/SubscriptionGuard";
import AdminGuard from "./components/AdminGuard";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Paywall from "./pages/Paywall";
import Payment from "./pages/Payment";
import PaymentResult from "./pages/PaymentResult";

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
function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center text-muted-foreground">
      Loading...
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/paywall" element={<Paywall />} />
      <Route path="/payment" element={<Payment />} />
      <Route path="/payment/result" element={<PaymentResult />} />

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
            <SubscriptionGuard feature="sales">
              <Sales />
            </SubscriptionGuard>
          }
        />
        <Route
          path="purchases"
          element={
            <SubscriptionGuard feature="purchases">
              <Purchases />
            </SubscriptionGuard>
          }
        />
        <Route
          path="vendors"
          element={
            <SubscriptionGuard feature="purchases">
              <Vendors />
            </SubscriptionGuard>
          }
        />
        <Route
          path="clients"
          element={
            <SubscriptionGuard feature="clients">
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
            <SubscriptionGuard feature="expenses">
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
            <SubscriptionGuard feature="products">
              <Inventory />
            </SubscriptionGuard>
          }
        />
        <Route
          path="inventory/:id"
          element={
            <SubscriptionGuard feature="products">
              <ProductDetail />
            </SubscriptionGuard>
          }
        />

        <Route
          path="documents"
          element={
            <SubscriptionGuard feature="basicDocuments">
              <Documents />
            </SubscriptionGuard>
          }
        />
        <Route
          path="invoices"
          element={
            <SubscriptionGuard feature="invoices">
              <Invoices />
            </SubscriptionGuard>
          }
        />
        <Route
          path="invoices/new"
          element={
            <SubscriptionGuard feature="invoices">
              <NewInvoice />
            </SubscriptionGuard>
          }
        />
        <Route
          path="invoices/:id"
          element={
            <SubscriptionGuard feature="invoices">
              <InvoiceDetails />
            </SubscriptionGuard>
          }
        />

        <Route
          path="settings"
          element={
            <SubscriptionGuard feature="settings">
              <Settings />
            </SubscriptionGuard>
          }
        />

        <Route
          path="templates"
          element={
            <SubscriptionGuard feature="templateManagement">
              <TemplateManager />
            </SubscriptionGuard>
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
