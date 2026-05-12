import { Search, Trash2, X } from "lucide-react";
import { CONTRACT_TYPE_LABELS } from "../../utils/contractArticles";

export default function ContractClauseLibraryModal({
  isOpen,
  items,
  documentType,
  showAllTypes,
  setShowAllTypes,
  search,
  setSearch,
  loading,
  error,
  onInsert,
  onEdit,
  onDelete,
  onClose,
}) {
  if (!isOpen) return null;

  const visibleItems = items
    .filter((item) => showAllTypes || item.document_type === documentType)
    .filter((item) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${item.title} ${item.category} ${CONTRACT_TYPE_LABELS[item.document_type] || ""}`
        .toLowerCase()
        .includes(q);
    });

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[82vh] bg-card border border-border rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h3 className="text-base font-bold">შენახული მუხლები</h3>
            <p className="text-xs text-muted-foreground">
              {showAllTypes ? "ყველა ხელშეკრულების ტიპი" : CONTRACT_TYPE_LABELS[documentType]}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface transition"
            title="დახურვა"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-5 py-4 border-b border-border space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full h-10 rounded-xl bg-input border border-border pl-9 pr-3 text-sm outline-none focus:border-primary/40"
              placeholder="ძებნა სათაურით ან კატეგორიით"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={showAllTypes}
              onChange={(event) => setShowAllTypes(event.target.checked)}
              className="h-4 w-4 accent-purple-500"
            />
            ყველა ხელშეკრულების ტიპის მუხლების ჩვენება
          </label>
          {error && <p className="text-xs text-amber-300">{error}</p>}
        </div>

        <div className="overflow-y-auto p-5 space-y-3">
          {loading ? (
            <p className="text-sm text-muted-foreground">იტვირთება...</p>
          ) : visibleItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">შენახული მუხლი ვერ მოიძებნა</p>
          ) : (
            visibleItems.map((item) => (
              <div key={item.id} className="rounded-xl border border-border bg-surface p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-foreground">{item.title}</h4>
                    <p className="text-[11px] text-muted-foreground">
                      {item.category || "ზოგადი"} · {CONTRACT_TYPE_LABELS[item.document_type] || item.document_type}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onInsert(item)}
                      className="px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition"
                    >
                      დამატება
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      className="px-3 py-2 rounded-lg border border-border text-xs font-bold text-foreground hover:bg-card transition"
                    >
                      რედაქტირება
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="p-2 rounded-lg text-muted-foreground hover:text-red-300 hover:bg-red-500/10 transition"
                      title="წაშლა"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  {(item.clauses || []).slice(0, 3).map((clause, index) => (
                    <p key={clause.id || index} className="text-xs text-muted-foreground line-clamp-2">
                      {index + 1}. {clause.title || clause.content}
                    </p>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
