import { normalizePaymentStatus } from "./paymentStatus";

const PAYROLL_CATEGORIES = new Set([
  "salary",
  "net_salary",
  "income_tax",
  "employee_pension",
  "pension",
  "payroll",
  "employee",
]);

export const safeNumber = (value) => {
  const next = Number(value);
  return Number.isFinite(next) ? next : 0;
};

export const isInMonth = (date, month) => {
  if (!date || !month) return false;
  return String(date).slice(0, 7) === month;
};

export const getPrevMonth = (month) => {
  const [year, monthIndex] = String(month || "").split("-").map(Number);
  if (!year || !monthIndex) return "";
  const date = new Date(year, monthIndex - 2, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

export const calcChange = (current, previous) => {
  if (!previous) return current > 0 ? 100 : 0;
  return ((current - previous) / Math.abs(previous)) * 100;
};

const getDate = (item) =>
  item?.date ||
  item?.saleDate ||
  item?.sale_date ||
  item?.expenseDate ||
  item?.expense_date ||
  item?.purchaseDate ||
  item?.purchase_date ||
  item?.createdAt ||
  item?.created_at ||
  "";

const getAmount = (item) =>
  safeNumber(item?.amount ?? item?.totalAmount ?? item?.total_amount ?? item?.total);

const getSourceType = (item) =>
  String(item?.sourceType || item?.source_type || "").toLowerCase();

const isPurchaseExpense = (expense) =>
  getSourceType(expense) === "purchase" || Boolean(expense?.purchaseId || expense?.purchase_id);

const isPayrollExpense = (expense) => {
  const sourceType = getSourceType(expense);
  const category = String(expense?.category || "").toLowerCase();
  return sourceType === "payroll" || sourceType === "employee" || PAYROLL_CATEGORIES.has(category);
};

const isManualExpense = (expense) => {
  const sourceType = getSourceType(expense);
  return !isPurchaseExpense(expense) && !isPayrollExpense(expense) && (!sourceType || sourceType === "manual");
};

const todayLocalYYYYMMDD = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const invoiceDueDate = (invoice) =>
  String(invoice?.dueDate || invoice?.due_date || "").slice(0, 10);

const isOverdueInvoice = (invoice, today = todayLocalYYYYMMDD()) => {
  const status = normalizePaymentStatus(invoice?.status || invoice?.paymentStatus || invoice?.payment_status);
  const dueDate = invoiceDueDate(invoice);
  return status !== "paid" && Boolean(dueDate) && dueDate < today;
};

const saleKey = (sale, index) => {
  const invoiceId = sale?.invoiceId || sale?.invoice_id;
  return invoiceId ? `invoice:${invoiceId}` : `sale:${sale?.id || sale?._id || index}`;
};

const uniqueSalesForReporting = (sales = []) => {
  const seen = new Set();
  return (sales || []).filter((sale, index) => {
    const key = saleKey(sale, index);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const itemQty = (item) => safeNumber(item?.qty ?? item?.quantity ?? item?.stockQuantity ?? item?.stock_quantity);
const itemPrice = (item) => safeNumber(item?.price ?? item?.unitPrice ?? item?.unit_price ?? item?.salePrice ?? item?.sale_price);
const itemCost = (item) =>
  safeNumber(
    item?.purchasePrice ??
    item?.purchase_price ??
    item?.landedUnitCost ??
    item?.landed_unit_cost ??
    item?.costPrice ??
    item?.cost_price ??
    item?.basePrice ??
    item?.base_price ??
    item?.price,
  );

const sumAmount = (items) => (items || []).reduce((sum, item) => sum + getAmount(item), 0);

const firstFilled = (...values) =>
  values.find((value) => typeof value === "string" && value.trim())?.trim();

const buildClientLookup = (clients = []) =>
  (clients || []).reduce((acc, client) => {
    if (!client?.id) return acc;
    acc[String(client.id)] = client;
    return acc;
  }, {});

const getClientDisplayName = (sale, clientsById = {}) => {
  const clientId = sale?.clientId || sale?.client_id;
  const linkedClient = clientId ? clientsById[String(clientId)] : null;
  return (
    firstFilled(
      sale?.client?.company,
      sale?.client?.name,
      sale?.clientName,
      sale?.client_name,
      sale?.client,
      linkedClient?.company,
      linkedClient?.name,
      linkedClient?.full_name,
    ) || (clientId ? `კლიენტი ${String(clientId).slice(0, 8)}` : "უცნობი")
  );
};

const paidAmount = (items) =>
  (items || [])
    .filter((item) => normalizePaymentStatus(item?.paymentStatus || item?.payment_status || item?.status) === "paid")
    .reduce((sum, item) => sum + getAmount(item), 0);

const buildProductAnalytics = (sales, purchases) => {
  const productStats = {};

  (purchases || []).forEach((purchase) => {
    (purchase.items || []).forEach((item) => {
      const name = item.product || item.item || item.name || "უცნობი";
      if (!productStats[name]) {
        productStats[name] = { name, totalCost: 0, totalQty: 0, totalRevenue: 0, totalQtySold: 0 };
      }
      const qty = itemQty(item);
      const cost = itemCost(item);
      const extraCost = (item.additionalCosts || []).reduce((sum, costItem) => sum + safeNumber(costItem.amount), 0);
      productStats[name].totalCost += qty * cost + extraCost;
      productStats[name].totalQty += qty;
    });
  });

  (sales || []).forEach((sale) => {
    (sale.items || []).forEach((item) => {
      const name = item.product || item.item || item.name || "უცნობი";
      if (!productStats[name]) {
        productStats[name] = { name, totalCost: 0, totalQty: 0, totalRevenue: 0, totalQtySold: 0 };
      }
      const qty = itemQty(item);
      productStats[name].totalRevenue += qty * itemPrice(item);
      productStats[name].totalQtySold += qty;
    });
  });

  return Object.values(productStats)
    .map((product) => {
      const averageCost = product.totalQty > 0 ? product.totalCost / product.totalQty : 0;
      const costValue = product.totalQtySold * averageCost;
      const netProfit = product.totalRevenue - costValue;
      return {
        ...product,
        revenueValue: product.totalRevenue,
        costValue,
        netProfit,
        margin: product.totalRevenue > 0 ? (netProfit / product.totalRevenue) * 100 : 0,
      };
    })
    .filter((product) => product.revenueValue > 0 || product.costValue > 0)
    .sort((a, b) => b.revenueValue - a.revenueValue);
};

const calculateInvoiceMetrics = (invoices) => {
  const today = todayLocalYYYYMMDD();
  const paidInvoices = (invoices || []).filter(
    (invoice) => normalizePaymentStatus(invoice.status || invoice.paymentStatus || invoice.payment_status) === "paid",
  );
  const overdueInvoices = (invoices || []).filter((invoice) => isOverdueInvoice(invoice, today));
  return {
    totalInvoices: (invoices || []).length,
    paidInvoices: paidInvoices.length,
    unpaidInvoices: Math.max(0, (invoices || []).length - paidInvoices.length),
    overdueInvoices: overdueInvoices.length,
    overdueAmount: overdueInvoices.reduce((sum, invoice) => sum + getAmount(invoice), 0),
  };
};

const calculateInventoryMetrics = (products) => {
  const productList = products || [];
  return {
    totalProducts: productList.length,
    lowStockProducts: productList.filter((product) => {
      const stock = safeNumber(product.stockQuantity ?? product.stock_quantity ?? product.qty ?? product.quantity);
      const minStock = safeNumber(product.minStock ?? product.min_stock ?? 5);
      return stock > 0 && stock <= minStock;
    }).length,
    outOfStockProducts: productList.filter((product) =>
      safeNumber(product.stockQuantity ?? product.stock_quantity ?? product.qty ?? product.quantity) <= 0
    ).length,
    inventoryValue: productList.reduce((sum, product) => {
      const stock = safeNumber(product.stockQuantity ?? product.stock_quantity ?? product.qty ?? product.quantity);
      const cost = itemCost(product);
      return sum + stock * cost;
    }, 0),
  };
};

export const calculateDashboardMetrics = ({
  selectedMonth,
  sales = [],
  invoices = [],
  expenses = [],
  purchases = [],
  products = [],
  clients = [],
} = {}) => {
  const prevMonth = getPrevMonth(selectedMonth);
  const uniqueSales = uniqueSalesForReporting(sales);
  const currSales = uniqueSales.filter((sale) => isInMonth(getDate(sale), selectedMonth));
  const prevSales = uniqueSales.filter((sale) => isInMonth(getDate(sale), prevMonth));
  const currPurchases = (purchases || []).filter((purchase) => isInMonth(getDate(purchase), selectedMonth));
  const currExpenses = (expenses || []).filter((expense) => isInMonth(getDate(expense), selectedMonth));
  const prevExpenses = (expenses || []).filter((expense) => isInMonth(getDate(expense), prevMonth));

  const currPurchaseExpenses = currExpenses.filter(isPurchaseExpense);
  const currPayrollExpenses = currExpenses.filter(isPayrollExpense);
  const currManualExpenses = currExpenses.filter(isManualExpense);
  const currOtherExpenses = currExpenses.filter((expense) => !isPurchaseExpense(expense));

  const totalSalesAmount = sumAmount(currSales);
  const totalExpensesAmount = sumAmount(currExpenses);
  const totalPurchasesAmount = sumAmount(currPurchases);
  const paidSalesAmount = paidAmount(currSales);
  const unpaidSalesAmount = totalSalesAmount - paidSalesAmount;
  const purchaseExpensesAmount = sumAmount(currPurchaseExpenses);
  const payrollExpensesAmount = sumAmount(currPayrollExpenses);
  const manualExpensesAmount = sumAmount(currManualExpenses);
  const paidPurchaseExpensesAmount = paidAmount(currPurchaseExpenses);
  const paidOtherExpensesAmount = paidAmount(currOtherExpenses);
  const otherExpensesAmount = sumAmount(currOtherExpenses);
  const netProfit = totalSalesAmount - totalExpensesAmount;
  const margin = totalSalesAmount > 0 ? (netProfit / totalSalesAmount) * 100 : 0;
  const prevSalesAmount = sumAmount(prevSales);
  const prevExpensesAmount = sumAmount(prevExpenses);
  const prevProfit = prevSalesAmount - prevExpensesAmount;
  const prevMargin = prevSalesAmount > 0 ? (prevProfit / prevSalesAmount) * 100 : 0;

  const clientsById = buildClientLookup(clients);
  const salesWithReportingParty = currSales.map((sale) => ({
    ...sale,
    reportingClientName: getClientDisplayName(sale, clientsById),
  }));
  const clientTotals = {};
  salesWithReportingParty.forEach((sale) => {
    const clientId = sale.clientId || sale.client_id;
    const clientName = sale.reportingClientName;
    const clientKey = clientId ? `id:${clientId}` : `name:${clientName}`;
    if (!clientTotals[clientKey]) {
      clientTotals[clientKey] = { name: clientName, total: 0 };
    }
    clientTotals[clientKey].total += getAmount(sale);
  });

  const revenueData = buildProductAnalytics(currSales, currPurchases);
  const invoiceMetrics = calculateInvoiceMetrics(invoices);
  const inventoryMetrics = calculateInventoryMetrics(products);
  const cogsAnalyticsTotal = revenueData.reduce((sum, product) => sum + safeNumber(product.costValue), 0);
  const linkedInvoices = (invoices || []).filter((invoice) => Boolean(invoice.saleId || invoice.sale_id));
  const unlinkedInvoices = (invoices || []).filter((invoice) => !invoice.saleId && !invoice.sale_id);

  const metrics = {
    totalSalesAmount,
    paidSalesAmount,
    unpaidSalesAmount,
    totalExpensesAmount,
    manualExpensesAmount,
    purchaseExpensesAmount,
    payrollExpensesAmount,
    netProfit,
    totalPurchasesAmount,
    cogsAnalyticsTotal,
    ...invoiceMetrics,
    ...inventoryMetrics,

    sTotal: totalSalesAmount,
    pTotal: totalPurchasesAmount,
    eTotal: totalExpensesAmount,
    totalExpenses: totalExpensesAmount,
    paidSalesTotal: paidSalesAmount,
    receivableSalesTotal: unpaidSalesAmount,
    paidPurchasesTotal: paidPurchaseExpensesAmount,
    payablePurchasesTotal: purchaseExpensesAmount - paidPurchaseExpensesAmount,
    paidExpensesTotal: paidOtherExpensesAmount,
    payableExpensesTotal: otherExpensesAmount - paidOtherExpensesAmount,
    payableTotal: totalExpensesAmount - paidAmount(currExpenses),
    profit: netProfit,
    margin,
    revenueChange: calcChange(totalSalesAmount, prevSalesAmount),
    expensesChange: calcChange(totalExpensesAmount, prevExpensesAmount),
    profitChange: calcChange(netProfit, prevProfit),
    marginChange: margin - prevMargin,
    revenueData,
    topClients: Object.values(clientTotals)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5)
      .map((client) => [client.name, client.total]),
    filteredSales: salesWithReportingParty,
    filteredPurchases: currPurchases,
    filteredExpenses: currExpenses,
    purchaseExpenseIds: new Set(
      currPurchaseExpenses.map((expense) => String(expense.purchaseId || expense.purchase_id)).filter(Boolean),
    ),
  };

  return metrics;
};

export const calculateDashboardEmployeeMetrics = ({ employees = [], expenses = [], selectedMonth } = {}) => {
  const employeeList = employees || [];
  const payrollExpenses = (expenses || []).filter(
    (expense) => isInMonth(getDate(expense), selectedMonth) && isPayrollExpense(expense),
  );
  const total = employeeList.length;
  const active = employeeList.filter((employee) =>
    ["active", "working"].includes(String(employee.status || "active").toLowerCase())
  ).length;
  const monthlySalaryTotal = employeeList.reduce(
    (sum, employee) => sum + safeNumber(employee.salary ?? employee.monthlySalary ?? employee.monthly_salary),
    0,
  );
  const paidThisMonth = sumAmount(payrollExpenses);

  return {
    total,
    totalEmployees: total,
    active,
    activeEmployees: active,
    inactive: Math.max(0, total - active),
    monthlySalaryTotal,
    payrollPaidAmount: paidThisMonth,
    paidThisMonth,
    paymentCount: payrollExpenses.length,
  };
};

export const calculateDashboardExpenseMetrics = ({
  expenses = [],
  recurring = [],
  selectedMonth,
  expenseCategories = {},
} = {}) => {
  const thisMonthExpenses = (expenses || []).filter((expense) => isInMonth(getDate(expense), selectedMonth));
  const monthTotal = sumAmount(thisMonthExpenses);
  const allMonths = new Set((expenses || []).map((expense) => String(getDate(expense)).slice(0, 7)).filter(Boolean));
  const activeMonthsCount = allMonths.size || 1;
  const totalExpensesAllTime = sumAmount(expenses);
  const avgMonthlyExpense = totalExpensesAllTime / activeMonthsCount;

  const byCategoryThisMonth = thisMonthExpenses.reduce((acc, expense) => {
    const key = expense.category || "other";
    acc[key] = (acc[key] || 0) + getAmount(expense);
    return acc;
  }, {});

  const categoryLines = Object.entries(byCategoryThisMonth)
    .map(([key, value]) => ({
      key,
      name: expenseCategories[key]?.label || key,
      icon: expenseCategories[key]?.icon || expenseCategories.other?.icon || null,
      value,
      isProductCost: false,
      percent: monthTotal > 0 ? (value / monthTotal) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  const activeRecurring = (recurring || []).filter((item) => item.active !== false);
  const recurringMonthlyForecast = activeRecurring.reduce((sum, item) => {
    const amount = getAmount(item);
    const frequency = String(item.frequency || item.period || "monthly").toLowerCase();
    if (frequency === "weekly") return sum + amount * 4;
    if (frequency === "yearly" || frequency === "annual") return sum + amount / 12;
    return sum + amount;
  }, 0);

  const in7Days = new Date();
  in7Days.setDate(in7Days.getDate() + 7);
  const dueSoon = activeRecurring
    .filter((item) => item.nextDueDate && new Date(item.nextDueDate) <= in7Days)
    .sort((a, b) => new Date(a.nextDueDate) - new Date(b.nextDueDate))
    .slice(0, 5);

  return {
    monthTotal,
    combinedTotal: monthTotal,
    productCostTotal: 0,
    avgMonthlyExpense,
    activeMonthsCount,
    categoryLines,
    dueSoon,
    dueSoonCount: dueSoon.length,
    recurringMonthlyForecast,
    thisMonthCount: thisMonthExpenses.length,
  };
};
