{
  /* ======================
    APP.JSX (სრული ვერსია ცვლილებით)
====================== */
}
import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import SubscriptionGuard from "./components/SubscriptionGuard";
import AdminGuard from "./components/AdminGuard";
import Login from "./pages/Login";

const ProtectedAppShell = lazy(() => import("./components/ProtectedAppShell"));
const DocumentTemplatesScope = lazy(() => import("./components/DocumentTemplatesScope"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Terms = lazy(() => import("./pages/Terms"));
const Paywall = lazy(() => import("./pages/Paywall"));
const Payment = lazy(() => import("./pages/Payment"));
const PaymentResult = lazy(() => import("./pages/PaymentResult"));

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
const AdminPaymentSettings = lazy(() => import("./pages/admin/AdminPaymentSettings"));
function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
      <div className="h-8 w-8 rounded-full border-2 border-border border-t-primary animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/privacy" element={<PrivacyPolicy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/paywall" element={<Paywall />} />
      <Route path="/payment" element={<Payment />} />
      <Route path="/payment/result" element={<PaymentResult />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <ProtectedAppShell />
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
              <DocumentTemplatesScope>
                <Documents />
              </DocumentTemplatesScope>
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
              <DocumentTemplatesScope>
                <NewInvoice />
              </DocumentTemplatesScope>
            </SubscriptionGuard>
          }
        />
        <Route
          path="invoices/:id"
          element={
            <SubscriptionGuard feature="invoices">
              <DocumentTemplatesScope>
                <InvoiceDetails />
              </DocumentTemplatesScope>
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
              <DocumentTemplatesScope>
                <TemplateManager />
              </DocumentTemplatesScope>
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
        <Route
          path="admin/payment-settings"
          element={
            <AdminGuard>
              <AdminPaymentSettings />
            </AdminGuard>
          }
        />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
      </Routes>
    </Suspense>
  );
}
