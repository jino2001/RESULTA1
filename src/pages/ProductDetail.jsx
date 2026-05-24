import { useMemo, useCallback, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Package,
  History,
  TrendingUp,
  AlertCircle,
  Info,
  Loader2,
  Edit3,
  Tag,
  Barcode,
  Ruler,
  Building2,
  FileText,
  Clock,
  Eye,
  Sparkles,
  Boxes,
  Activity,
  Percent,
  Trash2,
  ChevronRight,
  ShoppingCart,
  ShoppingBag,
  ArrowUpRight,
  ArrowDownLeft,
  DollarSign,
  PlusCircle,
  LineChart,
  RefreshCw,
} from "lucide-react";
import { useFinancial } from "../context/FinancialContext";
import { useInventory } from "../context/InventoryContext";
import Button from "../components/Button";

/* â”€â”€â”€â”€â”€ UTILS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const parseNumber = (value, fallback = 0) => {
  const num = typeof value === "number" ? value : parseFloat(value);
  return isNaN(num) ? fallback : num;
};

const formatCurrency = (v = 0) =>
  `â‚¾ ${Number(v || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (dateString) => {
  if (!dateString) return "â€”";
  try {
    return new Date(dateString).toLocaleDateString("ka-GE", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return String(dateString);
  }
};

/* â”€â”€â”€â”€â”€ KPI CARD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function KpiCard({ title, value, subtitle, icon: Icon, color = "purple", change }) {
  const colorMap = {
    green:  { bg: "bg-green-500/10",  text: "text-green-400" },
    red:    { bg: "bg-red-500/10",    text: "text-red-400" },
    white:  { bg: "bg-surface",       text: "text-foreground" },
    purple: { bg: "bg-primary/10", text: "text-primary" },
    orange: { bg: "bg-orange-500/10", text: "text-orange-400" },
    blue:   { bg: "bg-blue-500/10",   text: "text-blue-400" },
  };
  const c = colorMap[color];

  return (
    <div className="bg-card border border-border rounded-2xl p-5 hover:border-border transition-all">
      <div className="flex items-start justify-between mb-3">
        <div className={`p-2 rounded-xl ${c.bg}`}>
          <Icon className={c.text} size={16} />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">{title}</p>
      <h3 className={`text-2xl font-black ${c.text} font-mono`}>{value}</h3>
      {subtitle && (
        <p className={`text-[10px] mt-1 ${
          change !== undefined
            ? change >= 0 ? "text-green-400" : "text-red-400"
            : "text-muted-foreground"
        }`}>
          {subtitle}
        </p>
      )}
    </div>
  );
}

/* â”€â”€â”€â”€â”€ INFO ROW â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function InfoRow({ label, value, icon: Icon, mono = false, children }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1">
        {Icon && <Icon size={11} className="text-muted-foreground/60" />}
        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
      </div>
      {children ? children : (
        <p className={`text-sm text-foreground ${mono ? "font-mono" : ""}`}>
          {value || "â€”"}
        </p>
      )}
    </div>
  );
}

/* â”€â”€â”€â”€â”€ MAIN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    sales = [],
    purchases = [],
    stockMovements = [],
    getMovementsForProduct,
    reconcileProductStockFromMovements,
  } = useFinancial();
  const {
    products = [],
    loading,
    refresh,
    getProductById,
    deleteProduct,
  } = useInventory();

  const inventory = products || [];

  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [stockRepairing, setStockRepairing] = useState(false);
  const [stockRepairError, setStockRepairError] = useState("");

  const product = useMemo(() => {
    const productId = String(id);
    if (getProductById) {
      return getProductById(productId) || getProductById(Number(id)) || null;
    }
    return inventory.find((p) => String(p.id) === productId) || null;
  }, [id, inventory, getProductById]);

  const purchaseDerivedCost = useMemo(() => {
    if (!product?.id) return null;

    const productId = String(product.id);
    const totals = (purchases || [])
      .filter((purchase) => (purchase.status || purchase.paymentStatus || "paid") !== "cancelled")
      .reduce((acc, purchase) => {
        (purchase.items || []).forEach((item) => {
          const itemProductId = item.productId || item.product_id;
          if (String(itemProductId || "") !== productId) return;

          const qty = parseNumber(item.qty ?? item.quantity, 0);
          if (qty <= 0) return;

          const landedUnitCost = parseNumber(
            item.landedUnitCost ?? item.landed_unit_cost ?? item.costPrice ?? item.unitCost ?? item.unit_cost ?? item.price,
            0,
          );
          const savedTotal = Number.parseFloat(item.total ?? item.totalAmount ?? item.total_amount);
          acc.qty += qty;
          acc.amount += Number.isFinite(savedTotal) && savedTotal > 0 ? savedTotal : qty * landedUnitCost;
        });
        return acc;
      }, { qty: 0, amount: 0 });

    if (totals.qty <= 0) return null;
    return {
      qty: totals.qty,
      amount: totals.amount,
      unitCost: totals.amount / totals.qty,
    };
  }, [product?.id, purchases]);

  const priceData = useMemo(() => {
    if (!product) return null;
    const basePrice = parseNumber(product.basePrice ?? product.purchasePrice ?? product.price, 0);
    const costPrice = parseNumber(purchaseDerivedCost?.unitCost ?? product.costPrice ?? basePrice, 0);
    const hasAdditionalCosts = !!product.hasAdditionalCosts || (costPrice > basePrice && basePrice > 0);
    return {
      basePrice,
      costPrice,
      hasAdditionalCosts,
      costDifference: costPrice - basePrice,
    };
  }, [product?.basePrice, product?.purchasePrice, product?.price, product?.costPrice, product?.hasAdditionalCosts, purchaseDerivedCost]);

  const productTransactions = useMemo(() => {
    if (!product?.id && !product?.name) return { sales: [], purchases: [] };

    const productName = product.name;
    const productId = String(product.id || "");
    const defaultCostPrice = priceData?.costPrice || 0;

    const filteredSales = sales
      .filter((s) => Array.isArray(s.items) && s.items.some((it) =>
        String(it?.productId || it?.product_id || "") === productId ||
        it?.product === productName ||
        it?.description === productName ||
        it?.item === productName
      ))
      .map((s) => {
        const foundItem = s.items?.find((it) =>
          String(it?.productId || it?.product_id || "") === productId ||
          it?.product === productName ||
          it?.description === productName ||
          it?.item === productName
        );
        const qty = parseNumber(foundItem?.qty ?? foundItem?.quantity, 0);
        const price = parseNumber(
          foundItem?.price ?? foundItem?.unitPrice ?? foundItem?.unit_price ?? foundItem?.salePrice ?? foundItem?.sale_price,
          0,
        );
        return {
          ...s,
          type: "sale",
          qty,
          price,
          amount: qty * price,
          costPriceAtSale: parseNumber(
            foundItem?.costPriceAtSale ?? foundItem?.cost_price_at_sale ?? foundItem?.landedUnitCost ?? foundItem?.landed_unit_cost,
            0,
          ),
          counterparty: s.client || s.customer || "áƒ£áƒªáƒœáƒáƒ‘áƒ˜",
        };
      });

    const filteredPurchases = purchases
      .filter((p) => Array.isArray(p.items) && p.items.some((it) =>
        String(it?.productId || it?.product_id || "") === productId ||
        it?.item === productName ||
        it?.product === productName ||
        it?.description === productName
      ))
      .map((p) => {
        const foundItem = p.items?.find((it) =>
          String(it?.productId || it?.product_id || "") === productId ||
          it?.item === productName ||
          it?.product === productName ||
          it?.description === productName
        );
        const qty = parseNumber(foundItem?.qty ?? foundItem?.quantity, 0);
        const price = parseNumber(foundItem?.price ?? foundItem?.unitCost ?? foundItem?.unit_cost, 0);
        const costPrice = parseNumber(
          foundItem?.costPrice ?? foundItem?.landedUnitCost ?? foundItem?.landed_unit_cost ?? defaultCostPrice,
          0,
        );
        const baseAmount = qty * price;

        const savedTotal = parseNumber(foundItem?.additionalCostsTotal, 0);
        const fromArray = (foundItem?.additionalCosts || [])
          .reduce((s, c) => s + parseNumber(c?.amount, 0), 0);
        const fromCostPrice = costPrice > price ? (costPrice - price) * qty : 0;
        const additionalCostsTotal = savedTotal || fromArray || fromCostPrice;

        return {
          ...p,
          type: "purchase",
          qty,
          price,
          costPrice,
          additionalCostsTotal,
          baseAmount,
          amount: qty * costPrice,
          counterparty: p.vendor || p.supplier || "áƒ£áƒªáƒœáƒáƒ‘áƒ˜",
        };
      });

    return { sales: filteredSales, purchases: filteredPurchases };
  }, [product?.id, product?.name, priceData?.costPrice, sales, purchases]);

  const productAdjustments = useMemo(() => {
    return [];
  }, []);

  const stockAudit = useMemo(() => {
    if (!product?.id) return null;
    const movements = getMovementsForProduct
      ? getMovementsForProduct(product.id)
      : stockMovements.filter((m) => String(m.productId || m.product_id) === String(product.id));

    const transactionStock =
      productTransactions.purchases.reduce((sum, purchase) => sum + parseNumber(purchase.qty, 0), 0) -
      productTransactions.sales.reduce((sum, sale) => sum + parseNumber(sale.qty, 0), 0);

    const movementStock = movements.reduce(
      (sum, movement) => sum + parseNumber(movement.qty ?? movement.quantity, 0),
      0,
    );
    const storedStock = parseNumber(product.qty ?? product.stockQuantity ?? product.stock_quantity, 0);
    const expectedStock = transactionStock || movementStock;

    return {
      movementStock,
      transactionStock,
      expectedStock,
      storedStock,
      mismatch: expectedStock !== storedStock,
    };
  }, [product?.id, product?.qty, product?.stockQuantity, product?.stock_quantity, productTransactions.purchases, productTransactions.sales, stockMovements, getMovementsForProduct]);

  const combinedHistory = useMemo(() => {
    return [
      ...productTransactions.sales,
      ...productTransactions.purchases,
      ...productAdjustments,
    ].sort(
      (a, b) =>
        new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0)
    );
  }, [productTransactions.sales, productTransactions.purchases, productAdjustments]);

  const analytics = useMemo(() => {
    if (!product || !priceData) return null;

    const { sales: txSales, purchases: txPurchases } = productTransactions;

    const totalSalesQty = txSales.reduce((acc, s) => acc + (s.qty || 0), 0);
    const totalPurchasesQty = txPurchases.reduce((acc, p) => acc + (p.qty || 0), 0);
    const totalSalesAmount = txSales.reduce((acc, s) => acc + (s.amount || 0), 0);

    const totalBasePurchaseAmount = txPurchases.reduce((acc, p) => acc + (p.baseAmount || 0), 0);
    const totalAdditionalCosts = txPurchases.reduce((acc, p) => acc + (p.additionalCostsTotal || 0), 0);
    const totalGrossCost = totalBasePurchaseAmount + totalAdditionalCosts;

    const adjustmentsIn = productAdjustments
      .filter((a) => a.type === "adjustment" && a.qtySigned > 0)
      .reduce((s, a) => s + a.qty * a.costPrice, 0);
    const adjustmentsInQty = productAdjustments
      .filter((a) => a.type === "adjustment" && a.qtySigned > 0)
      .reduce((s, a) => s + a.qty, 0);
    const adjustmentsOutQty = productAdjustments
      .filter((a) => a.type === "adjustment" && a.qtySigned < 0)
      .reduce((s, a) => s + a.qty, 0);

    const storedQty = parseNumber(product.qty ?? product.stockQuantity ?? product.stock_quantity, 0);
    const remainingQty = stockAudit?.mismatch ? stockAudit.expectedStock : storedQty;
    const remainingInventoryValue = remainingQty * priceData.costPrice;

    const avgSalePrice = totalSalesQty > 0 ? totalSalesAmount / totalSalesQty : 0;

    const displayCostPrice = priceData.costPrice;
    const soldItemsCost = totalSalesQty * displayCostPrice;
    const profitPerUnit = avgSalePrice - displayCostPrice;
    const profit = totalSalesAmount - soldItemsCost;
    const profitMargin = totalSalesAmount > 0 ? (profit / totalSalesAmount) * 100 : 0;
    const margin = avgSalePrice > 0 ? ((avgSalePrice - displayCostPrice) / avgSalePrice) * 100 : 0;

    return {
      totalSalesQty,
      totalPurchasesQty,
      totalSalesAmount,
      totalBasePurchaseAmount,
      totalAdditionalCosts,
      totalGrossCost,
      soldItemsCost,
      remainingInventoryValue,
      profit,
      profitMargin,
      avgSalePrice,
      displayCostPrice,
      margin,
      profitPerUnit,
      remainingQty,
      adjustmentsIn,
      adjustmentsInQty,
      adjustmentsOutQty,
      hasAdjustments: productAdjustments.length > 0,
    };
  }, [
    product?.qty,
    priceData?.costPrice,
    productTransactions.sales,
    productTransactions.purchases,
    productAdjustments,
    stockAudit,
  ]);

  const stockStatus = useMemo(() => {
    if (!product) return null;
    const qty = parseNumber(analytics?.remainingQty ?? product.qty, 0);
    const isService = product.unit === "áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ";
    const threshold = isService ? 0 : (product.lowStockThreshold || 5);

    if (isService) return {
      label: "áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ",
      pillBg: "bg-primary/10",
      pillText: "text-primary",
      barColor: "bg-primary",
      percent: 100,
    };
    if (qty === 0) return {
      label: "áƒáƒ›áƒáƒ¬áƒ£áƒ áƒ£áƒšáƒ˜",
      pillBg: "bg-red-500/10",
      pillText: "text-red-400",
      barColor: "bg-red-500",
      percent: 0,
    };
    if (qty < threshold) return {
      label: "áƒ›áƒªáƒ˜áƒ áƒ” áƒ›áƒáƒ áƒáƒ’áƒ˜",
      pillBg: "bg-orange-500/10",
      pillText: "text-orange-400",
      barColor: "bg-orange-500",
      percent: Math.min(100, (qty / (threshold * 2)) * 100),
    };
    return {
      label: "áƒ›áƒáƒ áƒáƒ’áƒ˜ áƒœáƒáƒ áƒ›áƒáƒ¨áƒ˜áƒ",
      pillBg: "bg-green-500/10",
      pillText: "text-green-400",
      barColor: "bg-green-500",
      percent: Math.min(100, 50 + (qty / (threshold * 4)) * 50),
    };
  }, [analytics?.remainingQty, product?.qty, product?.unit, product?.lowStockThreshold]);

  const handleBack = useCallback(() => navigate("/inventory"), [navigate]);
  const handleRepairStock = useCallback(async () => {
    if (!product?.id || !reconcileProductStockFromMovements) return;

    setStockRepairing(true);
    setStockRepairError("");
    try {
      await reconcileProductStockFromMovements(product.id);
      await refresh?.();
    } catch (err) {
      console.error("Failed to repair product stock:", err);
      setStockRepairError(err?.message || "áƒ›áƒáƒ áƒáƒ’áƒ˜áƒ¡ áƒ’áƒáƒ¡áƒ¬áƒáƒ áƒ”áƒ‘áƒ áƒ•áƒ”áƒ  áƒ›áƒáƒ®áƒ”áƒ áƒ®áƒ“áƒ");
    } finally {
      setStockRepairing(false);
    }
  }, [product?.id, reconcileProductStockFromMovements, refresh]);

  const handleEdit = useCallback(
    () => navigate("/inventory", { state: { editProduct: product } }),
    [navigate, product]
  );

  const confirmDelete = useCallback(async () => {
    if (!product) return;
    try {
      await deleteProduct(product.id);
      setDeleteConfirm(false);
      navigate("/inventory");
    } catch (err) {
      console.error("Failed to delete product:", err);
    }
  }, [product, deleteProduct, navigate]);

  /* â”€â”€â”€â”€â”€ LOADING / ERROR â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  if (loading && !inventory.length) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-2xl mx-auto space-y-6 text-foreground">
        <Button
          onClick={handleBack}
          className="bg-card border border-border hover:bg-border text-foreground flex items-center gap-2"
        >
          <ArrowLeft size={16} /> áƒ£áƒ™áƒáƒœ
        </Button>
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-8 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-foreground mb-2">áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜ áƒáƒ  áƒ›áƒáƒ˜áƒ«áƒ”áƒ‘áƒœáƒ</h2>
          <p className="text-muted-foreground">áƒ¨áƒ”áƒ¡áƒáƒ«áƒšáƒáƒ áƒ¬áƒáƒ˜áƒ¨áƒáƒšáƒ áƒáƒœ ID áƒáƒ áƒáƒ¡áƒ¬áƒáƒ áƒ˜áƒ.</p>
          <div className="flex justify-center gap-3 mt-4">
            <Button
              onClick={refresh}
              className="bg-surface border border-border hover:bg-border text-muted-foreground"
            >
              áƒ’áƒáƒœáƒáƒ®áƒšáƒ”áƒ‘áƒ
            </Button>
            <Button
              onClick={() => navigate("/inventory")}
              className="bg-primary hover:bg-primary-hover text-primary-foreground"
            >
              áƒ›áƒáƒ áƒáƒ’áƒ–áƒ” áƒ’áƒáƒ“áƒáƒ¡áƒ•áƒšáƒ
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!analytics || !priceData) {
    return <div className="p-6 text-center text-muted-foreground">áƒ›áƒáƒœáƒáƒªáƒ”áƒ›áƒ”áƒ‘áƒ˜áƒ¡ áƒ“áƒáƒ›áƒ£áƒ¨áƒáƒ•áƒ”áƒ‘áƒ...</div>;
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* BREADCRUMB */}
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <button
          onClick={() => navigate("/inventory")}
          className="hover:text-foreground transition"
        >
          áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ”áƒ‘áƒ˜
        </button>
        <ChevronRight size={14} className="text-muted-foreground/50" />
        <span className="text-foreground">{product.name}</span>
      </nav>

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜áƒ¡ áƒ“áƒ”áƒ¢áƒáƒšáƒ”áƒ‘áƒ˜</h1>
          <p className="text-sm text-muted-foreground mt-1">
            áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜áƒ¡ áƒ›áƒáƒ áƒáƒ’áƒ˜, áƒ¤áƒáƒ¡áƒ”áƒ‘áƒ˜ áƒ“áƒ áƒ›áƒáƒ«áƒ áƒáƒáƒ‘áƒ”áƒ‘áƒ˜ áƒ”áƒ áƒ— áƒ¡áƒ˜áƒ•áƒ áƒªáƒ”áƒ¨áƒ˜
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            onClick={handleBack}
            className="bg-card border border-border hover:bg-border text-foreground flex items-center gap-2"
          >
            <ArrowLeft size={14} /> áƒ£áƒ™áƒáƒœ áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ”áƒ‘áƒ–áƒ”
          </Button>
          <Button
            onClick={handleEdit}
            className="bg-card border border-border hover:bg-border text-foreground flex items-center gap-2"
          >
            <Edit3 size={14} /> áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ
          </Button>
          <Button
            onClick={() => setDeleteConfirm(true)}
            className="bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 text-red-400 flex items-center gap-2"
          >
            <Trash2 size={14} /> áƒ¬áƒáƒ¨áƒšáƒ
          </Button>
        </div>
      </div>

      {/* KPI CARDS (4) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="áƒ›áƒ˜áƒ›áƒ“áƒ˜áƒœáƒáƒ áƒ” áƒœáƒáƒ¨áƒ—áƒ˜"
          value={`${analytics.remainingQty} ${product.unit !== "áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ" ? product.unit : ""}`}
          icon={Boxes}
          color="blue"
          subtitle={`áƒ¦áƒ˜áƒ áƒ”áƒ‘áƒ£áƒšáƒ”áƒ‘áƒ: ${formatCurrency(analytics.remainingInventoryValue)}`}
        />
        <KpiCard
          title="áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜áƒ“áƒáƒœ áƒ¨áƒ”áƒ›áƒáƒ¡áƒáƒ•áƒáƒšáƒ˜"
          value={formatCurrency(analytics.totalSalesAmount)}
          icon={TrendingUp}
          color="green"
          subtitle={analytics.totalSalesQty > 0 ? `áƒ¡áƒáƒ¨. áƒ¤áƒáƒ¡áƒ˜: ${formatCurrency(analytics.avgSalePrice)} â€¢ ${analytics.totalSalesQty} áƒ”áƒ áƒ—.` : "áƒ¯áƒ”áƒ  áƒáƒ  áƒ’áƒáƒ§áƒ˜áƒ“áƒ£áƒšáƒ"}
        />
        <KpiCard
          title="áƒ¡áƒáƒ¨áƒ£áƒáƒšáƒ áƒ¦áƒ˜áƒ áƒ”áƒ‘áƒ£áƒšáƒ”áƒ‘áƒ (WAC)"
          value={formatCurrency(analytics.displayCostPrice)}
          icon={Tag}
          color="purple"
          subtitle={priceData.hasAdditionalCosts ? "+ áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ˜áƒ—áƒ˜ áƒ®áƒáƒ áƒ¯áƒ”áƒ‘áƒ˜" : "áƒ‘áƒáƒ–áƒ˜áƒ¡áƒ£áƒ áƒ˜ áƒ¤áƒáƒ¡áƒ˜"}
        />
        <KpiCard
          title="áƒ›áƒáƒ’áƒ”áƒ‘áƒ áƒ”áƒ áƒ—áƒ”áƒ£áƒšáƒ–áƒ”"
          value={formatCurrency(analytics.profitPerUnit)}
          icon={Percent}
          color={analytics.margin >= 0 ? "green" : "red"}
          subtitle={`${analytics.margin >= 0 ? "+" : ""}${analytics.margin.toFixed(1)}% áƒ›áƒáƒ áƒŸáƒ`}
          change={analytics.margin}
        />
      </div>

      {/* 3-COLUMN INFO GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜áƒ¡ áƒ˜áƒœáƒ¤áƒáƒ áƒ›áƒáƒªáƒ˜áƒ */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-500/10">
                <Info className="text-blue-400" size={14} />
              </div>
              <h3 className="text-sm font-bold">áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜áƒ¡ áƒ˜áƒœáƒ¤áƒáƒ áƒ›áƒáƒªáƒ˜áƒ</h3>
            </div>
            <Package className="text-muted-foreground/30" size={16} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <InfoRow
              label="áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜áƒ¡ áƒ¡áƒáƒ®áƒ”áƒšáƒ˜"
              value={product.name}
              icon={Package}
            />
            <InfoRow
              label="áƒ™áƒáƒ¢áƒ”áƒ’áƒáƒ áƒ˜áƒ"
              value={product.category}
              icon={Tag}
            />
            <InfoRow
              label="SKU"
              value={product.sku || `SKU-${String(product.id).slice(-3).padStart(3, "0")}`}
              icon={Barcode}
              mono
            />
            <InfoRow
              label="áƒ”áƒ áƒ—áƒ”áƒ£áƒšáƒ˜"
              value={product.unit}
              icon={Ruler}
            />
            <InfoRow
              label="áƒ‘áƒ áƒ”áƒœáƒ“áƒ˜"
              value={product.brand}
              icon={Sparkles}
            />
            <InfoRow
              label="áƒ›áƒáƒ›áƒ¬áƒáƒ“áƒ”áƒ‘áƒ”áƒšáƒ˜"
              value={product.vendor}
              icon={Building2}
            />
            <InfoRow
              label="áƒ‘áƒáƒ áƒ™áƒáƒ“áƒ˜"
              value={product.barcode}
              icon={Barcode}
              mono
            />
            <InfoRow label="áƒ¡áƒ¢áƒáƒ¢áƒ£áƒ¡áƒ˜" icon={Activity}>
              <span className="inline-block px-2 py-1 rounded-full text-[10px] font-bold bg-green-500/10 text-green-400 border border-green-500/20">
                áƒáƒ¥áƒ¢áƒ˜áƒ£áƒ áƒ˜
              </span>
            </InfoRow>
          </div>

          {product.description && (
            <div className="mt-4 pt-4 border-t border-border">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">áƒáƒ¦áƒ¬áƒ”áƒ áƒ</p>
              <p className="text-xs text-white/80">{product.description}</p>
            </div>
          )}
        </div>

        {/* áƒ›áƒáƒ áƒáƒ’áƒ˜áƒ¡ áƒ¡áƒ¢áƒáƒ¢áƒ£áƒ¡áƒ˜ */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-green-500/10">
                <FileText className="text-green-400" size={14} />
              </div>
              <h3 className="text-sm font-bold">áƒ›áƒáƒ áƒáƒ’áƒ˜áƒ¡ áƒ¡áƒ¢áƒáƒ¢áƒ£áƒ¡áƒ˜</h3>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-5">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">áƒ®áƒ”áƒšáƒ›áƒ˜áƒ¡áƒáƒ¬áƒ•áƒ“áƒáƒ›áƒ˜ áƒœáƒáƒ¨áƒ—áƒ˜</p>
              <p className="text-2xl font-black text-foreground font-mono">
                {analytics.remainingQty}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">áƒ›áƒ˜áƒœáƒ˜áƒ›áƒáƒšáƒ£áƒ áƒ˜ áƒœáƒáƒ¨áƒ—áƒ˜</p>
              <p className="text-2xl font-black text-muted-foreground font-mono">
                {product.lowStockThreshold || 10}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">áƒ áƒ”áƒáƒ áƒ“áƒ”áƒ áƒ˜áƒ¡ áƒ“áƒáƒœáƒ”</p>
              <p className="text-lg font-black text-foreground font-mono">
                {product.reorderPoint || Math.round((product.lowStockThreshold || 10) * 0.8)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">áƒ‘áƒáƒšáƒ áƒ’áƒáƒœáƒáƒ®áƒšáƒ”áƒ‘áƒ</p>
              <p className="text-sm text-foreground font-mono">
                {formatDate(product.updatedAt || product.createdAt)}
              </p>
            </div>
          </div>

          {stockAudit?.mismatch && (
            <div className="mb-5 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-yellow-300">áƒ›áƒáƒ áƒáƒ’áƒ˜áƒ¡ áƒœáƒáƒ¨áƒ—áƒ˜ áƒáƒ  áƒ”áƒ›áƒ—áƒ®áƒ•áƒ”áƒ•áƒ áƒ›áƒáƒ«áƒ áƒáƒáƒ‘áƒ”áƒ‘áƒ˜áƒ¡ áƒ˜áƒ¡áƒ¢áƒáƒ áƒ˜áƒáƒ¡</p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ¨áƒ˜ áƒ¬áƒ”áƒ áƒ˜áƒ {stockAudit.storedStock}, áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ-áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ— áƒ’áƒáƒ›áƒáƒ“áƒ˜áƒ¡ {stockAudit.expectedStock}.
                  </p>
                </div>
                <Button
                  onClick={handleRepairStock}
                  disabled={stockRepairing}
                  className="flex items-center gap-2"
                >
                  <RefreshCw size={14} className={stockRepairing ? "animate-spin" : ""} />
                  áƒ’áƒáƒ¡áƒ¬áƒáƒ áƒ”áƒ‘áƒ
                </Button>
              </div>
              {stockRepairError && (
                <p className="text-[11px] text-red-400 mt-2">{stockRepairError}</p>
              )}
            </div>
          )}

          {/* Status bar */}
          <div className="pt-4 border-t border-border">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs text-muted-foreground">áƒ›áƒáƒ áƒáƒ’áƒ˜áƒ¡ áƒ›áƒ“áƒ’áƒáƒ›áƒáƒ áƒ”áƒáƒ‘áƒ</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${stockStatus.pillBg} ${stockStatus.pillText}`}>
                {stockStatus.label}
              </span>
            </div>
            <div className="h-2 bg-surface rounded-full overflow-hidden">
              <div
                className={`h-full ${stockStatus.barColor} rounded-full transition-all`}
                style={{ width: `${stockStatus.percent}%` }}
              />
            </div>
          </div>
        </div>

        {/* áƒ¤áƒáƒ¡áƒ”áƒ‘áƒ˜ áƒ“áƒ áƒ›áƒáƒ’áƒ”áƒ‘áƒ˜áƒáƒœáƒáƒ‘áƒ */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-primary/10">
                <Tag className="text-primary" size={14} />
              </div>
              <h3 className="text-sm font-bold">áƒ¤áƒáƒ¡áƒ”áƒ‘áƒ˜ áƒ“áƒ áƒ›áƒáƒ’áƒ”áƒ‘áƒ˜áƒáƒœáƒáƒ‘áƒ</h3>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ¤áƒáƒ¡áƒ˜</span>
              <span className="font-mono text-sm text-foreground">
                {formatCurrency(priceData.basePrice)}
              </span>
            </div>

            {priceData.hasAdditionalCosts && (
              <div className="flex justify-between items-center pt-2.5 border-t border-border">
                <span className="text-xs text-blue-400 flex items-center gap-1">
                  <PlusCircle size={11} /> áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ˜áƒ—áƒ˜ áƒ®áƒáƒ áƒ¯áƒ˜
                </span>
                <span className="font-mono text-sm text-blue-400">
                  + {formatCurrency(priceData.costDifference)}
                </span>
              </div>
            )}

            <div className="flex justify-between items-center pt-2.5 border-t border-border">
              <span className="text-xs text-muted-foreground">áƒ¡áƒáƒ¨áƒ£áƒáƒšáƒ áƒ¦áƒ˜áƒ áƒ”áƒ‘áƒ£áƒšáƒ”áƒ‘áƒ (WAC)</span>
              <span className="font-mono text-sm font-bold text-foreground">
                {formatCurrency(priceData.costPrice)}
              </span>
            </div>

            <div className="flex justify-between items-center pt-2.5 border-t border-border">
              <span className="text-xs text-muted-foreground">áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ¤áƒáƒ¡áƒ˜</span>
              <span className="font-mono text-sm text-green-400">
                {formatCurrency(analytics.avgSalePrice)}
              </span>
            </div>

            <div className="flex justify-between items-center pt-2.5 border-t border-border">
              <span className="text-xs text-muted-foreground">áƒ›áƒáƒ’áƒ”áƒ‘áƒ áƒ”áƒ áƒ—áƒ”áƒ£áƒšáƒ–áƒ”</span>
              <span className={`font-mono text-sm font-bold ${analytics.profitPerUnit >= 0 ? "text-green-400" : "text-red-400"}`}>
                {analytics.profitPerUnit >= 0 ? "+" : ""}{formatCurrency(analytics.profitPerUnit)}
              </span>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-border">
              <span className="text-sm font-bold">áƒ›áƒáƒ áƒŸáƒ</span>
              <span className={`font-mono text-lg font-black ${analytics.margin >= 0 ? "text-green-400" : "text-red-400"}`}>
                {analytics.margin >= 0 ? "+" : ""}{analytics.margin.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ADJUSTMENTS INDICATOR */}
      {false && analytics.hasAdjustments && (
        <div className="bg-orange-500/5 border border-orange-500/20 rounded-2xl p-4 flex items-center gap-4 flex-wrap">
          <div className="p-2 rounded-lg bg-orange-500/10">
            <Edit3 className="text-orange-400" size={16} />
          </div>
          <div className="flex-1 min-w-[200px]">
            <p className="text-sm font-bold text-foreground">áƒ®áƒ”áƒšáƒ˜áƒ— áƒ™áƒáƒ áƒ”áƒ¥áƒªáƒ˜áƒ”áƒ‘áƒ˜ áƒ“áƒáƒ¤áƒ˜áƒ¥áƒ¡áƒ˜áƒ áƒ”áƒ‘áƒ£áƒšáƒ˜áƒ</p>
            <p className="text-xs text-muted-foreground">áƒ”áƒ¡ áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜ áƒ¨áƒ”áƒ˜áƒªáƒáƒ•áƒ¡ áƒ®áƒ”áƒšáƒ˜áƒ— áƒ¨áƒ”áƒ›áƒáƒ¡áƒ•áƒšáƒ”áƒ‘áƒ¡ áƒáƒœ áƒ©áƒáƒ›áƒáƒ¬áƒ”áƒ áƒ”áƒ‘áƒ¡</p>
          </div>
          <div className="flex gap-4 text-sm">
            {analytics.adjustmentsInQty > 0 && (
              <div className="flex items-center gap-1.5">
                <ArrowUpRight className="text-green-400" size={14} />
                <span className="font-mono font-bold text-green-400">
                  +{analytics.adjustmentsInQty} {product.unit}
                </span>
              </div>
            )}
            {analytics.adjustmentsOutQty > 0 && (
              <div className="flex items-center gap-1.5">
                <ArrowDownLeft className="text-red-400" size={14} />
                <span className="font-mono font-bold text-red-400">
                  âˆ’{analytics.adjustmentsOutQty} {product.unit}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* HISTORY + SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">

        {/* HISTORY TABLE */}
        <div className="lg:col-span-3 bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-primary/10">
                <Clock className="text-primary" size={14} />
              </div>
              <h3 className="text-sm font-bold">áƒ‘áƒáƒšáƒ áƒ›áƒáƒ«áƒ áƒáƒáƒ‘áƒ”áƒ‘áƒ˜</h3>
              <span className="text-xs text-muted-foreground ml-1">({combinedHistory.length})</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="bg-surface border-b border-border">
                <tr>
                  <th className="px-6 py-3 text-left text-[10px] uppercase font-bold text-muted-foreground tracking-widest">áƒ—áƒáƒ áƒ˜áƒ¦áƒ˜</th>
                  <th className="px-6 py-3 text-left text-[10px] uppercase font-bold text-muted-foreground tracking-widest">áƒ¢áƒ˜áƒžáƒ˜</th>
                  <th className="px-6 py-3 text-left text-[10px] uppercase font-bold text-muted-foreground tracking-widest">áƒ™áƒáƒœáƒ¢áƒ áƒáƒ’áƒ”áƒœáƒ¢áƒ˜</th>
                  <th className="px-6 py-3 text-center text-[10px] uppercase font-bold text-muted-foreground tracking-widest">áƒ áƒáƒáƒ“áƒ”áƒœáƒáƒ‘áƒ</th>
                  <th className="px-6 py-3 text-right text-[10px] uppercase font-bold text-muted-foreground tracking-widest">áƒ”áƒ áƒ—. áƒ¤áƒáƒ¡áƒ˜</th>
                  <th className="px-6 py-3 text-right text-[10px] uppercase font-bold text-muted-foreground tracking-widest">áƒ¯áƒáƒ›áƒ˜</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {combinedHistory.length > 0 ? (
                  combinedHistory.map((item, index) => {
                    const isIncoming = item.type === "purchase" || (item.type === "adjustment" && item.qtySigned > 0);
                    const isOutgoing = item.type === "sale" || (item.type === "adjustment" && item.qtySigned < 0);

                    const typeConfig = {
                      sale: {
                        label: "áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ",
                        pillBg: "bg-green-500/10",
                        pillText: "text-green-400",
                        pillBorder: "border-green-500/20",
                        icon: ShoppingCart,
                      },
                      purchase: {
                        label: "áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ",
                        pillBg: "bg-blue-500/10",
                        pillText: "text-blue-400",
                        pillBorder: "border-blue-500/20",
                        icon: ShoppingBag,
                      },
                      adjustment: {
                        label: item.qtySigned > 0 ? "áƒ¨áƒ”áƒ›áƒáƒ¡áƒ•áƒšáƒ" : "áƒ©áƒáƒ›áƒáƒ¬áƒ”áƒ áƒ",
                        pillBg: "bg-orange-500/10",
                        pillText: "text-orange-400",
                        pillBorder: "border-orange-500/20",
                        icon: Edit3,
                      },
                      correction: {
                        label: "áƒ¤áƒáƒ¡áƒ˜áƒ¡ áƒ™áƒáƒ áƒ”áƒ¥áƒªáƒ˜áƒ",
                        pillBg: "bg-primary/10",
                        pillText: "text-primary",
                        pillBorder: "border-primary/20",
                        icon: LineChart,
                      },
                    };
                    const cfg = typeConfig[item.type] || typeConfig.adjustment;
                    const CfgIcon = cfg.icon;

                    return (
                      <tr
                        key={`${item.id || index}-${item.type}-${index}`}
                        className="group hover:bg-surface/50 transition"
                      >
                        <td className="px-6 py-4 font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(item.date || item.createdAt)}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${cfg.pillBg} ${cfg.pillText} border ${cfg.pillBorder}`}>
                            <CfgIcon size={10} />
                            {cfg.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-foreground truncate max-w-[200px]">
                          {item.counterparty}
                        </td>
                        <td className="px-6 py-4 text-center">
                          {item.type === "correction" ? (
                            <span className="text-muted-foreground">â€”</span>
                          ) : (
                            <span className={`font-mono font-bold text-sm ${isIncoming ? "text-green-400" : "text-red-400"}`}>
                              {isIncoming ? "+" : "âˆ’"}{item.qty}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="font-mono text-sm text-foreground">
                            {formatCurrency(item.type === "sale" ? item.price : item.costPrice)}
                          </span>
                          {item.type === "purchase" && item.additionalCostsTotal > 0 && (
                            <div className="text-[9px] text-blue-400/60 mt-0.5">
                              (áƒ‘áƒáƒ–áƒ: {formatCurrency(item.price)})
                            </div>
                          )}
                        </td>
                        <td className={`px-6 py-4 text-right font-mono font-bold text-sm ${
                          isOutgoing ? "text-green-400" : isIncoming ? "text-red-400" : "text-primary"
                        }`}>
                          {item.type === "correction"
                            ? "â€”"
                            : `${isOutgoing ? "+" : "-"}${formatCurrency(item.amount).replace("â‚¾ ", "â‚¾ ")}`
                          }
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="6" className="px-6 py-16 text-center">
                      <History className="w-10 h-10 text-muted-foreground/20 mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">áƒ›áƒáƒ«áƒ áƒáƒáƒ‘áƒ áƒáƒ  áƒ›áƒáƒ˜áƒ«áƒ”áƒ‘áƒœáƒ</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {combinedHistory.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-border">
              <span className="text-xs text-muted-foreground">
                áƒ¡áƒ£áƒš áƒ©áƒáƒœáƒáƒ¬áƒ”áƒ áƒ˜: {combinedHistory.length}
              </span>
            </div>
          )}
        </div>

        {/* SIDEBAR */}
        <div className="lg:col-span-1 bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-1.5 rounded-lg bg-yellow-500/10">
              <Info className="text-yellow-400" size={14} />
            </div>
            <h3 className="text-sm font-bold">áƒ¨áƒ”áƒœáƒ˜áƒ¨áƒ•áƒœáƒ</h3>
          </div>

          <ul className="space-y-3 text-xs text-white/70">
            <li className="flex gap-2">
              <span className="text-primary shrink-0">â€¢</span>
              <span>
                <strong className="text-foreground">{product.name}</strong> â€”{" "}
                {product.category || "áƒ–áƒáƒ’áƒáƒ“áƒ˜"} áƒ™áƒáƒ¢áƒ”áƒ’áƒáƒ áƒ˜áƒ˜áƒ¡ áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-primary shrink-0">â€¢</span>
              <span>áƒ¤áƒáƒ¡áƒ”áƒ‘áƒ˜ áƒ“áƒ áƒ›áƒáƒ áƒáƒ’áƒ˜ áƒáƒ•áƒ¢áƒáƒ›áƒáƒ¢áƒ£áƒ áƒáƒ“ áƒ’áƒáƒœáƒáƒ®áƒšáƒ“áƒ”áƒ‘áƒ áƒ›áƒáƒ«áƒ áƒáƒáƒ‘áƒ”áƒ‘áƒ˜áƒ¡ áƒ›áƒ˜áƒ®áƒ”áƒ“áƒ•áƒ˜áƒ—.</span>
            </li>
            <li className="flex gap-2">
              <span className="text-primary shrink-0">â€¢</span>
              <span>áƒ›áƒ˜áƒœáƒ˜áƒ›áƒáƒšáƒ£áƒ áƒ˜ áƒœáƒáƒ¨áƒ—áƒ˜áƒ¡ áƒ¥áƒ•áƒ”áƒ›áƒáƒ— áƒ©áƒáƒ›áƒáƒ¬áƒ”áƒ áƒ˜áƒ¡áƒáƒ¡ áƒ¡áƒ˜áƒ¡áƒ¢áƒ”áƒ›áƒ áƒ’áƒáƒ’áƒáƒ¤áƒ áƒ—áƒ®áƒ˜áƒšáƒ”áƒ‘áƒ—.</span>
            </li>
            {false && analytics.hasAdjustments && (
              <li className="flex gap-2">
                <span className="text-orange-400 shrink-0">â€¢</span>
                <span>áƒ“áƒáƒ¤áƒ˜áƒ¥áƒ¡áƒ˜áƒ áƒ”áƒ‘áƒ£áƒšáƒ˜áƒ áƒ®áƒ”áƒšáƒ˜áƒ— áƒ™áƒáƒ áƒ”áƒ¥áƒªáƒ˜áƒ”áƒ‘áƒ˜ â€” áƒ’áƒáƒ“áƒáƒáƒ›áƒáƒ¬áƒ›áƒ” áƒ˜áƒ¡áƒ¢áƒáƒ áƒ˜áƒáƒ¨áƒ˜.</span>
              </li>
            )}
          </ul>

          {/* Quick Stats */}
          <div className="mt-5 pt-5 border-t border-border space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">áƒ¡áƒ£áƒš áƒ’áƒáƒ§áƒ˜áƒ“áƒ£áƒšáƒ˜:</span>
              <span className="font-mono font-bold text-foreground">
                {analytics.totalSalesQty} {product.unit}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">áƒ¡áƒ£áƒš áƒ¨áƒ”áƒ«áƒ”áƒœáƒ˜áƒšáƒ˜:</span>
              <span className="font-mono font-bold text-foreground">
                {analytics.totalPurchasesQty} {product.unit}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">áƒ‘áƒ áƒ£áƒœáƒ•áƒ:</span>
              <span className="font-mono font-bold text-green-400">
                {formatCurrency(analytics.totalSalesAmount)}
              </span>
            </div>
            <div className="flex justify-between text-xs pt-2 border-t border-border">
              <span className="text-muted-foreground">áƒ¬áƒ›áƒ˜áƒœáƒ“áƒ áƒ›áƒáƒ’áƒ”áƒ‘áƒ:</span>
              <span className={`font-mono font-bold ${analytics.profit >= 0 ? "text-green-400" : "text-red-400"}`}>
                {analytics.profit >= 0 ? "+" : ""}{formatCurrency(analytics.profit)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* DELETE MODAL */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          role="dialog" aria-modal="true"
        >
          <div className="bg-surface border border-border rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-red-500/20 rounded-lg">
                <AlertCircle className="text-red-400" size={24} />
              </div>
              <div>
                <h3 className="font-bold text-foreground">áƒ“áƒáƒáƒ“áƒáƒ¡áƒ¢áƒ£áƒ áƒ”áƒ— áƒ¬áƒáƒ¨áƒšáƒ</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  áƒ“áƒáƒ áƒ¬áƒ›áƒ£áƒœáƒ”áƒ‘áƒ£áƒšáƒ˜ áƒ®áƒáƒ áƒ—, áƒ áƒáƒ› áƒ’áƒ¡áƒ£áƒ áƒ—{" "}
                  <strong className="text-foreground">{product.name}</strong>-áƒ˜áƒ¡ áƒ¬áƒáƒ¨áƒšáƒ?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-border">
              <Button
                onClick={() => setDeleteConfirm(false)}
                className="bg-surface border border-border hover:bg-border text-muted-foreground"
              >
                áƒ’áƒáƒ£áƒ¥áƒ›áƒ”áƒ‘áƒ
              </Button>
              <Button
                onClick={confirmDelete}
                className="bg-danger hover:bg-danger/90 text-primary-foreground border-danger"
              >
                áƒ¬áƒáƒ¨áƒšáƒ
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
