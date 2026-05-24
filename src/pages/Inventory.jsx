import { useState, useCallback, useMemo, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Plus, Trash2, Search, ChevronDown, ExternalLink, Info,
  CheckCircle2, AlertCircle, Edit2, X, Loader2,
  ArrowUpCircle, ArrowDownCircle, History, TrendingUp, PlusCircle,
  Package, FilterX, Download, ArrowUpRight, Boxes, DollarSign, Layers,
} from "lucide-react";
import { useFinancial } from "../context/FinancialContext";
import { useInventory } from "../context/InventoryContext";
import Button from "../components/Button";

/* â”€â”€â”€â”€â”€ UTILS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const parseNumber = (value, fallback = 0) => {
  const num = parseFloat(value);
  return isNaN(num) ? fallback : num;
};

const formatCurrency = (v = 0) =>
  `â‚¾ ${Number(v || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const validateProduct = (data) => {
  const errors = {};
  if (!data.name?.trim()) errors.name = "áƒ“áƒáƒ¡áƒáƒ®áƒ”áƒšáƒ”áƒ‘áƒ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
  if (!data.price || parseNumber(data.price) <= 0) errors.price = "áƒ¤áƒáƒ¡áƒ˜ áƒ£áƒœáƒ“áƒ áƒ˜áƒ§áƒáƒ¡ > 0";
  return errors;
};

/* â”€â”€â”€â”€â”€ KPI CARD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function KpiCard({ title, value, subtitle, icon: Icon, color = "purple" }) {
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
      {subtitle && <p className="text-[10px] text-muted-foreground mt-1">{subtitle}</p>}
    </div>
  );
}

/* â”€â”€â”€â”€â”€ STOCK BADGE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function StockBadge({ product }) {
  if (product.unit === "áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ") {
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
        áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ
      </span>
    );
  }
  if (product.qty == null) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-surface text-muted-foreground border border-border">
        <CheckCircle2 size={10} /> áƒ£áƒšáƒ˜áƒ›áƒ˜áƒ¢áƒ
      </span>
    );
  }
  if (product.qty === 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20">
        <AlertCircle size={10} /> áƒáƒ›áƒáƒ˜áƒ¬áƒ£áƒ áƒ
      </span>
    );
  }
  if (product.qty < (product.lowStockThreshold || 5)) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-orange-500/10 text-orange-400 border border-orange-500/20">
        <AlertCircle size={10} /> áƒ›áƒªáƒ˜áƒ áƒ”: {product.qty} {product.unit}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-green-500/10 text-green-400 border border-green-500/20">
      <CheckCircle2 size={10} /> {product.qty} {product.unit}
    </span>
  );
}

/* â”€â”€â”€â”€â”€ STOCK ADJUST MODAL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function StockAdjustModal({ product, onClose, onSubmit }) {
  const [mode, setMode] = useState("add");
  const [qty, setQty] = useState("");
  const [unitCost, setUnitCost] = useState(product?.costPrice?.toFixed(2) || "");
  const [extras, setExtras] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (mode !== "correction" && (!qty || parseNumber(qty) <= 0)) {
      setError("áƒ áƒáƒáƒ“áƒ”áƒœáƒáƒ‘áƒ áƒ£áƒœáƒ“áƒ áƒ˜áƒ§áƒáƒ¡ > 0");
      return;
    }
    if (!unitCost || parseNumber(unitCost) < 0) {
      setError("áƒ¤áƒáƒ¡áƒ˜ áƒáƒ áƒáƒ¡áƒ¬áƒáƒ áƒ˜áƒ");
      return;
    }

    setSubmitting(true);
    try {
      const qtyValue = mode === "remove"
        ? -Math.abs(parseNumber(qty))
        : parseNumber(qty);

      const baseUnitCost = parseNumber(unitCost);
      const extrasTotal = mode === "add" ? parseNumber(extras, 0) : 0;
      const finalUnitCost = (mode === "add" && extrasTotal > 0 && parseNumber(qty) > 0)
        ? baseUnitCost + (extrasTotal / parseNumber(qty))
        : baseUnitCost;

      onSubmit({
        type: mode === "correction" ? "correction" : "adjustment",
        qty: mode === "correction" ? 0 : qtyValue,
        unitCost: finalUnitCost,
        date,
        note: note.trim() || (mode === "add" ? "áƒ®áƒ”áƒšáƒ˜áƒ— áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ" : mode === "remove" ? "áƒ®áƒ”áƒšáƒ˜áƒ— áƒ©áƒáƒ›áƒáƒ¬áƒ”áƒ áƒ" : "áƒ¤áƒáƒ¡áƒ˜áƒ¡ áƒ™áƒáƒ áƒ”áƒ¥áƒªáƒ˜áƒ"),
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const modeConfig = {
    add:        { label: "áƒ¨áƒ”áƒ›áƒáƒ¡áƒ•áƒšáƒ",       icon: ArrowUpCircle,   color: "text-green-400",  bg: "bg-green-500/10",  border: "border-green-500/30" },
    remove:     { label: "áƒ©áƒáƒ›áƒáƒ¬áƒ”áƒ áƒ",       icon: ArrowDownCircle, color: "text-red-400",    bg: "bg-red-500/10",    border: "border-red-500/30" },
    correction: { label: "áƒ¤áƒáƒ¡áƒ˜áƒ¡ áƒ™áƒáƒ áƒ”áƒ¥áƒªáƒ˜áƒ", icon: TrendingUp,      color: "text-blue-400",   bg: "bg-blue-500/10",   border: "border-blue-500/30" },
  };
  const cfg = modeConfig[mode];
  const ModeIcon = cfg.icon;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-surface border border-border rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-surface z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <Layers size={18} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground">áƒ›áƒáƒ áƒáƒ’áƒ˜áƒ¡ áƒ™áƒáƒ áƒ”áƒ¥áƒªáƒ˜áƒ</h3>
              <p className="text-xs text-muted-foreground">{product.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-surface rounded-lg transition">
            <X size={18} className="text-muted-foreground" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-surface rounded-xl p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">áƒ›áƒ˜áƒ›áƒ“. áƒ›áƒáƒ áƒáƒ’áƒ˜</p>
              <p className="text-lg font-mono font-bold text-foreground">
                {product.qty ?? "âˆž"}{" "}
                <span className="text-xs text-muted-foreground">{product.unit}</span>
              </p>
            </div>
            <div className="bg-surface rounded-xl p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">WAC</p>
              <p className="text-lg font-mono font-bold text-green-400">
                {formatCurrency(product.costPrice)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {Object.entries(modeConfig).map(([key, c]) => {
              const Icon = c.icon;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMode(key)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl text-[11px] font-medium transition ${
                    mode === key
                      ? `${c.bg} ${c.color} border ${c.border}`
                      : "bg-surface text-muted-foreground border border-border hover:text-foreground"
                  }`}
                >
                  <Icon size={16} />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              áƒáƒžáƒ”áƒ áƒáƒªáƒ˜áƒ˜áƒ¡ áƒ—áƒáƒ áƒ˜áƒ¦áƒ˜
            </label>
            <input
              type="date"
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm font-mono text-foreground transition"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={submitting}
            />
          </div>

          {mode !== "correction" && (
            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                áƒ áƒáƒáƒ“áƒ”áƒœáƒáƒ‘áƒ ({product.unit})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                autoFocus
                className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm font-mono text-foreground transition"
                placeholder="0"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                disabled={submitting}
              />
            </div>
          )}

          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              {mode === "correction" ? "áƒáƒ®áƒáƒšáƒ˜ WAC áƒ¤áƒáƒ¡áƒ˜" : "áƒ”áƒ áƒ—. áƒ¤áƒáƒ¡áƒ˜"} (GEL)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm font-mono text-foreground transition"
              placeholder="0.00"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              disabled={submitting}
            />
          </div>

          {mode === "add" && (
            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1">
                <PlusCircle size={11} /> áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ˜áƒ—áƒ˜ áƒ®áƒáƒ áƒ¯áƒ˜ (GEL)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="w-full bg-input border border-blue-500/20 rounded-xl px-4 py-3 outline-none focus:border-blue-500/40 text-sm font-mono text-foreground transition"
                placeholder="0.00"
                value={extras}
                onChange={(e) => setExtras(e.target.value)}
                disabled={submitting}
              />
              <p className="text-[10px] text-muted-foreground mt-1">áƒ¢áƒ áƒáƒœáƒ¡áƒžáƒáƒ áƒ¢áƒ˜, áƒ¡áƒáƒ‘áƒáƒŸáƒ áƒ“áƒ áƒ.áƒ¨.</p>
            </div>
          )}

          {mode === "add" && qty && unitCost && (
            <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-1.5">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">
                áƒáƒ®áƒáƒšáƒ˜ WAC áƒ’áƒáƒ›áƒáƒ—áƒ•áƒšáƒ
              </p>
              <div className="flex justify-between text-xs font-mono">
                <span className="text-muted-foreground">áƒ¡áƒáƒ‘áƒáƒ–áƒ˜áƒ¡áƒ:</span>
                <span className="text-foreground">
                  {formatCurrency(parseNumber(qty) * parseNumber(unitCost))}
                </span>
              </div>
              {parseNumber(extras, 0) > 0 && (
                <div className="flex justify-between text-xs font-mono text-blue-400">
                  <span>+ áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ˜áƒ—áƒ˜:</span>
                  <span>{formatCurrency(extras)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-mono pt-1.5 border-t border-border">
                <span className="text-primary font-bold">â†’ áƒáƒ®áƒáƒšáƒ˜ WAC:</span>
                <span className="text-primary font-bold">
                  â‚¾ {(
                    ((parseNumber(product.qty) * parseNumber(product.costPrice)) +
                     (parseNumber(qty) * parseNumber(unitCost)) +
                     parseNumber(extras, 0)) /
                    (parseNumber(product.qty) + parseNumber(qty))
                  ).toFixed(4)}
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
              áƒ™áƒáƒ›áƒ”áƒœáƒ¢áƒáƒ áƒ˜
            </label>
            <input
              type="text"
              className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
              placeholder="áƒ›áƒ˜áƒ–áƒ”áƒ–áƒ˜..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={submitting}
            />
          </div>

          {error && (
            <p className="text-sm text-red-400 flex items-center gap-2">
              <AlertCircle size={14} /> {error}
            </p>
          )}

          <div className="flex gap-3 pt-4 border-t border-border">
            <Button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="flex-1 bg-surface border border-border hover:bg-border text-muted-foreground"
            >
              áƒ’áƒáƒ£áƒ¥áƒ›áƒ”áƒ‘áƒ
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="flex-1 bg-primary hover:bg-primary-hover text-primary-foreground flex items-center justify-center gap-2"
            >
              {submitting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <ModeIcon size={14} />
              )}
              {cfg.label}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* â”€â”€â”€â”€â”€ MOVEMENT HISTORY MODAL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function MovementHistoryModal({ product, movements, onClose }) {
  const typeConfig = {
    purchase:   { label: "áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ",       color: "text-green-400",  bg: "bg-green-500/10",  border: "border-green-500/20",  sign: "+" },
    sale:       { label: "áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ",        color: "text-red-400",    bg: "bg-red-500/10",    border: "border-red-500/20",    sign: "âˆ’" },
    adjustment: { label: "áƒ™áƒáƒ áƒ”áƒ¥áƒªáƒ˜áƒ",       color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/20", sign: "Â±" },
    correction: { label: "áƒ¤áƒáƒ¡áƒ˜áƒ¡ áƒ™áƒáƒ áƒ”áƒ¥áƒªáƒ˜áƒ", color: "text-blue-400",   bg: "bg-blue-500/10",   border: "border-blue-500/20",   sign: "âœ±" },
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-surface border border-border rounded-3xl w-full max-w-lg max-h-[85vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <History size={18} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground">áƒ›áƒáƒ«áƒ áƒáƒáƒ‘áƒ˜áƒ¡ áƒ˜áƒ¡áƒ¢áƒáƒ áƒ˜áƒ</h3>
              <p className="text-xs text-muted-foreground">{product.name} â€¢ {movements.length} áƒ©áƒáƒœáƒáƒ¬áƒ”áƒ áƒ˜</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-surface rounded-lg transition">
            <X size={18} className="text-muted-foreground" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-6 space-y-2">
          {movements.length === 0 ? (
            <div className="text-center py-12">
              <History className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">áƒ©áƒáƒœáƒáƒ¬áƒ”áƒ áƒ”áƒ‘áƒ˜ áƒáƒ  áƒáƒ áƒ˜áƒ¡</p>
            </div>
          ) : (
            movements.map((m) => {
              const cfg = typeConfig[m.type] || typeConfig.adjustment;
              const absQty = Math.abs(m.qty);
              return (
                <div
                  key={m.id}
                  className="flex items-center gap-3 p-3 rounded-xl bg-surface hover:bg-card transition border border-border"
                >
                  <span className={`text-sm font-bold w-6 text-center ${cfg.color}`}>
                    {cfg.sign}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${cfg.bg} ${cfg.color} border ${cfg.border}`}>
                        {cfg.label}
                      </span>
                      {m.note && (
                        <span className="text-[11px] text-muted-foreground truncate">
                          {m.note}
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground/60 mt-0.5 font-mono">
                      {new Date(m.createdAt).toLocaleString("ka-GE")}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {m.type !== "correction" && (
                      <p className={`text-sm font-mono font-bold ${m.qty >= 0 ? "text-green-400" : "text-red-400"}`}>
                        {m.qty >= 0 ? "+" : "âˆ’"}{absQty}
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground font-mono">
                      {formatCurrency(m.unitCost)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex-shrink-0 p-6 border-t border-border bg-surface">
          <Button
            onClick={onClose}
            className="w-full bg-surface border border-border hover:bg-border text-muted-foreground"
          >
            áƒ“áƒáƒ®áƒ£áƒ áƒ•áƒ
          </Button>
        </div>
      </div>
    </div>
  );
}

/* â”€â”€â”€â”€â”€ MAIN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export default function Inventory() {
  const {
    addStockMovement,
    getMovementsForProduct,
    recalculateAllInventory,
    purchases = [],
    error: contextError,
  } = useFinancial();
  const {
    products = [],
    loading,
    error: productsError,
    addProduct,
    updateProduct,
    deleteProduct,
    refresh,
  } = useInventory();

  const inventory = products || [];

  const purchaseCostByProductId = useMemo(() => {
    const costs = new Map();

    (purchases || [])
      .filter((purchase) => (purchase.status || purchase.paymentStatus || "paid") !== "cancelled")
      .forEach((purchase) => {
        (purchase.items || []).forEach((item) => {
          const productId = item.productId || item.product_id;
          if (!productId) return;

          const qty = parseNumber(item.qty ?? item.quantity, 0);
          if (qty <= 0) return;

          const landedUnitCost = parseNumber(
            item.landedUnitCost ?? item.landed_unit_cost ?? item.costPrice ?? item.unitCost ?? item.unit_cost ?? item.price,
            0,
          );
          const savedTotal = Number.parseFloat(item.total ?? item.totalAmount ?? item.total_amount);
          const amount = Number.isFinite(savedTotal) && savedTotal > 0
            ? savedTotal
            : qty * landedUnitCost;

          const key = String(productId);
          const current = costs.get(key) || { qty: 0, amount: 0 };
          costs.set(key, {
            qty: current.qty + qty,
            amount: current.amount + amount,
          });
        });
      });

    return costs;
  }, [purchases]);

  const getPurchaseDerivedCost = useCallback((product) => {
    const purchaseCost = purchaseCostByProductId.get(String(product.id));
    if (purchaseCost?.qty > 0) return purchaseCost.amount / purchaseCost.qty;
    return parseNumber(product.costPrice ?? product.purchasePrice ?? product.basePrice ?? product.price, 0);
  }, [purchaseCostByProductId]);

  const navigate = useNavigate();
  const location = useLocation();

  const [searchTerm, setSearchTerm] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editProd, setEditProd] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [editErrors, setEditErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [adjustProduct, setAdjustProduct] = useState(null);
  const [historyProduct, setHistoryProduct] = useState(null);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [recalcMessage, setRecalcMessage] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const [newProd, setNewProd] = useState({
    name: "", price: "", unit: "áƒªáƒáƒšáƒ˜",
    lowStockThreshold: 5, category: "", description: "",
  });

  const openEditModal = useCallback((product) => {
    if (!product) return;
    setEditingProduct(product);
    setEditProd({
      name: product.name || "",
      sku: product.sku || "",
      unit: product.unit || "áƒªáƒáƒšáƒ˜",
      purchasePrice: String(product.purchasePrice ?? product.costPrice ?? product.price ?? ""),
      salePrice: String(product.salePrice ?? product.price ?? ""),
      stockQuantity: String(product.stockQuantity ?? product.qty ?? 0),
    });
    setEditErrors({});
  }, []);

  const closeEditModal = useCallback(() => {
    setEditingProduct(null);
    setEditProd(null);
    setEditErrors({});
  }, []);

  const units = useMemo(() => [
    "áƒªáƒáƒšáƒ˜", "áƒ™áƒ’", "áƒ¢áƒáƒœáƒ", "áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ", "áƒ›Â³", "áƒ›Â²", "áƒšáƒ˜áƒ¢áƒ áƒ˜", "áƒ›áƒš", "áƒ’áƒ ",
  ], []);

  /* â”€â”€â”€â”€â”€ FILTERED + SORTED â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const filteredProducts = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    let filtered = term
      ? inventory.filter((p) =>
          p.name?.toLowerCase().includes(term) ||
          p.category?.toLowerCase().includes(term) ||
          p.description?.toLowerCase().includes(term)
        )
      : inventory;

    return [...filtered].sort((a, b) => {
      const aLow = (a.qty || 0) < (a.lowStockThreshold || 5);
      const bLow = (b.qty || 0) < (b.lowStockThreshold || 5);
      if (aLow && !bLow) return -1;
      if (!aLow && bLow) return 1;
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [inventory, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredProducts, currentPage]);

  useEffect(() => { setCurrentPage(1); }, [searchTerm]);

  /* â”€â”€â”€â”€â”€ STATS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const stats = useMemo(() => {
    const totalValue = inventory.reduce((sum, p) => {
      const cost = getPurchaseDerivedCost(p);
      return p.qty != null ? sum + p.qty * cost : sum;
    }, 0);
    const lowStock = inventory.filter(
      (p) => p.unit !== "áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ" && (p.qty || 0) < (p.lowStockThreshold || 5)
    );
    const outOfStock = inventory.filter(
      (p) => p.unit !== "áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ" && (p.qty || 0) === 0
    );
    return {
      totalValue,
      lowStockCount: lowStock.length,
      outOfStockCount: outOfStock.length,
      totalProducts: inventory.length,
    };
  }, [getPurchaseDerivedCost, inventory]);

  /* â”€â”€â”€â”€â”€ HANDLERS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const handleAddProduct = useCallback(async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormErrors({});

    const errors = validateProduct(newProd);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setSubmitting(false);
      return;
    }

    try {
      const result = await addProduct({
        name: newProd.name.trim(),
        price: parseNumber(newProd.price),
        unit: newProd.unit,
        category: newProd.category?.trim() || "áƒ–áƒáƒ’áƒáƒ“áƒ˜",
        lowStockThreshold: newProd.unit === "áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ" ? null : parseNumber(newProd.lowStockThreshold, 5),
        description: newProd.description?.trim(),
      });

      if (!result) throw new Error("áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜áƒ¡ áƒ¨áƒ”áƒœáƒáƒ®áƒ•áƒ áƒ•áƒ”áƒ  áƒ›áƒáƒ®áƒ”áƒ áƒ®áƒ“áƒ");

      setNewProd({ name: "", price: "", unit: "áƒªáƒáƒšáƒ˜", lowStockThreshold: 5, category: "", description: "" });
      setIsFormOpen(false);
    } catch (err) {
      console.error("Failed to add product:", err);
      setFormErrors({ submit: err?.message || "áƒ¨áƒ”áƒªáƒ“áƒáƒ›áƒ áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ˜áƒ¡áƒáƒ¡. áƒ¡áƒªáƒáƒ“áƒ”áƒ— áƒ®áƒ”áƒšáƒáƒ®áƒšáƒ." });
    } finally {
      setSubmitting(false);
    }
  }, [newProd, addProduct]);

  const handleEditProduct = useCallback(async (e) => {
    e.preventDefault();
    if (!editingProduct || !editProd) return;

    const errors = {};
    if (!editProd.name?.trim()) errors.name = "áƒ“áƒáƒ¡áƒáƒ®áƒ”áƒšáƒ”áƒ‘áƒ áƒáƒ£áƒªáƒ˜áƒšáƒ”áƒ‘áƒ”áƒšáƒ˜áƒ";
    if (!editProd.purchasePrice || parseNumber(editProd.purchasePrice) <= 0) {
      errors.purchasePrice = "áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ¤áƒáƒ¡áƒ˜ áƒ£áƒœáƒ“áƒ áƒ˜áƒ§áƒáƒ¡ > 0";
    }
    if (editProd.salePrice && parseNumber(editProd.salePrice) < 0) {
      errors.salePrice = "áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ¤áƒáƒ¡áƒ˜ áƒáƒ áƒáƒ¡áƒ¬áƒáƒ áƒ˜áƒ";
    }
    if (editProd.stockQuantity && parseNumber(editProd.stockQuantity) < 0) {
      errors.stockQuantity = "áƒ›áƒáƒ áƒáƒ’áƒ˜ áƒáƒ  áƒ¨áƒ”áƒ˜áƒ«áƒšáƒ”áƒ‘áƒ áƒ˜áƒ§áƒáƒ¡ áƒ£áƒáƒ áƒ§áƒáƒ¤áƒ˜áƒ—áƒ˜";
    }

    if (Object.keys(errors).length > 0) {
      setEditErrors(errors);
      return;
    }

    setSubmitting(true);
    setEditErrors({});
    try {
      await updateProduct(editingProduct.id, {
        ...editingProduct,
        name: editProd.name.trim(),
        sku: editProd.sku?.trim(),
        unit: editProd.unit,
        purchasePrice: parseNumber(editProd.purchasePrice),
        salePrice: editProd.salePrice
          ? parseNumber(editProd.salePrice)
          : parseNumber(editProd.purchasePrice),
        stockQuantity: parseNumber(editProd.stockQuantity, 0),
      });
      closeEditModal();
    } catch (err) {
      console.error("Failed to edit product:", err);
      setEditErrors({ submit: err?.message || "áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜áƒ¡ áƒ’áƒáƒœáƒáƒ®áƒšáƒ”áƒ‘áƒ áƒ•áƒ”áƒ  áƒ›áƒáƒ®áƒ”áƒ áƒ®áƒ“áƒ" });
    } finally {
      setSubmitting(false);
    }
  }, [closeEditModal, editProd, editingProduct, updateProduct]);

  const handleStockAdjust = useCallback(async ({ type, qty, unitCost, note, date }) => {
    if (!adjustProduct) return;
    const currentQty = parseNumber(adjustProduct.qty ?? adjustProduct.stockQuantity, 0);
    const nextQty = type === "correction"
      ? currentQty
      : Math.max(0, currentQty + parseNumber(qty, 0));
    const nextPurchasePrice = parseNumber(
      unitCost,
      adjustProduct.purchasePrice ?? adjustProduct.costPrice ?? adjustProduct.price,
    );

    await updateProduct(adjustProduct.id, {
      ...adjustProduct,
      qty: nextQty,
      stockQuantity: nextQty,
      purchasePrice: nextPurchasePrice,
      price: nextPurchasePrice,
      costPrice: nextPurchasePrice,
      basePrice: nextPurchasePrice,
    });

    addStockMovement?.({
      type,
      productId: adjustProduct.id,
      productName: adjustProduct.name,
      qty,
      unitCost,
      date,
      note,
    })?.catch((err) => {
      console.error("Failed to record stock movement:", err);
    });
  }, [adjustProduct, addStockMovement, updateProduct]);

  const confirmDelete = useCallback(async () => {
    if (!deleteConfirm) return;
    try {
      await deleteProduct(deleteConfirm.id);
      setDeleteConfirm(null);
    } catch (err) {
      console.error("Failed to delete product:", err);
    }
  }, [deleteConfirm, deleteProduct]);

  const handleRecalculate = useCallback(async () => {
    setIsRecalculating(true);
    setRecalcMessage("");
    try {
      const ok = recalculateAllInventory?.();
      if (ok) {
        setRecalcMessage("âœ“ áƒ’áƒáƒ“áƒáƒ—áƒ•áƒšáƒ˜áƒšáƒ˜áƒ");
      } else {
        setRecalcMessage("âš  áƒ•áƒ”áƒ  áƒ’áƒáƒ“áƒáƒ˜áƒ—áƒ•áƒáƒšáƒ");
      }
      setTimeout(() => setRecalcMessage(""), 3000);
    } finally {
      setIsRecalculating(false);
    }
  }, [recalculateAllInventory]);

  useEffect(() => {
    const productFromDetail = location.state?.editProduct;
    if (productFromDetail) {
      openEditModal(productFromDetail);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate, openEditModal]);

  /* â”€â”€â”€â”€â”€ LOADING / ERROR â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  if (loading && !inventory.length) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (productsError) {
    return (
      <div className="p-6">
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-center">
          <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-3" />
          <p className="text-red-400">{productsError}</p>
          {contextError && (
            <p className="text-xs text-muted-foreground mt-2">{contextError}</p>
          )}
          <Button onClick={refresh} className="mt-3 bg-primary hover:bg-primary-hover text-primary-foreground">
            áƒ’áƒáƒœáƒáƒ®áƒšáƒ”áƒ‘áƒ
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">áƒ›áƒáƒ áƒáƒ’áƒ˜</h1>
          <p className="text-sm text-muted-foreground mt-1">
            áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ”áƒ‘áƒ˜áƒ¡ áƒ“áƒ áƒ¡áƒáƒ¬áƒ§áƒáƒ‘áƒ˜áƒ¡ áƒ›áƒ“áƒ’áƒáƒ›áƒáƒ áƒ”áƒáƒ‘áƒ˜áƒ¡ áƒ›áƒáƒ áƒ—áƒ•áƒ
          </p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          {recalcMessage && (
            <span className="text-xs text-green-400">{recalcMessage}</span>
          )}
          <button
            onClick={handleRecalculate}
            disabled={isRecalculating}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-card border border-border hover:bg-border text-sm font-medium text-foreground transition disabled:opacity-50"
            title="WAC-áƒ˜áƒ¡ áƒ®áƒ”áƒšáƒáƒ®áƒšáƒ áƒ’áƒáƒ›áƒáƒ—áƒ•áƒšáƒ"
          >
            {isRecalculating ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <TrendingUp size={14} />
            )}
            áƒ’áƒáƒ“áƒáƒ—áƒ•áƒšáƒ
          </button>
          <Button className="bg-card border border-border hover:bg-border text-foreground flex items-center gap-2">
            <Download size={16} /> áƒ”áƒ¥áƒ¡áƒžáƒáƒ áƒ¢áƒ˜
          </Button>
          <Button
            onClick={() => setIsFormOpen(!isFormOpen)}
            className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2"
          >
            <Plus size={16} /> áƒáƒ®áƒáƒšáƒ˜ áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜
          </Button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="áƒ¡áƒáƒ”áƒ áƒ—áƒ áƒ¦áƒ˜áƒ áƒ”áƒ‘áƒ£áƒšáƒ”áƒ‘áƒ"
          value={formatCurrency(stats.totalValue)}
          icon={DollarSign}
          color="purple"
          subtitle="WAC áƒ›áƒ”áƒ—áƒáƒ“áƒ˜áƒ—"
        />
        <KpiCard
          title="áƒ¡áƒ£áƒš áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜"
          value={stats.totalProducts}
          icon={Boxes}
          color="blue"
          subtitle="áƒ™áƒáƒ¢áƒáƒšáƒáƒ’áƒ¨áƒ˜"
        />
        <KpiCard
          title="áƒ“áƒáƒ‘áƒáƒšáƒ˜ áƒ›áƒáƒ áƒáƒ’áƒ˜"
          value={stats.lowStockCount}
          icon={AlertCircle}
          color="orange"
          subtitle="áƒ›áƒ˜áƒœ. áƒ–áƒ¦áƒ•áƒ áƒ˜áƒ¡ áƒ¥áƒ•áƒ”áƒ›áƒáƒ—"
        />
        <KpiCard
          title="áƒáƒ›áƒáƒ¬áƒ£áƒ áƒ£áƒšáƒ˜"
          value={stats.outOfStockCount}
          icon={Package}
          color="red"
          subtitle="qty = 0"
        />
      </div>

      {/* ADD PRODUCT FORM */}
      {isFormOpen && (
        <div className="bg-card border border-primary/20 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5 pb-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Plus size={18} />
              </div>
              <h3 className="text-lg font-bold">áƒáƒ®áƒáƒšáƒ˜ áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜</h3>
            </div>
            <button
              onClick={() => setIsFormOpen(false)}
              className="p-2 hover:bg-surface rounded-lg transition"
            >
              <X size={18} className="text-muted-foreground" />
            </button>
          </div>

          <form onSubmit={handleAddProduct} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="lg:col-span-2">
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ“áƒáƒ¡áƒáƒ®áƒ”áƒšáƒ”áƒ‘áƒ <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm text-foreground ${
                    formErrors.name ? "border-red-500" : "border-border focus:border-primary/40"
                  }`}
                  placeholder="áƒ›áƒáƒ’: áƒ™áƒáƒ™áƒ-áƒ™áƒáƒšáƒ 0.5áƒš"
                  value={newProd.name}
                  onChange={(e) => {
                    setNewProd({ ...newProd, name: e.target.value });
                    if (formErrors.name) setFormErrors({ ...formErrors, name: null });
                  }}
                  disabled={submitting}
                />
                {formErrors.name && (
                  <p className="text-[10px] text-red-400 mt-1">{formErrors.name}</p>
                )}
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ™áƒáƒ¢áƒ”áƒ’áƒáƒ áƒ˜áƒ
                </label>
                <input
                  type="text"
                  list="categories"
                  className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                  placeholder="áƒ›áƒáƒ’: áƒ¡áƒáƒ¡áƒ›áƒ”áƒšáƒ”áƒ‘áƒ˜"
                  value={newProd.category}
                  onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                  disabled={submitting}
                />
                <datalist id="categories">
                  <option value="áƒ¡áƒáƒ¡áƒ›áƒ”áƒšáƒ”áƒ‘áƒ˜" />
                  <option value="áƒ¡áƒáƒ™áƒ•áƒ”áƒ‘áƒ˜" />
                  <option value="áƒ¡áƒáƒáƒ¤áƒ˜áƒ¡áƒ”" />
                  <option value="áƒ¡áƒ®áƒ•áƒ" />
                </datalist>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ”áƒ áƒ—áƒ”áƒ£áƒšáƒ˜
                </label>
                <div className="relative">
                  <select
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground appearance-none cursor-pointer transition"
                    value={newProd.unit}
                    onChange={(e) => setNewProd({ ...newProd, unit: e.target.value })}
                    disabled={submitting}
                  >
                    {units.map((u) => (
                      <option key={u} value={u} className="bg-surface">{u}</option>
                    ))}
                  </select>
                  <ChevronDown
                    size={14}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ¡áƒáƒ‘áƒáƒ–áƒ áƒ¤áƒáƒ¡áƒ˜ (GEL) <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0.01"
                  className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm font-mono text-foreground ${
                    formErrors.price ? "border-red-500" : "border-border focus:border-primary/40"
                  }`}
                  placeholder="0.00"
                  value={newProd.price}
                  onChange={(e) => {
                    setNewProd({ ...newProd, price: e.target.value });
                    if (formErrors.price) setFormErrors({ ...formErrors, price: null });
                  }}
                  disabled={submitting}
                />
                {formErrors.price && (
                  <p className="text-[10px] text-red-400 mt-1">{formErrors.price}</p>
                )}
              </div>

              {newProd.unit !== "áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ" && (
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                    áƒ›áƒ˜áƒœ. áƒ›áƒáƒ áƒáƒ’áƒ˜
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm font-mono text-foreground transition"
                    placeholder="5"
                    value={newProd.lowStockThreshold}
                    onChange={(e) => setNewProd({ ...newProd, lowStockThreshold: e.target.value })}
                    disabled={submitting}
                  />
                </div>
              )}

              <div className="lg:col-span-2">
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒáƒ¦áƒ¬áƒ”áƒ áƒ
                </label>
                <textarea
                  rows={2}
                  className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground resize-none transition"
                  placeholder="áƒ›áƒáƒ™áƒšáƒ” áƒáƒ¦áƒ¬áƒ”áƒ áƒ..."
                  value={newProd.description}
                  onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                  disabled={submitting}
                />
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground/70 flex items-center gap-1.5">
              <Info size={12} />
              áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜ áƒ“áƒáƒ”áƒ›áƒáƒ¢áƒ”áƒ‘áƒ qty=0-áƒ˜áƒ—. áƒ›áƒáƒ áƒáƒ’áƒ˜ áƒ¨áƒ”áƒ˜áƒ•áƒ¡áƒ”áƒ‘áƒ áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ”áƒ‘áƒ˜áƒ“áƒáƒœ.
            </p>

            {formErrors.submit && (
              <p className="text-sm text-red-400 flex items-center gap-2">
                <AlertCircle size={14} /> {formErrors.submit}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
              <Button
                type="button"
                onClick={() => setIsFormOpen(false)}
                disabled={submitting}
                className="bg-surface border border-border hover:bg-border text-muted-foreground"
              >
                áƒ’áƒáƒ£áƒ¥áƒ›áƒ”áƒ‘áƒ
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2 min-w-[140px] justify-center"
              >
                {submitting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Plus size={14} />
                )}
                {submitting ? "áƒ›áƒáƒ¢áƒ”áƒ‘áƒ..." : "áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* SEARCH */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            placeholder="áƒ«áƒ”áƒ‘áƒœáƒ áƒ¡áƒáƒ®áƒ”áƒšáƒ˜áƒ—, áƒ™áƒáƒ¢áƒ”áƒ’áƒáƒ áƒ˜áƒ˜áƒ—..."
            className="w-full bg-card border border-border rounded-xl py-2.5 pl-11 pr-4 outline-none focus:border-primary/40 text-sm text-foreground"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        {searchTerm && (
          <Button
            onClick={() => setSearchTerm("")}
            className="bg-card border border-border hover:bg-border text-muted-foreground flex items-center gap-2"
          >
            <FilterX size={14} /> áƒ’áƒáƒ¡áƒ£áƒ¤áƒ—áƒáƒ•áƒ”áƒ‘áƒ
          </Button>
        )}
      </div>

      {/* TABLE */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px]">
            <thead className="bg-surface border-b border-border">
              <tr>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">#</th>
                <th className="px-6 py-4 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜</th>
                <th className="px-6 py-4 text-center text-[11px] uppercase font-bold text-muted-foreground tracking-widest">áƒ”áƒ áƒ—áƒ”áƒ£áƒšáƒ˜</th>
                <th className="px-6 py-4 text-center text-[11px] uppercase font-bold text-muted-foreground tracking-widest">áƒ›áƒáƒ áƒáƒ’áƒ˜</th>
                <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">WAC áƒ¤áƒáƒ¡áƒ˜</th>
                <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">áƒ¯áƒáƒ›áƒ£áƒ áƒ˜ áƒ¦áƒ˜áƒ .</th>
                <th className="px-6 py-4 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">áƒ›áƒáƒ¥áƒ›áƒ”áƒ“áƒ”áƒ‘áƒ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {paginatedProducts.length > 0 ? (
                paginatedProducts.map((product, index) => {
                  const costPrice = getPurchaseDerivedCost(product);
                  const totalVal = product.qty != null ? product.qty * costPrice : null;
                  const rowNum = (currentPage - 1) * ITEMS_PER_PAGE + index + 1;

                  return (
                    <tr key={product.id} className="group hover:bg-surface transition">
                      <td className="px-6 py-4 font-mono text-xs text-muted-foreground">
                        {rowNum}
                      </td>
                      <td className="px-6 py-4">
                        <Link
                          to={`/inventory/${product.id}`}
                          className="inline-flex items-center gap-2 font-medium text-foreground hover:text-primary transition group/link"
                        >
                          <span className="truncate">{product.name}</span>
                          {product.category && (
                            <span className="text-[10px] px-2 py-0.5 bg-surface rounded-full text-muted-foreground shrink-0">
                              {product.category}
                            </span>
                          )}
                          <ExternalLink
                            size={11}
                            className="opacity-0 group-hover/link:opacity-100 transition-opacity text-muted-foreground shrink-0"
                          />
                        </Link>
                        {product.description && (
                          <p className="text-[11px] text-muted-foreground/70 mt-0.5 line-clamp-1 max-w-xs">
                            {product.description}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center text-sm text-muted-foreground">
                        {product.unit}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <StockBadge product={product} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div>
                          <div className="font-mono font-bold text-green-400">
                            {formatCurrency(costPrice)}
                          </div>
                          {product.hasAdditionalCosts && (
                            <div className="text-[10px] text-blue-400 flex items-center justify-end gap-1 mt-0.5">
                              <Info size={10} /> +áƒ®áƒáƒ áƒ¯áƒ˜
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {totalVal != null ? (
                          <span className="font-mono font-bold text-foreground">
                            {formatCurrency(totalVal)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/30">â€”</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                          <button
                            onClick={() => setHistoryProduct(product)}
                            className="p-2 text-muted-foreground hover:text-primary hover:bg-surface rounded-lg transition"
                            title="áƒ˜áƒ¡áƒ¢áƒáƒ áƒ˜áƒ"
                          >
                            <History size={14} />
                          </button>
                          <button
                            onClick={() => {}}
                            className="hidden"
                            title="áƒ›áƒáƒ áƒáƒ’áƒ˜áƒ¡ áƒ™áƒáƒ áƒ”áƒ¥áƒªáƒ˜áƒ"
                          >
                            {null}
                          </button>
                          <button
                            onClick={() => openEditModal(product)}
                            className="p-2 text-muted-foreground hover:text-yellow-400 hover:bg-surface rounded-lg transition"
                            title="áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(product)}
                            className="p-2 text-muted-foreground hover:text-red-400 hover:bg-surface rounded-lg transition"
                            title="áƒ¬áƒáƒ¨áƒšáƒ"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3 text-muted-foreground">
                      <Package size={40} className="opacity-20" />
                      <p className="text-sm">
                        {searchTerm
                          ? `"${searchTerm}"-áƒ˜áƒ— áƒ›áƒáƒœáƒáƒªáƒ”áƒ›áƒ”áƒ‘áƒ˜ áƒáƒ  áƒ›áƒáƒ˜áƒ«áƒ”áƒ‘áƒœáƒ`
                          : "áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ”áƒ‘áƒ˜ áƒáƒ  áƒáƒ áƒ˜áƒ¡ áƒ“áƒáƒ›áƒáƒ¢áƒ”áƒ‘áƒ£áƒšáƒ˜"}
                      </p>
                      {!searchTerm && (
                        <Button
                          onClick={() => setIsFormOpen(true)}
                          className="bg-primary hover:bg-primary-hover mt-2"
                        >
                          <Plus size={14} className="mr-2" /> áƒžáƒ˜áƒ áƒ•áƒ”áƒšáƒ˜ áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot className="bg-surface/50 border-t border-border">
              <tr>
                <td colSpan="5" className="px-6 py-4 text-right text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                  áƒ¡áƒáƒ”áƒ áƒ—áƒ áƒ¦áƒ˜áƒ áƒ”áƒ‘áƒ£áƒšáƒ”áƒ‘áƒ ({stats.totalProducts} áƒžáƒ áƒáƒ“.):
                </td>
                <td className="px-6 py-4 text-right">
                  <span className="font-mono font-black text-primary text-lg">
                    {formatCurrency(stats.totalValue)}
                  </span>
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        {filteredProducts.length > 0 && (
          <div className="flex flex-col md:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-border">
            <span className="text-xs text-muted-foreground">
              áƒœáƒáƒ©áƒ•áƒ”áƒœáƒ”áƒ‘áƒ˜áƒ {(currentPage - 1) * ITEMS_PER_PAGE + 1}-
              {Math.min(currentPage * ITEMS_PER_PAGE, filteredProducts.length)} /{" "}
              {filteredProducts.length}
            </span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-2 rounded-lg bg-surface hover:bg-border text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                <ArrowUpRight size={14} className="rotate-[225deg]" />
              </button>

              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) pageNum = i + 1;
                else if (currentPage <= 3) pageNum = i + 1;
                else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                else pageNum = currentPage - 2 + i;

                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition ${
                      currentPage === pageNum
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface text-muted-foreground hover:bg-border hover:text-foreground"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-2 rounded-lg bg-surface hover:bg-border text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                <ArrowUpRight size={14} className="rotate-45" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* EDIT MODAL */}
      {editingProduct && editProd && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleEditProduct}
            className="bg-surface border border-border rounded-2xl max-w-2xl w-full p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <Edit2 size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-foreground">áƒžáƒ áƒáƒ“áƒ£áƒ¥áƒ¢áƒ˜áƒ¡ áƒ áƒ”áƒ“áƒáƒ¥áƒ¢áƒ˜áƒ áƒ”áƒ‘áƒ</h3>
                  <p className="text-[10px] text-muted-foreground font-mono">
                    SKU: {editingProduct.sku || "â€”"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                className="p-2 hover:bg-surface rounded-lg transition"
                disabled={submitting}
              >
                <X size={18} className="text-muted-foreground" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ“áƒáƒ¡áƒáƒ®áƒ”áƒšáƒ”áƒ‘áƒ <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm text-foreground ${
                    editErrors.name ? "border-red-500" : "border-border focus:border-primary/40"
                  }`}
                  value={editProd.name}
                  onChange={(e) => {
                    setEditProd({ ...editProd, name: e.target.value });
                    if (editErrors.name) setEditErrors({ ...editErrors, name: null });
                  }}
                  disabled={submitting}
                />
                {editErrors.name && (
                  <p className="text-[10px] text-red-400 mt-1">{editErrors.name}</p>
                )}
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  SKU / áƒ™áƒáƒ“áƒ˜
                </label>
                <input
                  type="text"
                  className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm font-mono text-foreground transition"
                  value={editProd.sku}
                  onChange={(e) => setEditProd({ ...editProd, sku: e.target.value })}
                  disabled={submitting}
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ”áƒ áƒ—áƒ”áƒ£áƒšáƒ˜
                </label>
                <div className="relative">
                  <select
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground appearance-none cursor-pointer transition"
                    value={editProd.unit}
                    onChange={(e) => setEditProd({ ...editProd, unit: e.target.value })}
                    disabled={submitting}
                  >
                    {units.map((u) => (
                      <option key={u} value={u} className="bg-surface">{u}</option>
                    ))}
                  </select>
                  <ChevronDown
                    size={14}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ¨áƒ”áƒ¡áƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ¤áƒáƒ¡áƒ˜ (GEL) <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm font-mono text-foreground ${
                    editErrors.purchasePrice ? "border-red-500" : "border-border focus:border-primary/40"
                  }`}
                  value={editProd.purchasePrice}
                  onChange={(e) => {
                    setEditProd({ ...editProd, purchasePrice: e.target.value });
                    if (editErrors.purchasePrice) setEditErrors({ ...editErrors, purchasePrice: null });
                  }}
                  disabled={submitting}
                />
                {editErrors.purchasePrice && (
                  <p className="text-[10px] text-red-400 mt-1">{editErrors.purchasePrice}</p>
                )}
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ’áƒáƒ§áƒ˜áƒ“áƒ•áƒ˜áƒ¡ áƒ¤áƒáƒ¡áƒ˜ (GEL)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm font-mono text-foreground ${
                    editErrors.salePrice ? "border-red-500" : "border-border focus:border-primary/40"
                  }`}
                  value={editProd.salePrice}
                  onChange={(e) => {
                    setEditProd({ ...editProd, salePrice: e.target.value });
                    if (editErrors.salePrice) setEditErrors({ ...editErrors, salePrice: null });
                  }}
                  disabled={submitting}
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  áƒ›áƒáƒ áƒáƒ’áƒ˜
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className={`w-full bg-input border rounded-xl px-4 py-3 outline-none transition text-sm font-mono text-foreground ${
                    editErrors.stockQuantity ? "border-red-500" : "border-border focus:border-primary/40"
                  }`}
                  value={editProd.stockQuantity}
                  onChange={(e) => {
                    setEditProd({ ...editProd, stockQuantity: e.target.value });
                    if (editErrors.stockQuantity) setEditErrors({ ...editErrors, stockQuantity: null });
                  }}
                  disabled={submitting}
                />
              </div>
            </div>

            {editErrors.submit && (
              <p className="text-sm text-red-400 flex items-center gap-2">
                <AlertCircle size={14} /> {editErrors.submit}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <Button
                type="button"
                onClick={closeEditModal}
                disabled={submitting}
                className="bg-surface border border-border hover:bg-border text-muted-foreground"
              >
                áƒ’áƒáƒ£áƒ¥áƒ›áƒ”áƒ‘áƒ
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2 min-w-[140px] justify-center"
              >
                {submitting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Edit2 size={14} />
                )}
                {submitting ? "áƒ˜áƒœáƒáƒ®áƒ”áƒ‘áƒ..." : "áƒ’áƒáƒœáƒáƒ®áƒšáƒ”áƒ‘áƒ"}
              </Button>
            </div>
          </form>
        </div>
      )}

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
                  <strong className="text-foreground">{deleteConfirm.name}</strong>-áƒ˜áƒ¡ áƒ¬áƒáƒ¨áƒšáƒ?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-border">
              <Button
                onClick={() => setDeleteConfirm(null)}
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

      {/* STOCK ADJUST MODAL */}
      {false && adjustProduct && (
        <StockAdjustModal
          product={adjustProduct}
          onClose={() => setAdjustProduct(null)}
          onSubmit={handleStockAdjust}
        />
      )}

      {/* MOVEMENT HISTORY MODAL */}
      {historyProduct && (
        <MovementHistoryModal
          product={historyProduct}
          movements={getMovementsForProduct(historyProduct.id).filter((movement) => !["adjustment", "correction"].includes(movement.type || movement.movementType || movement.movement_type))}
          onClose={() => setHistoryProduct(null)}
        />
      )}
    </div>
  );
}
