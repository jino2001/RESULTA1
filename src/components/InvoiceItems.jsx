import { Trash2, Plus, Package } from "lucide-react";
import { useState } from "react";

const parseNumber = (value, fallback = 0) => {
  const num = typeof value === "number" ? value : parseFloat(value);
  return isNaN(num) ? fallback : num;
};

export default function InvoiceItems({
  items,
  inventory,
  updateItem,
  selectFromInventory,
  removeItem,
  addItem,
}) {
  const [activeDropdown, setActiveDropdown] = useState(null);

  const getStockWarning = (item) => {
    const selectedProduct = inventory.find(
      (product) => String(product.id) === String(item.productId || item.product_id)
    );
    if (!selectedProduct) return "";
    const stockQuantity = parseNumber(
      selectedProduct.stockQuantity ??
        selectedProduct.stock_quantity ??
        selectedProduct.qty ??
        selectedProduct.quantity,
      0
    );
    if (stockQuantity <= 0) return "პროდუქტი მარაგში არ არის";
    if (parseNumber(item.qty ?? item.quantity, 0) > stockQuantity) {
      return "მითითებული რაოდენობა აღემატება მარაგს";
    }
    return "";
  };

  const handleProductSelect = (index, selectedProductId) => {
    const selectedProduct = inventory.find(
      (product) => String(product.id) === String(selectedProductId)
    );

    if (!selectedProduct) return;

    const unitPrice = Number(
      selectedProduct.salePrice ??
        selectedProduct.sale_price ??
        selectedProduct.price ??
        0
    );
    const quantity = parseNumber(items[index]?.quantity ?? items[index]?.qty, 1) || 1;
    const invoiceItem = {
      ...selectedProduct,
      productId: selectedProduct.id,
      product_id: selectedProduct.id,
      description: selectedProduct.name,
      name: selectedProduct.name,
      unit: selectedProduct.unit || "ცალი",
      unitPrice,
      unit_price: unitPrice,
      price: unitPrice,
      quantity,
      qty: quantity,
      total: quantity * unitPrice,
    };

    if (selectFromInventory) {
      selectFromInventory(index, invoiceItem);
      return;
    }

    updateItem(index, "productId", invoiceItem.productId);
    updateItem(index, "product_id", invoiceItem.product_id);
    updateItem(index, "description", invoiceItem.description);
    updateItem(index, "name", invoiceItem.name);
    updateItem(index, "unit", invoiceItem.unit);
    updateItem(index, "unitPrice", invoiceItem.unitPrice);
    updateItem(index, "unit_price", invoiceItem.unit_price);
    updateItem(index, "price", invoiceItem.price);
    updateItem(index, "quantity", invoiceItem.quantity);
    updateItem(index, "qty", invoiceItem.qty);
    updateItem(index, "total", invoiceItem.total);
  };

  return (
    <div className="space-y-4">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-visible rounded-xl border border-border bg-card">
        <table className="min-w-full text-sm">
          <thead className="bg-surface text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-3 py-3 text-left text-xs font-bold uppercase tracking-wider">
                #
              </th>
              <th className="px-3 py-3 text-left text-xs font-bold uppercase tracking-wider">
                აღწერა
              </th>
              <th className="px-3 py-3 text-left text-xs font-bold uppercase tracking-wider">
                რაოდ.
              </th>
              <th className="px-3 py-3 text-left text-xs font-bold uppercase tracking-wider">
                ერთ. ფასი
              </th>
              <th className="px-3 py-3 text-right text-xs font-bold uppercase tracking-wider">
                ჯამი
              </th>
              <th className="w-10"></th>
            </tr>
          </thead>

          <tbody className="divide-y divide-subtle/80">
            {items.map((item, index) => (
              <tr
                key={index}
                className="hover:bg-surface/70 transition relative group"
              >
                <td className="px-3 py-3 text-xs text-muted-foreground font-medium">
                  {index + 1}
                </td>

                <td className="px-3 py-3 relative overflow-visible">
                  <input
                    className="w-full rounded-md border border-border bg-input px-3 py-2 text-xs text-foreground placeholder:text-subtle
                               focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/10 transition-all"
                    placeholder="პროდუქტის დასახელება..."
                    value={item.name}
                    onChange={(e) => {
                      updateItem(index, "name", e.target.value);
                      setActiveDropdown(index);
                    }}
                    onFocus={() => setActiveDropdown(index)}
                  />

                  {/* --- AUTOCOMPLETE DROPDOWN --- */}
                  {activeDropdown === index && item.name.length > 0 && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setActiveDropdown(null)}
                      />
                      <div
                        className="absolute left-3 right-3 top-full mt-1 z-50 max-h-48 overflow-y-auto 
                                    bg-card border border-border shadow-2xl dark:shadow-none rounded-lg animate-in fade-in slide-in-from-top-1"
                      >
                        {inventory
                          .filter((p) =>
                            p.name
                              .toLowerCase()
                              .includes(item.name.toLowerCase()),
                          )
                          .map((product) => (
                            <button
                              key={product.id}
                              className="w-full flex justify-between items-center px-4 py-2.5 hover:bg-primary/10 
                                         text-left border-b border-border last:border-none transition-colors group/item"
                              onClick={() => {
                                handleProductSelect(index, product.id);
                                setActiveDropdown(null);
                              }}
                            >
                              <div className="flex items-center gap-2">
                                <Package
                                  size={12}
                                  className="text-primary opacity-70 group-hover/item:opacity-100"
                                />
                                <span className="text-xs text-foreground">
                                  {product.name}
                                </span>
                              </div>
                              <span className="text-[10px] font-mono text-muted-foreground">
                                ₾{parseNumber(product.salePrice ?? product.sale_price ?? product.price, 0).toFixed(2)}
                              </span>
                            </button>
                          ))}
                      </div>
                    </>
                  )}
                </td>

                <td className="px-3 py-3">
                  <input
                    type="number"
                    min="1"
                    className="w-20 rounded-md border border-border bg-input px-2 py-2 text-xs text-center text-foreground
                               focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/10 font-bold"
                    value={item.qty}
                    onChange={(e) => updateItem(index, "qty", e.target.value)}
                  />
                </td>

                <td className="px-3 py-3">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="w-28 rounded-md border border-border bg-input px-2 py-2 text-xs text-right
                               focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/10 font-mono font-bold text-primary"
                    value={item.price}
                    onChange={(e) => updateItem(index, "price", e.target.value)}
                  />
                </td>

                <td className="px-3 py-3 text-right text-xs font-bold text-foreground font-mono">
                  ₾ {(item.qty * item.price).toLocaleString()}
                  {getStockWarning(item) && (
                    <p className="mt-1 text-[10px] text-warning">
                      {getStockWarning(item)}
                    </p>
                  )}
                </td>

                <td className="px-3 py-3 text-center">
                  <button
                    className="text-muted-foreground hover:text-danger transition-all opacity-40 group-hover:opacity-100"
                    onClick={() => removeItem(index)}
                  >
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile version (Autocomplete included) */}
      <div className="md:hidden space-y-4">
        {items.map((item, index) => (
          <div
            key={index}
            className="rounded-xl border border-border bg-card p-4 space-y-3 relative"
          >
            <div className="flex justify-between items-center">
              <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                პოზიცია #{index + 1}
              </h4>
              <button
                onClick={() => removeItem(index)}
                className="text-danger/60 hover:text-danger"
              >
                <Trash2 size={16} />
              </button>
            </div>

            <div className="space-y-1 relative">
              <label className="text-[10px] font-bold text-muted-foreground uppercase">
                აღწერა
              </label>
              <input
                className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-subtle focus:border-primary/50 focus:ring-2 focus:ring-primary/10 outline-none"
                placeholder="დასახელება"
                value={item.name}
                onChange={(e) => {
                  updateItem(index, "name", e.target.value);
                  setActiveDropdown(index);
                }}
              />
              {activeDropdown === index && item.name.length > 1 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-card border border-border shadow-xl dark:shadow-none rounded-lg overflow-hidden">
                  {inventory
                    .filter((p) =>
                      p.name.toLowerCase().includes(item.name.toLowerCase()),
                    )
                    .map((product) => (
                      <button
                        key={product.id}
                        className="w-full px-4 py-3 border-b border-border last:border-none text-left text-xs text-foreground hover:bg-surface"
                        onClick={() => {
                          handleProductSelect(index, product.id);
                          setActiveDropdown(null);
                        }}
                      >
                        {product.name} - ₾{parseNumber(product.salePrice ?? product.sale_price ?? product.price, 0)}
                      </button>
                    ))}
                </div>
              )}
              {getStockWarning(item) && (
                <p className="text-[10px] text-warning">{getStockWarning(item)}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">
                  რაოდენობა
                </label>
                <input
                  type="number"
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-right text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
                  value={item.qty}
                  onChange={(e) => updateItem(index, "qty", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">
                  ფასი
                </label>
                <input
                  type="number"
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-right outline-none font-bold text-primary focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
                  value={item.price}
                  onChange={(e) => updateItem(index, "price", e.target.value)}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={addItem}
        className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest px-5 py-2.5 rounded-xl
                   bg-card border border-border text-muted-foreground hover:bg-surface hover:border-primary/50
                   hover:text-primary transition-all duration-300"
      >
        <Plus size={14} />
        <span>ახალი პოზიცია</span>
      </button>
    </div>
  );
}
