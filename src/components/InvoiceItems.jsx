import { Trash2, Plus, Package } from "lucide-react";
import { useState } from "react";

export default function InvoiceItems({
  items,
  inventory,
  updateItem,
  selectFromInventory,
  removeItem,
  addItem,
}) {
  const [activeDropdown, setActiveDropdown] = useState(null);

  return (
    <div className="space-y-4">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-visible rounded-xl border border-subtle bg-background/60">
        <table className="min-w-full text-sm">
          <thead className="bg-subtle/80 text-white/70">
            <tr className="border-b border-subtle">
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
                className="hover:bg-subtle/20 transition relative group"
              >
                <td className="px-3 py-3 text-xs text-muted font-medium">
                  {index + 1}
                </td>

                <td className="px-3 py-3 relative overflow-visible">
                  <input
                    className="w-full rounded-md border border-subtle bg-surface/80 px-3 py-2 text-xs
                               focus:border-neon-blue focus:outline-none focus:ring-1 focus:ring-neon-blue/20 transition-all"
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
                                    bg-[#12151a] border border-subtle shadow-2xl rounded-lg animate-in fade-in slide-in-from-top-1"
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
                              className="w-full flex justify-between items-center px-4 py-2.5 hover:bg-neon-blue/10 
                                         text-left border-b border-subtle/10 last:border-none transition-colors group/item"
                              onClick={() => {
                                selectFromInventory(index, product);
                                setActiveDropdown(null);
                              }}
                            >
                              <div className="flex items-center gap-2">
                                <Package
                                  size={12}
                                  className="text-neon-blue opacity-50 group-hover/item:opacity-100"
                                />
                                <span className="text-xs text-gray-200">
                                  {product.name}
                                </span>
                              </div>
                              <span className="text-[10px] font-mono text-muted">
                                ₾{product.price.toFixed(2)}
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
                    className="w-20 rounded-md border border-subtle bg-surface/80 px-2 py-2 text-xs text-center
                               focus:border-neon-blue focus:outline-none font-bold"
                    value={item.qty}
                    onChange={(e) => updateItem(index, "qty", e.target.value)}
                  />
                </td>

                <td className="px-3 py-3">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="w-28 rounded-md border border-subtle bg-surface/80 px-2 py-2 text-xs text-right
                               focus:border-neon-blue focus:outline-none font-mono font-bold text-neon-blue"
                    value={item.price}
                    onChange={(e) => updateItem(index, "price", e.target.value)}
                  />
                </td>

                <td className="px-3 py-3 text-right text-xs font-bold text-gray-100 font-mono">
                  ₾ {(item.qty * item.price).toLocaleString()}
                </td>

                <td className="px-3 py-3 text-center">
                  <button
                    className="text-muted hover:text-danger transition-all opacity-40 group-hover:opacity-100"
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
            className="rounded-xl border border-subtle bg-background/60 p-4 space-y-3 relative"
          >
            <div className="flex justify-between items-center">
              <h4 className="text-[10px] font-black text-muted uppercase tracking-widest">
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
              <label className="text-[10px] font-bold text-muted uppercase">
                აღწერა
              </label>
              <input
                className="w-full rounded-lg border border-subtle bg-surface/80 px-3 py-2 text-sm focus:border-neon-blue outline-none"
                placeholder="დასახელება"
                value={item.name}
                onChange={(e) => {
                  updateItem(index, "name", e.target.value);
                  setActiveDropdown(index);
                }}
              />
              {activeDropdown === index && item.name.length > 1 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-surface border border-subtle shadow-xl rounded-lg">
                  {inventory
                    .filter((p) =>
                      p.name.toLowerCase().includes(item.name.toLowerCase()),
                    )
                    .map((product) => (
                      <button
                        key={product.id}
                        className="w-full px-4 py-3 border-b border-subtle last:border-none text-left text-xs"
                        onClick={() => {
                          selectFromInventory(index, product);
                          setActiveDropdown(null);
                        }}
                      >
                        {product.name} - ₾{product.price}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase">
                  რაოდენობა
                </label>
                <input
                  type="number"
                  className="w-full rounded-lg border border-subtle bg-surface/80 px-3 py-2 text-sm text-right outline-none"
                  value={item.qty}
                  onChange={(e) => updateItem(index, "qty", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase">
                  ფასი
                </label>
                <input
                  type="number"
                  className="w-full rounded-lg border border-subtle bg-surface/80 px-3 py-2 text-sm text-right outline-none font-bold text-neon-blue"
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
                   bg-surface/40 border border-subtle/60 hover:bg-surface hover:border-neon-blue/50 
                   hover:text-neon-blue transition-all duration-300"
      >
        <Plus size={14} />
        <span>ახალი პოზიცია</span>
      </button>
    </div>
  );
}
