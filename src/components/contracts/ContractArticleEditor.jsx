import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef } from "react";

export default function ContractArticleEditor({
  article,
  articleIndex,
  isFirst,
  isLast,
  onUpdate,
  onRemove,
  onMove,
}) {
  const updateClause = (clauseIndex, patch) => {
    const nextClauses = [...(article.clauses || [])];
    nextClauses[clauseIndex] = { ...nextClauses[clauseIndex], ...patch };
    onUpdate({ clauses: nextClauses });
  };

  const addSubClause = () => {
    onUpdate({
      clauses: [
        ...(article.clauses || []),
        { id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, text: "", order: (article.clauses || []).length + 1 },
      ],
    });
  };

  const removeSubClause = (id) => {
    onUpdate({ clauses: (article.clauses || []).filter((clause) => clause.id !== id) });
  };

  return (
    <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold text-primary">მუხლი {articleIndex + 1}</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={isFirst}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-card disabled:opacity-40 disabled:hover:bg-transparent transition"
            title="ზემოთ"
          >
            <ArrowUp size={14} />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={isLast}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-card disabled:opacity-40 disabled:hover:bg-transparent transition"
            title="ქვემოთ"
          >
            <ArrowDown size={14} />
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="p-2 rounded-lg text-muted-foreground hover:text-red-300 hover:bg-red-500/10 transition"
            title="მუხლის წაშლა"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
          სათაური
        </label>
        <input
          value={article.title}
          onChange={(event) => onUpdate({ title: event.target.value })}
          className="w-full h-10 rounded-xl bg-input border border-border px-3 text-sm text-foreground outline-none focus:border-primary/40 transition"
          placeholder="მაგ. ხელშეკრულების საგანი"
        />
      </div>

      <div className="space-y-2 rounded-xl border border-border/70 bg-card/40 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
            ქვეპუნქტები
          </p>
          <button
            type="button"
            onClick={addSubClause}
            className="text-xs text-primary hover:text-purple-300 flex items-center gap-1 px-2 py-1"
          >
            <Plus size={12} /> ქვეპუნქტის დამატება
          </button>
        </div>

        {(article.clauses || []).map((clause, clauseIndex) => (
          <div key={clause.id} className="rounded-xl border border-border bg-surface p-3 space-y-2">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              {articleIndex + 1}.{clauseIndex + 1}
            </p>
            <AutoResizeTextarea
              value={clause.text}
              onChange={(event) => updateClause(clauseIndex, { text: event.target.value })}
              placeholder="ქვეპუნქტის ტექსტი..."
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => removeSubClause(clause.id)}
                className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 px-2 py-1"
              >
                <Trash2 size={12} /> ქვეპუნქტის წაშლა
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AutoResizeTextarea({ value, onChange, placeholder }) {
  const textareaRef = useRef(null);

  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;

    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={onChange}
      className="w-full min-h-[74px] rounded-xl bg-input border border-border p-3 text-sm text-foreground outline-none focus:border-primary/40 transition resize-none overflow-hidden"
      placeholder={placeholder}
    />
  );
}
