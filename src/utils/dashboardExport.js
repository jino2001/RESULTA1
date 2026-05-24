import { getPaymentStatusLabel } from "./paymentStatus";

const moneyFormat = '"₾"#,##0.00;[Red]-"₾"#,##0.00';

const safeNumber = (value) => Number(value || 0);

const formatMonthLabel = (month) => {
  if (!month) return "";

  try {
    return new Date(`${month}-01`).toLocaleDateString("ka-GE", {
      year: "numeric",
      month: "long",
    });
  } catch {
    return month;
  }
};

const setWorksheetDefaults = (worksheet) => {
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
  worksheet.properties.defaultRowHeight = 20;
};

const styleHeaderRow = (row) => {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF111827" },
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF334155" } },
      bottom: { style: "thin", color: { argb: "FF334155" } },
      left: { style: "thin", color: { argb: "FF334155" } },
      right: { style: "thin", color: { argb: "FF334155" } },
    };
    cell.alignment = { vertical: "middle", wrapText: true };
  });
};

const styleSheet = (worksheet, moneyColumns = []) => {
  setWorksheetDefaults(worksheet);
  styleHeaderRow(worksheet.getRow(1));

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    row.eachCell((cell) => {
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
      cell.alignment = { vertical: "middle", wrapText: true };
    });
  });

  moneyColumns.forEach((key) => {
    const column = worksheet.getColumn(key);
    column.numFmt = moneyFormat;
    column.alignment = { horizontal: "right" };
  });
};

const addRows = (worksheet, rows) => {
  rows.forEach((row) => worksheet.addRow(row));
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
  ) || "";

const normalizeTransactions = ({ metrics, expenseCategories }) => {
  const salesRows = (metrics.filteredSales || []).flatMap((sale) =>
    (sale.items || []).map((item) => ({
      date: sale.date || "",
      type: "გაყიდვა",
      party: salePartyName(sale),
      item: item.product || item.item || "უცნობი",
      qty: safeNumber(item.qty),
      unitPrice: safeNumber(item.price),
      total: safeNumber(item.qty) * safeNumber(item.price),
      paymentStatus: getPaymentStatusLabel(sale.paymentStatus, "income"),
    }))
  );

  const purchaseRows = [];
  /*
  const legacyPurchaseRows = (metrics.filteredPurchases || [])
    .filter((purchase) => !purchaseExpenseIds.has(String(purchase.id)))
    .flatMap((purchase) =>
    (purchase.items || []).map((item) => ({
      date: purchase.date || "",
      type: "შესყიდვა",
      party: purchase.vendor || "უცნობი",
      item: item.item || item.product || "უცნობი",
      qty: safeNumber(item.qty),
      unitPrice: safeNumber(item.price),
      total: safeNumber(item.qty) * safeNumber(item.price),
      paymentStatus: getPaymentStatusLabel(purchase.paymentStatus),
    }))
  );
  */

  const expensesRows = (metrics.filteredExpenses || []).map((expense) => ({
    date: expense.date || "",
    type: "ხარჯი",
    party: expensePartyName(expense),
    item: expense.description || expenseCategories[expense.category]?.label || "ხარჯი",
    qty: 1,
    unitPrice: safeNumber(expense.amount),
    total: safeNumber(expense.amount),
    paymentStatus: getPaymentStatusLabel(expense.paymentStatus),
  }));

  return [...salesRows, ...purchaseRows, ...expensesRows].sort((a, b) =>
    String(a.date).localeCompare(String(b.date))
  );
};

export const exportDashboardExcel = async ({
  selectedMonth,
  metrics,
  employeeMetrics,
  expenseMetrics,
  sparkData,
  expenseCategories,
  user,
}) => {
  const [{ default: ExcelJS }, { saveAs }] = await Promise.all([
    import("exceljs"),
    import("file-saver"),
  ]);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Resulta";
  workbook.created = new Date();
  workbook.modified = new Date();
  workbook.subject = "Dashboard report";
  workbook.title = `Resulta Dashboard ${selectedMonth}`;
  workbook.company = "Resulta";

  const summary = workbook.addWorksheet("შეჯამება");
  summary.columns = [
    { header: "მაჩვენებელი", key: "metric", width: 34 },
    { header: "მნიშვნელობა", key: "value", width: 20 },
    { header: "ცვლილება", key: "change", width: 16 },
    { header: "შენიშვნა", key: "note", width: 42 },
  ];
  addRows(summary, [
    { metric: "პერიოდი", value: formatMonthLabel(selectedMonth), change: "", note: selectedMonth },
    { metric: "მომხმარებელი", value: user?.name || user?.email || "", change: "", note: user?.email || "" },
    { metric: "შემოსავალი", value: safeNumber(metrics.sTotal), change: `${safeNumber(metrics.revenueChange).toFixed(1)}%`, note: "გაყიდვები არჩეულ თვეში" },
    { metric: "მიღებული თანხა", value: safeNumber(metrics.paidSalesTotal), change: "", note: "გადახდის სტატუსი: მიღებული" },
    { metric: "მისაღები თანხა", value: safeNumber(metrics.receivableSalesTotal), change: "", note: "გადახდის სტატუსი: მისაღები" },
    { metric: "ხარჯი ჯამში", value: safeNumber(metrics.totalExpenses), change: `${safeNumber(metrics.expensesChange).toFixed(1)}%`, note: "public.expenses; შესყიდვები მეორედ არ ემატება" },
    { metric: "გადახდილი შესყიდვები", value: safeNumber(metrics.paidPurchasesTotal), change: "", note: "სტატუსი: გადახდილი" },
    { metric: "გადასახდელი შესყიდვები", value: safeNumber(metrics.payablePurchasesTotal), change: "", note: "სტატუსი: გადასახდელი" },
    { metric: "გადახდილი ხარჯები", value: safeNumber(metrics.paidExpensesTotal), change: "", note: "სტატუსი: გადახდილი" },
    { metric: "გადასახდელი ხარჯები", value: safeNumber(metrics.payableExpensesTotal), change: "", note: "სტატუსი: გადასახდელი" },
    { metric: "გადასახდელი ჯამში", value: safeNumber(metrics.payableTotal), change: "", note: "purchase-linked და სხვა expenses" },
    { metric: "მოგება", value: safeNumber(metrics.profit), change: `${safeNumber(metrics.profitChange).toFixed(1)}%`, note: "შემოსავალი - ხარჯები" },
    { metric: "მოგების მარჟა", value: safeNumber(metrics.margin) / 100, change: `${safeNumber(metrics.marginChange).toFixed(1)}%`, note: "GPM" },
    { metric: "თანამშრომლები", value: safeNumber(employeeMetrics.total), change: "", note: `აქტიური: ${safeNumber(employeeMetrics.active)}` },
    { metric: "ხელფასი გადახდილი", value: safeNumber(employeeMetrics.paidThisMonth), change: "", note: `${safeNumber(employeeMetrics.paymentCount)} გადახდა` },
    { metric: "ხარჯების რაოდენობა", value: safeNumber(expenseMetrics.thisMonthCount), change: "", note: "სხვა ხარჯები არჩეულ თვეში" },
  ]);
  styleSheet(summary, ["value"]);
  summary.getCell("B14").numFmt = "0.0%";

  const daily = workbook.addWorksheet("დღიური მოძრაობა");
  daily.columns = [
    { header: "დღე", key: "day", width: 12 },
    { header: "შემოსავალი", key: "revenue", width: 16 },
    { header: "ხარჯი", key: "expenses", width: 16 },
    { header: "მოგება", key: "profit", width: 16 },
  ];
  addRows(
    daily,
    (sparkData || []).map((item) => ({
      day: item.name,
      revenue: safeNumber(item.revenue),
      expenses: safeNumber(item.expenses),
      profit: safeNumber(item.profit),
    }))
  );
  styleSheet(daily, ["revenue", "expenses", "profit"]);

  const products = workbook.addWorksheet("პროდუქტები");
  products.columns = [
    { header: "პროდუქტი", key: "name", width: 34 },
    { header: "შემოსავალი", key: "revenueValue", width: 16 },
    { header: "თვითღირებულება", key: "costValue", width: 18 },
    { header: "მოგება", key: "netProfit", width: 16 },
    { header: "მარჟა", key: "margin", width: 12 },
    { header: "გაყიდული რაოდენობა", key: "totalQtySold", width: 18 },
  ];
  addRows(
    products,
    (metrics.revenueData || []).map((product) => ({
      name: product.name,
      revenueValue: safeNumber(product.revenueValue),
      costValue: safeNumber(product.costValue),
      netProfit: safeNumber(product.netProfit),
      margin: safeNumber(product.margin) / 100,
      totalQtySold: safeNumber(product.totalQtySold),
    }))
  );
  styleSheet(products, ["revenueValue", "costValue", "netProfit"]);
  products.getColumn("margin").numFmt = "0.0%";

  const clients = workbook.addWorksheet("TOP კლიენტები");
  clients.columns = [
    { header: "კლიენტი", key: "name", width: 38 },
    { header: "შემოსავალი", key: "amount", width: 18 },
  ];
  addRows(
    clients,
    (metrics.topClients || []).map(([name, amount]) => ({
      name,
      amount: safeNumber(amount),
    }))
  );
  styleSheet(clients, ["amount"]);

  const expenseSheet = workbook.addWorksheet("ხარჯები");
  expenseSheet.columns = [
    { header: "კატეგორია", key: "name", width: 34 },
    { header: "თანხა", key: "value", width: 18 },
    { header: "წილი", key: "percent", width: 14 },
  ];
  addRows(
    expenseSheet,
    (expenseMetrics.categoryLines || []).map((line) => ({
      name: line.name,
      value: safeNumber(line.value),
      percent: safeNumber(line.percent) / 100,
    }))
  );
  styleSheet(expenseSheet, ["value"]);
  expenseSheet.getColumn("percent").numFmt = "0.0%";

  const transactions = workbook.addWorksheet("ტრანზაქციები");
  transactions.columns = [
    { header: "თარიღი", key: "date", width: 14 },
    { header: "ტიპი", key: "type", width: 14 },
    { header: "კონტრაგენტი", key: "party", width: 28 },
    { header: "პროდუქტი / ხარჯი", key: "item", width: 34 },
    { header: "რაოდენობა", key: "qty", width: 12 },
    { header: "ერთეულის ფასი", key: "unitPrice", width: 16 },
    { header: "ჯამი", key: "total", width: 16 },
    { header: "სტატუსი", key: "paymentStatus", width: 16 },
  ];
  addRows(transactions, normalizeTransactions({ metrics, expenseCategories }));
  styleSheet(transactions, ["unitPrice", "total"]);
  transactions.autoFilter = {
    from: "A1",
    to: `H${Math.max(1, transactions.rowCount)}`,
  };

  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `Resulta_Dashboard_${selectedMonth}.xlsx`
  );
};
