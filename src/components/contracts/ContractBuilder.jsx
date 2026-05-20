import { useEffect, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useContractClauseLibrary } from "../../hooks/useContractClauseLibrary";
import {
  cloneContractArticle,
  createEmptyContractArticle,
  renumberContractArticles,
} from "../../utils/contractArticles";
import ContractArticleEditor from "./ContractArticleEditor";
import ContractClauseLibraryModal from "./ContractClauseLibraryModal";
import SavedClausePicker from "./SavedClausePicker";

export default function ContractBuilder({ title, documentType, articles, setArticles }) {
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [showAllTypes, setShowAllTypes] = useState(false);
  const [search, setSearch] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const userTouchedRef = useRef(false);
  const autoLoadedTypeRef = useRef("");
  const { items, currentTypeItems, loading, saving, error, saveLibrary, deleteLibrary, rememberLibrarySelection } =
    useContractClauseLibrary(documentType);

  const numberedArticles = useMemo(
    () => renumberContractArticles(articles?.length ? articles : [createEmptyContractArticle()]),
    [articles],
  );

  const commit = (nextArticles) => {
    userTouchedRef.current = true;
    setArticles(renumberContractArticles(nextArticles));
  };

  useEffect(() => {
    if (autoLoadedTypeRef.current !== documentType) {
      userTouchedRef.current = false;
    }
    if (loading || autoLoadedTypeRef.current === documentType || currentTypeItems.length === 0) {
      return;
    }
    if (userTouchedRef.current) return;

    autoLoadedTypeRef.current = documentType;
    setArticles(
      renumberContractArticles(
        currentTypeItems.map((item) => ({
          ...cloneContractArticle(item),
          sourceLibraryId: item.id,
        })),
      ),
    );
  }, [currentTypeItems, documentType, loading, setArticles]);

  const addArticle = () => {
    commit([...numberedArticles, createEmptyContractArticle()]);
  };

  const updateArticle = (index, patch) => {
    const nextArticles = [...numberedArticles];
    nextArticles[index] = { ...nextArticles[index], ...patch };
    commit(nextArticles);
  };

  const removeArticle = (index) => {
    const nextArticles = numberedArticles.filter((_, currentIndex) => currentIndex !== index);
    commit(nextArticles.length ? nextArticles : [createEmptyContractArticle()]);
  };

  const moveArticle = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= numberedArticles.length) return;

    const nextArticles = [...numberedArticles];
    const [article] = nextArticles.splice(index, 1);
    nextArticles.splice(targetIndex, 0, article);
    commit(nextArticles);
  };

  const saveAllArticles = async () => {
    setStatusMessage("");
    const saved = await saveLibrary({
      title,
      category: "contracts",
      clauses: numberedArticles,
    });
    setStatusMessage(
      saved ? "მუხლები წარმატებით შეინახა" : "მუხლების შენახვა ვერ მოხერხდა",
    );
  };

  const insertSavedArticle = (item) => {
    rememberLibrarySelection(item.id);
    commit([
      ...numberedArticles,
      ...renumberContractArticles(item.clauses || []).map((article) => cloneContractArticle(article)),
    ]);
    setLibraryOpen(false);
  };

  const editSavedArticle = (item) => {
    rememberLibrarySelection(item.id);
    commit(renumberContractArticles(item.clauses || []).map((article) => cloneContractArticle(article)));
    setLibraryOpen(false);
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h4 className="text-sm font-bold">{title}</h4>
          {loading && <p className="text-xs text-muted-foreground mt-1">მუხლების ბიბლიოთეკა იტვირთება...</p>}
          {error && <p className="text-xs text-amber-300 mt-1">{error}</p>}
          {statusMessage && (
            <p className={`text-xs mt-1 ${statusMessage.includes("წარმატებით") ? "text-green-400" : "text-red-400"}`}>
              {statusMessage}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SavedClausePicker onOpen={() => setLibraryOpen(true)} />
          <button
            type="button"
            onClick={saveAllArticles}
            disabled={saving || loading}
            className="text-xs bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60 rounded-lg flex items-center gap-1 px-3 py-2 font-bold transition"
          >
            {saving ? "ინახება..." : "მუხლების შენახვა"}
          </button>
          <button
            type="button"
            onClick={addArticle}
            disabled={saving}
            className="text-xs text-primary hover:text-purple-300 flex items-center gap-1 px-2 py-1"
          >
            <Plus size={12} /> მუხლის დამატება
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {numberedArticles.map((article, index) => (
          <ContractArticleEditor
            key={article.id}
            article={article}
            articleIndex={index}
            isFirst={index === 0}
            isLast={index === numberedArticles.length - 1}
            onUpdate={(patch) => updateArticle(index, patch)}
            onRemove={() => removeArticle(index)}
            onMove={(direction) => moveArticle(index, direction)}
          />
        ))}
      </div>

      <ContractClauseLibraryModal
        isOpen={libraryOpen}
        items={items}
        documentType={documentType}
        showAllTypes={showAllTypes}
        setShowAllTypes={setShowAllTypes}
        search={search}
        setSearch={setSearch}
        loading={loading}
        error={error}
        onInsert={insertSavedArticle}
        onEdit={editSavedArticle}
        onDelete={deleteLibrary}
        onClose={() => setLibraryOpen(false)}
      />
    </div>
  );
}
