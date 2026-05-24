import { lazy, Suspense, useState, useMemo } from "react";

import Button from "../../components/Button";
import { normalizePaymentStatus } from "../../utils/paymentStatus";
import {
  calculateDashboardEmployeeMetrics,
  calculateDashboardExpenseMetrics,
  calculateDashboardMetrics,
} from "../../utils/dashboardCalculations";

import { useAuth } from "../../context/AuthContext";
import { useFinancial } from "../../context/FinancialContext";
import { useEmployees } from "../../context/EmployeesContext";
import { useExpenses, EXPENSE_CATEGORIES } from "../../context/ExpensesContext";
import { useInvoices } from "../../context/InvoicesContext";
import { useInventory } from "../../context/InventoryContext";
import { useClients } from "../../context/ClientsContext";
import { useTheme } from "../../context/ThemeContext";
import { canUseFeature } from "../../utils/planFeatures";

import {
  FileSpreadsheet,
  TrendingDown,
  Users,
  Wallet,
  UserCog,
  UserCheck,
  DollarSign,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Repeat,
  Clock,
  Layers,
} from "lucide-react";

const ProductFinanceChart = lazy(() =>
  import("../../components/dashboard/DashboardCharts").then((module) => ({
    default: module.ProductFinanceChart,
  })),
);
const DailyFlowChart = lazy(() =>
  import("../../components/dashboard/DashboardCharts").then((module) => ({
    default: module.DailyFlowChart,
  })),
);

/* ───── UTILS ───────────────────────────────────────────── */
const formatCurrency = (v = 0) =>
  `₾ ${Number(v || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const isInMonth = (date, month) => date?.startsWith(month);

const getPrevMonth = (month) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const calcChange = (curr, prev) => {
  if (!prev || prev === 0) return curr > 0 ? 100 : 0;
  return ((curr - prev) / Math.abs(prev)) * 100;
};

const firstFilled = (...values) =>
  values
    .map((value) => {
      if (typeof value === "string") return value.trim();
      if (value && typeof value === "object") {
        return String(
          value.company ||
            value.name ||
            value.title ||
            value.vendor ||
            value.supplier ||
            value.supplierName ||
            value.counterparty ||
            value.counterpartyName ||
            "",
        ).trim();
      }
      return "";
    })
    .find(Boolean);

const salePartyName = (sale = {}) =>
  firstFilled(
    sale.reportingClientName,
    sale.clientName,
    sale.client_name,
    sale.customerName,
    sale.customer_name,
    sale.client,
    sale.customer,
    sale.buyer,
  ) || "უცნობი";

const expensePartyName = (expense = {}) =>
  firstFilled(
    expense.vendor,
    expense.supplier,
    expense.supplierName,
    expense.supplier_name,
    expense.counterparty,
    expense.counterpartyName,
    expense.counterparty_name,
    expense.rawData,
    expense.raw_data,
  ) || "—";

/* ───── THEME-AWARE CHART COLORS ────────────────────────── */
function useChartColors() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  return {
    text:    isDark ? "#94a3b8" : "#64748b",       // axis labels
    grid:    isDark ? "#ffffff10" : "#e2e8f0",     // gridlines
    tooltipBg:     isDark ? "#161b22" : "#ffffff",
    tooltipBorder: isDark ? "#2a3441" : "#e2e8f0",
    tooltipText:   isDark ? "#f8fafc" : "#0f172a",
    cursor:  isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
  };
}

/* ───── MINI SPARKLINE ──────────────────────────────────── */
function Sparkline({ data, color = "#8b5cf6" }) {
  if (!data || data.length === 0) return null;
  const width = 120;
  const height = 40;
  const values = data.map((item) => Number(item.value || 0));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = values.length === 1 ? width : (index / (values.length - 1)) * width;
      const y = height - ((value - min) / range) * (height - 6) - 3;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-10 w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/* ───── KPI CARD ────────────────────────────────────────── */
function KpiCard({
  title,
  value,
  change,
  color = "green",
  sparkData,
  sparkColor,
  icon: Icon = DollarSign,
  breakdown = [],
}) {
  const isPositive = change >= 0;
  const colorMap = {
    green:  { bg: "bg-green-500/10",  text: "text-green-400",  hex: "#10B981" },
    red:    { bg: "bg-red-500/10",    text: "text-red-400",    hex: "#F43F5E" },
    white:  { bg: "bg-surface",       text: "text-foreground", hex: "#94a3b8" },
    purple: { bg: "bg-primary/10",    text: "text-primary",    hex: "#8B5CF6" },
  };
  const c = colorMap[color];

  return (
    <div className="bg-card border border-border rounded-xl sm:rounded-2xl p-4 sm:p-5 hover:border-border-strong transition-all min-w-0">
      <div className="flex items-start justify-between mb-3">
        <div className={`p-2 rounded-xl ${c.bg}`}>
          <Icon className={c.text} size={16} />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">{title}</p>
      <div className="flex items-end justify-between gap-3">
        <h3 className={`text-xl sm:text-2xl font-black ${c.text} font-mono break-words min-w-0`}>{value}</h3>
        {sparkData && sparkData.length > 1 && (
          <div className="w-20 opacity-60">
            <Sparkline data={sparkData} color={sparkColor || c.hex} />
          </div>
        )}
      </div>
      {breakdown.length > 0 && (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {breakdown.map((item) => (
            <div key={item.label} className="rounded-xl bg-surface/70 border border-border px-3 py-2 min-w-0">
              <p className="text-[10px] text-muted-foreground leading-tight">{item.label}</p>
              <p className={`mt-1 text-xs font-black font-mono break-words ${item.className || "text-foreground"}`}>
                {item.value}
              </p>
            </div>
          ))}
        </div>
      )}
      {change !== undefined && change !== null && !isNaN(change) && (
        <div className={`flex items-center gap-1 mt-2 text-[11px] ${
          isPositive ? "text-green-400" : "text-red-400"
        }`}>
          {isPositive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          <span className="font-bold">
            {isPositive ? "+" : ""}{change.toFixed(1)}%
          </span>
          <span className="text-muted-foreground ml-1">წინა თვესთან შედარებით</span>
        </div>
      )}
    </div>
  );
}

/* ───── COMPONENT ───────────────────────────────────────── */
export default function UserDashboard() {
  const { user } = useAuth();
  const { sales, purchases } = useFinancial();
  const { invoices } = useInvoices();
  const { products } = useInventory();
  const { clients: contextClients = [] } = useClients();
  const { employees, getEmployeeStats } = useEmployees();
  const { expenses, recurring, getExpenseStats } = useExpenses();
  const chartColors = useChartColors();

  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7),
  );
  const [isExporting, setIsExporting] = useState(false);
  const canExportExcel = canUseFeature(user, "excelExport");

  if (!user) return null;

  /* ───── METRICS ───────────────────────────────────────── */
  const legacyMetrics = useMemo(() => {
    const prevMonth = getPrevMonth(selectedMonth);

    const currSales = sales?.filter((s) => isInMonth(s.date, selectedMonth)) || [];
    const prevSales = sales?.filter((s) => isInMonth(s.date, prevMonth)) || [];
    const currPurch = purchases?.filter((p) => isInMonth(p.date, selectedMonth)) || [];
    const currExp = expenses?.filter((e) => isInMonth(e.date, selectedMonth)) || [];
    const prevExp = expenses?.filter((e) => isInMonth(e.date, prevMonth)) || [];
    const isPurchaseExpense = (expense) =>
      (expense.sourceType || expense.source_type) === "purchase" ||
      Boolean(expense.purchaseId || expense.purchase_id);
    const currPurchaseExpenses = currExp.filter(isPurchaseExpense);
    const currOtherExpenses = currExp.filter((expense) => !isPurchaseExpense(expense));

    const productStats = {};
    const clients = {};

    currPurch.forEach((p) => {
      p.items?.forEach((i) => {
        const name = i.item || i.product || "უცნობი";
        if (!productStats[name]) {
          productStats[name] = {
            name, baseCost: 0, extraCost: 0, totalCost: 0,
            totalQty: 0, totalRevenue: 0, totalQtySold: 0,
          };
        }
        const baseCost = Number(i.qty || 0) * Number(i.price || 0);
        productStats[name].baseCost += baseCost;
        productStats[name].totalQty += Number(i.qty || 0);

        if (i.additionalCosts?.length > 0) {
          const extraCost = i.additionalCosts.reduce(
            (sum, c) => sum + Number(c.amount || 0), 0,
          );
          productStats[name].extraCost += extraCost;
        }
        productStats[name].totalCost = productStats[name].baseCost + productStats[name].extraCost;
      });
    });

    currSales.forEach((s) => {
      const cName = s.client || "უცნობი";
      clients[cName] = (clients[cName] || 0) + Number(s.amount || 0);

      s.items?.forEach((i) => {
        const name = i.product || i.item || "უცნობი";
        if (!productStats[name]) {
          productStats[name] = {
            name, baseCost: 0, extraCost: 0, totalCost: 0,
            totalQty: 0, totalRevenue: 0, totalQtySold: 0,
          };
        }
        productStats[name].totalRevenue += Number(i.qty || 0) * Number(i.price || 0);
        productStats[name].totalQtySold += Number(i.qty || 0);
      });
    });

    const allProducts = Object.values(productStats)
      .map((p) => {
        const avg = p.totalQty > 0 ? p.totalCost / p.totalQty : 0;
        const cogs = p.totalQtySold * avg;
        const net = p.totalRevenue - cogs;
        return {
          ...p,
          revenueValue: p.totalRevenue,
          costValue: cogs,
          netProfit: net,
          margin: p.totalRevenue > 0 ? (net / p.totalRevenue) * 100 : 0,
        };
      })
      .filter((p) => p.revenueValue > 0 || p.costValue > 0);

    const sTotal = currSales.reduce((a, b) => a + Number(b.amount || 0), 0);
    const pTotal = currPurch.reduce((a, b) => a + Number(b.amount || 0), 0);
    const eTotal = currExp.reduce((a, b) => a + Number(b.amount || 0), 0);
    const paidSalesTotal = currSales
      .filter((item) => normalizePaymentStatus(item.paymentStatus) === "paid")
      .reduce((a, b) => a + Number(b.amount || 0), 0);
    const receivableSalesTotal = sTotal - paidSalesTotal;
    const paidPurchasesTotal = currPurchaseExpenses
      .filter((item) => normalizePaymentStatus(item.paymentStatus) === "paid")
      .reduce((a, b) => a + Number(b.amount || 0), 0);
    const purchasesExpenseTotal = currPurchaseExpenses.reduce((a, b) => a + Number(b.amount || 0), 0);
    const payablePurchasesTotal = purchasesExpenseTotal - paidPurchasesTotal;
    const paidExpensesTotal = currOtherExpenses
      .filter((item) => normalizePaymentStatus(item.paymentStatus) === "paid")
      .reduce((a, b) => a + Number(b.amount || 0), 0);
    const otherExpensesTotal = currOtherExpenses.reduce((a, b) => a + Number(b.amount || 0), 0);
    const payableExpensesTotal = otherExpensesTotal - paidExpensesTotal;
    const totalExpenses = eTotal;
    const profit = sTotal - totalExpenses;
    const margin = sTotal > 0 ? (profit / sTotal) * 100 : 0;

    const prevSTotal = prevSales.reduce((a, b) => a + Number(b.amount || 0), 0);
    const prevETotal = prevExp.reduce((a, b) => a + Number(b.amount || 0), 0);
    const prevTotalExp = prevETotal;
    const prevProfit = prevSTotal - prevTotalExp;
    const prevMargin = prevSTotal > 0 ? (prevProfit / prevSTotal) * 100 : 0;

    return {
      sTotal, pTotal, eTotal, totalExpenses,
      paidSalesTotal,
      receivableSalesTotal,
      paidPurchasesTotal,
      payablePurchasesTotal,
      paidExpensesTotal,
      payableExpensesTotal,
      payableTotal: payablePurchasesTotal + payableExpensesTotal,
      profit, margin,
      revenueChange: calcChange(sTotal, prevSTotal),
      expensesChange: calcChange(totalExpenses, prevTotalExp),
      profitChange: calcChange(profit, prevProfit),
      marginChange: margin - prevMargin,
      revenueData: allProducts.sort((a, b) => b.revenueValue - a.revenueValue),
      topClients: Object.entries(clients).sort((a, b) => b[1] - a[1]).slice(0, 5),
      filteredSales: currSales,
      filteredPurchases: currPurch,
      filteredExpenses: currExp,
      purchaseExpenseIds: new Set(currPurchaseExpenses.map((expense) => String(expense.purchaseId || expense.purchase_id)).filter(Boolean)),
    };
  }, [selectedMonth, sales, purchases, expenses]);

  const metrics = useMemo(
    () =>
      calculateDashboardMetrics({
        selectedMonth,
        sales,
        invoices,
        expenses,
        purchases,
        products,
        clients: contextClients,
      }),
    [selectedMonth, sales, invoices, expenses, purchases, products, contextClients],
  );

  const sparkData = useMemo(() => {
    const [y, m] = selectedMonth.split("-");
    const days = new Date(y, m, 0).getDate();
    return Array.from({ length: days }, (_, i) => {
      const d = `${selectedMonth}-${String(i + 1).padStart(2, "0")}`;
      const dailySales = metrics.filteredSales
        .filter((s) => s.date === d)
        .reduce((a, b) => a + Number(b.amount || 0), 0);
      const dailyExp = metrics.filteredExpenses
        .filter((e) => e.date === d)
        .reduce((a, b) => a + Number(b.amount || 0), 0);
      return {
        name: i + 1,
        revenue: dailySales,
        expenses: dailyExp,
        profit: dailySales - dailyExp,
      };
    });
  }, [metrics, selectedMonth]);

  const legacyEmployeeMetrics = useMemo(() => {
    const stats = getEmployeeStats();
    const salaryExpenses = expenses.filter(
      (e) => e.category === "salary" && isInMonth(e.date, selectedMonth),
    );
    const paidThisMonth = salaryExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    return {
      ...stats,
      paidThisMonth,
      paymentCount: salaryExpenses.length,
    };
  }, [employees, expenses, selectedMonth, getEmployeeStats]);

  const legacyExpenseMetrics = useMemo(() => {
    const stats = getExpenseStats();
    const thisMonthExpenses = expenses.filter((e) => isInMonth(e.date, selectedMonth));
    const monthTotal = thisMonthExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);

    // ─── კატეგორიების ჯგუფურად ───
    const byCategoryThisMonth = thisMonthExpenses.reduce((acc, e) => {
      const cat = e.category || "other";
      acc[cat] = (acc[cat] || 0) + Number(e.amount || 0);
      return acc;
    }, {});

    // ─── პროდუქტის თვითღირებულება (ერთიანი) ───
    let productCostTotal = 0;
    purchases
      .filter((p) => isInMonth(p.date, selectedMonth))
      .forEach((p) => {
        productCostTotal += Number(p.amount || 0);
      });

    // ─── საშუალო თვიური ხარჯი (ყველა დროის) ───
    // ხარჯი public.expenses-დან; თვითღირებულება ცალკე ანალიტიკაა და ჯამში არ ემატება.
    const allMonthsSet = new Set();
    expenses.forEach((e) => {
      if (e.date) allMonthsSet.add(e.date.slice(0, 7));
    });
    const activeMonthsCount = allMonthsSet.size || 1;

    const totalExpensesAllTime = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const avgMonthlyExpense = totalExpensesAllTime / activeMonthsCount;

    // ─── ჯამური ფიფი percent-ის დასათვლელად ───
    const combinedTotal = monthTotal;

    const categoryLines = Object.entries(byCategoryThisMonth)
      .map(([key, value]) => ({
        key,
        name: EXPENSE_CATEGORIES[key]?.label || key,
        icon: EXPENSE_CATEGORIES[key]?.icon || EXPENSE_CATEGORIES.other.icon,
        value,
        isProductCost: false,
        percent: combinedTotal > 0 ? (value / combinedTotal) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);

    if (false && productCostTotal > 0) {
      categoryLines.push({
        key: "_product_cost",
        name: "პროდუქტის თვითღირებულება",
        icon: null,
        value: productCostTotal,
        isProductCost: true,
        percent: combinedTotal > 0 ? (productCostTotal / combinedTotal) * 100 : 0,
      });
    }

    const in7Days = new Date();
    in7Days.setDate(in7Days.getDate() + 7);
    const dueSoon = recurring
      .filter((r) => {
        if (!r.active || !r.nextDueDate) return false;
        return new Date(r.nextDueDate) <= in7Days;
      })
      .sort((a, b) => new Date(a.nextDueDate) - new Date(b.nextDueDate))
      .slice(0, 5);

    return {
      ...stats,
      monthTotal,
      productCostTotal,
      combinedTotal,
      avgMonthlyExpense,
      activeMonthsCount,
      categoryLines,
      dueSoon,
      thisMonthCount: thisMonthExpenses.length,
    };
  }, [expenses, recurring, purchases, selectedMonth, getExpenseStats]);

  const employeeMetrics = useMemo(
    () => calculateDashboardEmployeeMetrics({ employees, expenses, selectedMonth }),
    [employees, expenses, selectedMonth],
  );

  const expenseMetrics = useMemo(
    () =>
      calculateDashboardExpenseMetrics({
        expenses,
        recurring,
        selectedMonth,
        expenseCategories: EXPENSE_CATEGORIES,
      }),
    [expenses, recurring, selectedMonth],
  );

  const handleExportExcel = async () => {
    const [{ default: ExcelJS }, { saveAs }] = await Promise.all([
      import("exceljs"),
      import("file-saver"),
    ]);
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(`რეპორტი ${selectedMonth}`);
    worksheet.columns = [
      { header: "თარიღი", key: "date", width: 15 },
      { header: "ტიპი", key: "type", width: 12 },
      { header: "კონტრაგენტი", key: "party", width: 25 },
      { header: "პროდუქტი/ხარჯი", key: "item", width: 25 },
      { header: "რაოდენობა", key: "qty", width: 10 },
      { header: "ფასი", key: "unitPrice", width: 15 },
      { header: "ჯამი (₾)", key: "total", width: 15 },
    ];

    const salesRows = metrics.filteredSales.flatMap((sale) =>
      (sale.items || []).map((i) => ({
        date: sale.date, type: "გაყიდვა",
        party: salePartyName(sale),
        item: i.product || i.item || "უცნობი",
        qty: i.qty || 0, unitPrice: i.price || 0,
        total: (i.qty || 0) * (i.price || 0),
      })),
    );

    const purchaseRows = [];
    /*
    const legacyPurchaseRows = metrics.filteredPurchases
      .filter((p) => !metrics.purchaseExpenseIds?.has(String(p.id)))
      .flatMap((p) =>
      (p.items || []).map((i) => ({
        date: p.date, type: "შესყიდვა",
        party: p.vendor || "უცნობი",
        item: i.item || i.product || "უცნობი",
        qty: i.qty || 0, unitPrice: i.price || 0,
        total: (i.qty || 0) * (i.price || 0),
      })),
    );
    */

    const expensesRows = metrics.filteredExpenses.map((e) => ({
      date: e.date, type: "ხარჯი",
      party: expensePartyName(e),
      item: e.description || EXPENSE_CATEGORIES[e.category]?.label || "ხარჯი",
      qty: 1, unitPrice: e.amount || 0,
      total: e.amount || 0,
    }));

    [...salesRows, ...purchaseRows, ...expensesRows].forEach((row) => worksheet.addRow(row));
    worksheet.getColumn("unitPrice").numFmt = "₾#,##0.00";
    worksheet.getColumn("total").numFmt = "₾#,##0.00";

    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(new Blob([buffer]), `Business_Report_${selectedMonth}.xlsx`);
  };

  const handleProfessionalExportExcel = async () => {
    if (!canExportExcel) return;
    if (isExporting) return;

    setIsExporting(true);
    try {
      const { exportDashboardExcel } = await import("../../utils/dashboardExport");
      await exportDashboardExcel({
        selectedMonth,
        metrics,
        employeeMetrics,
        expenseMetrics,
        sparkData,
        expenseCategories: EXPENSE_CATEGORIES,
        user,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const tooltipStyle = {
    backgroundColor: chartColors.tooltipBg,
    border: `1px solid ${chartColors.tooltipBorder}`,
    borderRadius: "12px",
    fontSize: 11,
    color: chartColors.tooltipText,
  };

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* HEADER */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            პრემიუმ დონის SaaS ინვოისების პლატფორმა
          </p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-auto">
            <Calendar
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-primary pointer-events-none"
            />
            <input
              type="month"
              className="w-full sm:w-auto min-w-[10rem] bg-card border border-border pl-9 pr-3 py-2.5 rounded-xl text-sm outline-none cursor-pointer hover:border-primary/40 transition-colors"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />
          </div>
          <Button
            onClick={handleProfessionalExportExcel}
            disabled={isExporting || !canExportExcel}
            className="w-full sm:w-auto justify-center bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2 whitespace-nowrap"
          >
            <FileSpreadsheet size={16} />
            <span className="text-sm">{isExporting ? "მზადდება..." : "ექსპორტი"}</span>
          </Button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="შემოსავალი"
          value={formatCurrency(metrics.sTotal)}
          change={metrics.revenueChange}
          color="green"
          sparkData={sparkData.map((d) => ({ value: d.revenue }))}
          sparkColor="#10B981"
          breakdown={[
            {
              label: "მიღებული",
              value: formatCurrency(metrics.paidSalesTotal),
              className: "text-green-400",
            },
            {
              label: "მისაღები",
              value: formatCurrency(metrics.receivableSalesTotal),
              className: "text-yellow-400",
            },
          ]}
        />
        <KpiCard
          title="ხარჯი (ჯამი)"
          value={formatCurrency(metrics.totalExpenses)}
          change={-metrics.expensesChange}
          color="red"
          sparkData={sparkData.map((d) => ({ value: d.expenses }))}
          sparkColor="#F43F5E"
          breakdown={[
            {
              label: "გადახდილი",
              value: formatCurrency(metrics.paidPurchasesTotal + metrics.paidExpensesTotal),
              className: "text-green-400",
            },
            {
              label: "გადასახდელი",
              value: formatCurrency(metrics.payableTotal),
              className: "text-yellow-400",
            },
          ]}
        />
        <KpiCard
          title="მოგება"
          value={formatCurrency(metrics.profit)}
          change={metrics.profitChange}
          color="white"
          sparkData={sparkData.map((d) => ({ value: d.profit }))}
          sparkColor={chartColors.text}
        />
        <KpiCard
          title="მოგების მარჟა (GPM)"
          value={`${metrics.margin.toFixed(1)}%`}
          change={metrics.marginChange}
          color="purple"
        />
      </div>

      {/* TOP CLIENTS + PRODUCTS CHART */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold">TOP კლიენტები</h3>
            <button className="text-[11px] text-primary hover:opacity-80">
              ყველას ნახვა
            </button>
          </div>
          {metrics.topClients.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-8 text-center">
              ამ თვეში კლიენტი არ არის
            </p>
          ) : (
            <div className="space-y-2">
              {metrics.topClients.map(([name, val], i) => (
                <div
                  key={i}
                  className="flex justify-between items-center p-3 bg-surface rounded-xl hover:bg-card transition border border-border"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-7 w-7 rounded-full bg-primary/20 text-primary flex items-center justify-center shrink-0">
                      <Users size={12} />
                    </div>
                    <span className="text-sm truncate">{name}</span>
                  </div>
                  <span className="text-sm font-mono font-bold text-green-400 shrink-0">
                    {formatCurrency(val)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold">პროდუქტების ფინანსური მაჩვენებლები</h3>
          </div>
          {metrics.revenueData.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-12 text-center">
              პროდუქტების მონაცემი არ არის
            </p>
          ) : (
            <div className="h-[260px]">
              <Suspense fallback={<div className="h-full rounded-xl bg-surface animate-pulse" />}>
                <ProductFinanceChart
                  data={metrics.revenueData}
                  chartColors={chartColors}
                  tooltipStyle={tooltipStyle}
                />
              </Suspense>
              {false && <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.revenueData.slice(0, 6)}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                  <XAxis dataKey="name" fontSize={10} tick={{ fill: chartColors.text }} axisLine={false} tickLine={false} />
                  <YAxis fontSize={10} tick={{ fill: chartColors.text }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: chartColors.cursor }}
                    contentStyle={tooltipStyle}
                    formatter={(value) => formatCurrency(value)}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 10, color: chartColors.text }} />
                  <Bar dataKey="revenueValue" name="მიღება" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="costValue" name="შესყიდვა" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="netProfit" name="მოგება" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>}
            </div>
          )}
        </div>
      </div>

      {/* HR BLOCK */}
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/10 text-primary">
            <UserCog size={18} />
          </div>
          <h2 className="text-lg font-bold tracking-tight">კადრები / HR</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            title="ჯამი თანამშრომლები"
            value={employeeMetrics.total}
            color="purple"
            icon={Users}
          />
          <KpiCard
            title="სამუშაო ხელფასი (ამ თვე)"
            value={formatCurrency(employeeMetrics.paidThisMonth)}
            color="green"
            icon={DollarSign}
          />
          <KpiCard
            title="აქტიური ვაკანსიები"
            value={employeeMetrics.active}
            color="white"
            icon={UserCheck}
          />
          <KpiCard
            title="ყოფილი თანამშრომლები"
            value={employeeMetrics.inactive}
            color="white"
            icon={Users}
          />
        </div>

        {/* Info + Top payouts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-2xl p-5">
            <h3 className="text-sm font-bold mb-4">ხელფასის ფონდი</h3>
            <div className="space-y-4">
              <div>
                <p className="text-[11px] text-muted-foreground uppercase mb-1">თვიური ფონდი</p>
                <p className="text-2xl font-black text-primary font-mono">
                  {formatCurrency(employeeMetrics.monthlySalaryTotal)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground uppercase mb-1">
                  ამ თვეში გადახდილი
                </p>
                <p className="text-xl font-black text-green-400 font-mono">
                  {formatCurrency(employeeMetrics.paidThisMonth)}
                </p>
                <p className="text-[10px] text-muted-foreground mt-1">
                  {employeeMetrics.paymentCount} გადახდა
                </p>
              </div>
              {/* Progress */}
              {employeeMetrics.monthlySalaryTotal > 0 && (
                <div>
                  <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                    <span>პროგრესი</span>
                    <span className="font-mono">
                      {Math.min(100, (employeeMetrics.paidThisMonth / employeeMetrics.monthlySalaryTotal) * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 bg-surface rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{
                        width: `${Math.min(100, (employeeMetrics.paidThisMonth / employeeMetrics.monthlySalaryTotal) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold">TOP გადახდები</h3>
              <button className="text-[11px] text-primary hover:opacity-80">
                ყველას ნახვა
              </button>
            </div>
            {employeeMetrics.paymentCount === 0 ? (
              <p className="text-xs text-muted-foreground italic py-8 text-center">
                ამ თვეში ხელფასი არ გადახდილა
              </p>
            ) : (
              <div className="space-y-2">
                {expenses
                  .filter((e) => e.category === "salary" && isInMonth(e.date, selectedMonth))
                  .sort((a, b) => Number(b.amount) - Number(a.amount))
                  .slice(0, 5)
                  .map((p) => {
                    const emp = employees.find((e) => e.id === p.employeeId);
                    const name = emp
                      ? `${emp.firstName} ${emp.lastName}`
                      : p.description || "ხელფასი";
                    const position = emp?.position || "";
                    return (
                      <div
                        key={p.id}
                        className="flex justify-between items-center p-3 bg-surface rounded-xl hover:bg-card transition border border-border"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-9 w-9 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold shrink-0">
                            {(emp?.firstName?.[0] || "?").toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{name}</p>
                            {position && (
                              <p className="text-[10px] text-muted-foreground truncate">{position}</p>
                            )}
                          </div>
                        </div>
                        <span className="text-sm font-mono font-bold text-green-400 shrink-0">
                          {formatCurrency(p.amount)}
                        </span>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* EXPENSES BLOCK */}
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-orange-500/10 text-orange-400">
            <Wallet size={18} />
          </div>
          <h2 className="text-lg font-bold tracking-tight">ხარჯები</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            title="ამ თვეში"
            value={formatCurrency(expenseMetrics.combinedTotal)}
            color="red"
            icon={Wallet}
          />
          <KpiCard
            title="რეგულარული ფონდი"
            value={formatCurrency(expenseMetrics.recurringMonthlyForecast)}
            color="purple"
            icon={Repeat}
          />
          <KpiCard
            title="Due ≤ 7 დღე"
            value={expenseMetrics.dueSoonCount}
            color={expenseMetrics.dueSoonCount > 0 ? "red" : "white"}
            icon={expenseMetrics.dueSoonCount > 0 ? AlertTriangle : Clock}
          />
          <KpiCard
            title="საშუალო თვიური"
            value={formatCurrency(expenseMetrics.avgMonthlyExpense)}
            color="white"
            icon={TrendingDown}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-card border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold">კატეგორიების სტრუქტურა</h3>
              <span className="text-[10px] text-muted-foreground">
                {expenseMetrics.categoryLines.length} კატეგორია
              </span>
            </div>
            {expenseMetrics.categoryLines.length === 0 ? (
              <p className="text-xs text-muted-foreground italic py-8 text-center">
                ამ თვეში ხარჯი არ დაფიქსირებულა
              </p>
            ) : (
              <div className="space-y-3">
                {expenseMetrics.categoryLines.map((line) => {
                  const Icon = line.icon;
                  return (
                    <div key={line.key}>
                      <div className="flex justify-between text-xs mb-1.5 gap-2">
                        <span className="flex items-center gap-1.5 truncate min-w-0">
                          {line.isProductCost ? (
                            <Layers size={12} className="text-blue-400 shrink-0" />
                          ) : (
                            Icon && <Icon size={12} className="text-muted-foreground shrink-0" />
                          )}
                          <span className="truncate">{line.name}</span>
                          {line.isProductCost && (
                            <span className="ml-1 px-1.5 py-0.5 rounded text-[9px] font-bold border bg-blue-500/10 text-blue-400 border-blue-500/20 shrink-0">
                              თვითღირებულება
                            </span>
                          )}
                        </span>
                        <span className={`font-mono font-bold shrink-0 ${
                          line.isProductCost ? "text-blue-400" : "text-foreground"
                        }`}>
                          {formatCurrency(line.value)}
                        </span>
                      </div>
                      <div className="h-2 bg-surface rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            line.isProductCost ? "bg-blue-400" : "bg-primary"
                          }`}
                          style={{ width: `${line.percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Total summary */}
            {expenseMetrics.categoryLines.length > 0 && (
              <div className="mt-4 pt-3 border-t border-border flex justify-between items-center">
                <span className="text-xs uppercase text-muted-foreground tracking-widest">ჯამი</span>
                <span className="font-mono text-foreground font-black text-base">
                  {formatCurrency(expenseMetrics.combinedTotal)}
                </span>
              </div>
            )}
          </div>

          <div className="bg-card border border-border rounded-2xl p-5">
            <h3 className="text-sm font-bold mb-4">დაბრუნებული ამოცანები</h3>
            {expenseMetrics.dueSoon.length === 0 ? (
              <p className="text-xs text-muted-foreground italic py-8 text-center">
                უახლოეს 7 დღეში ხარჯი არ მოსალოდნელი
              </p>
            ) : (
              <div className="space-y-3">
                {expenseMetrics.dueSoon.map((r) => {
                  const cat = EXPENSE_CATEGORIES[r.category] || EXPENSE_CATEGORIES.other;
                  const Icon = cat.icon;
                  const daysUntil = Math.ceil(
                    (new Date(r.nextDueDate) - new Date()) / (1000 * 60 * 60 * 24),
                  );
                  const pct = Math.min(100, Math.max(0, 100 - daysUntil * 14));
                  return (
                    <div key={r.id}>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="flex items-center gap-1.5 truncate">
                          {Icon && <Icon size={12} className="text-muted-foreground shrink-0" />}
                          <span className="truncate">{r.description}</span>
                        </span>
                        <span className="font-mono text-foreground font-bold shrink-0 ml-2">
                          {formatCurrency(r.amount)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-surface rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-orange-500 to-red-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          {daysUntil <= 0 ? "დღეს!" : `${daysUntil} დღეში`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* DAILY FLOW */}
      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold">ფულადი ნაკადების დინამიკა (დღიური)</h3>
        </div>
        <div className="h-[280px]">
          <Suspense fallback={<div className="h-full rounded-xl bg-surface animate-pulse" />}>
            <DailyFlowChart
              data={sparkData}
              chartColors={chartColors}
              tooltipStyle={tooltipStyle}
            />
          </Suspense>
          {false && <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData}>
              <defs>
                <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="name" fontSize={10} tick={{ fill: chartColors.text }} axisLine={false} tickLine={false} />
              <YAxis fontSize={10} tick={{ fill: chartColors.text }} axisLine={false} tickLine={false} />
              <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value) => formatCurrency(value)}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name="შემოსავალი"
                stroke="#10B981"
                fillOpacity={1}
                fill="url(#gRev)"
              />
              <Area
                type="monotone"
                dataKey="expenses"
                name="ხარჯი"
                stroke="#F43F5E"
                fillOpacity={1}
                fill="url(#gExp)"
              />
            </AreaChart>
          </ResponsiveContainer>}
        </div>
      </div>
    </div>
  );
}
